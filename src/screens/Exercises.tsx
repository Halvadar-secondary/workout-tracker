import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listAllExercises, removeExercise, updateExercise } from '../db/exercises'

export default function Exercises() {
  const exercises = useLiveQuery(listAllExercises)
  const [note, setNote] = useState('')

  async function remove(id: number, name: string) {
    if (!confirm(`Delete ${name}?`)) return
    const result = await removeExercise(id)
    setNote(result === 'archived' ? `${name} has history, so it was hidden instead.` : `${name} deleted.`)
  }

  return (
    <div className="stack">
      <div className="topbar">
        <Link className="button" to="/">‹ Home</Link>
        <span className="title">Exercises</span>
      </div>
      {note && <div className="card sub" role="status">{note}</div>}
      {exercises && exercises.length === 0 && (
        <p className="empty">No exercises yet. Add them from a workout.</p>
      )}
      {exercises && exercises.length > 0 && (
        <ul className="list">
          {exercises.map((e) => (
            <li key={e.id} style={{ alignItems: 'flex-start', paddingTop: 10, paddingBottom: 10 }}>
              <div className="grow stack" style={{ gap: 6 }}>
                <input
                  aria-label={`Name of ${e.name}`}
                  defaultValue={e.name}
                  onBlur={(ev) => {
                    if (ev.target.value.trim() && ev.target.value !== e.name)
                      void updateExercise(e.id!, { name: ev.target.value })
                  }}
                />
                <input
                  aria-label={`Setting of ${e.name}`}
                  placeholder="Setting (optional)"
                  defaultValue={e.setting}
                  onBlur={(ev) => {
                    if (ev.target.value !== e.setting) void updateExercise(e.id!, { setting: ev.target.value })
                  }}
                />
              </div>
              <button className="icon" aria-label={`Delete ${e.name}`} onClick={() => remove(e.id!, e.name)}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
