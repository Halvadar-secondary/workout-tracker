import { useState } from 'react'
import { Link } from 'react-router-dom'
import { backupFileName, exportData, getLastExportAt, importData, setLastExportAt } from '../db/backup'
import { formatDate } from '../lib/format'

export default function Backup() {
  const [lastExport, setLastExport] = useState(getLastExportAt)
  const [message, setMessage] = useState('')

  async function doExport() {
    const json = JSON.stringify(await exportData(), null, 2)
    const file = new File([json], backupFileName(), { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
      } else {
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return // user closed the share sheet
      setMessage(`Export failed: ${(err as Error).message}`)
      return
    }
    const now = Date.now()
    setLastExportAt(now)
    setLastExport(now)
    setMessage('Backup exported.')
  }

  async function doImport(file: File | undefined) {
    if (!file) return
    if (!confirm('Replace all current data with this backup?')) return
    try {
      await importData(await file.text())
      setMessage('Backup restored.')
    } catch (err) {
      setMessage((err as Error).message)
    }
  }

  return (
    <div className="stack">
      <div className="topbar">
        <Link className="button" to="/">‹ Home</Link>
        <span className="title">Backup</span>
      </div>

      <p className="sub">
        Your workouts are stored only on this phone. Export a backup now and then and save it to Files or iCloud Drive.
      </p>
      <button className="primary big" onClick={doExport}>Export backup</button>
      <div className="sub">Last backup: {lastExport ? formatDate(lastExport) : 'never'}</div>

      <h2>Restore</h2>
      <label className="button">
        Import backup…
        <input
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            void doImport(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>
      <div className="sub">Importing replaces everything currently in the app.</div>

      {message && <div className="card" role="status">{message}</div>}
    </div>
  )
}
