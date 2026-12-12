import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db, type Exercise } from '../db/db'
import { getLastEntry, parseWeight, saveEntry } from '../db/entries'
import { updateExercise } from '../db/exercises'
import { formatDate, formatEntrySummary } from '../lib/format'

interface Draft {
  weight: string
  reps: string[]
}

const toNumberOrNull = (s: string) => {
  const t = s.trim()
  return t === '' || !/^\d+$/.test(t) ? null : Number(t)
}

export default function EntryScreen() {
  const params = useParams()
  const sessionId = Number(params.sessionId)
  const entryId = Number(params.entryId)

  const entry = useLiveQuery(() => db.entries.get(entryId).then((e) => e ?? null), [entryId])
  const exercise = useLiveQuery<Exercise | null | undefined>(
    () => (entry ? db.exercises.get(entry.exerciseId).then((e) => e ?? null) : undefined),
    [entry?.exerciseId],
  )
  const last = useLiveQuery<Awaited<ReturnType<typeof getLastEntry>> | null>(
    () => (entry ? getLastEntry(entry.exerciseId, sessionId).then((l) => l ?? null) : undefined),
    [entry?.exerciseId, sessionId],
  )

  const [draft, setDraft] = useState<Draft | null>(null)
  const [editingSetting, setEditingSetting] = useState(false)
  const [settingDraft, setSettingDraft] = useState('')

  // Initialise the local draft once from the stored entry.
  useEffect(() => {
    if (entry && draft === null) {
      setDraft({
        weight: entry.weightKg === null ? '' : String(entry.weightKg),
        reps: entry.reps.length > 0 ? entry.reps.map(String) : [''],
      })
    }
  }, [entry, draft])

  if (entry === null) {
    return (
      <div className="stack">
        <p className="empty">This exercise is no longer in the workout.</p>
        <Link className="button" to={`/session/${sessionId}`}>Back to workout</Link>
      </div>
    )
  }
  if (!entry || !exercise || !draft) return null

  function update(next: Draft) {
    setDraft(next)
    void saveEntry(entryId, parseWeight(next.weight), next.reps.map(toNumberOrNull))
  }

  function saveSetting() {
    setEditingSetting(false)
    void updateExercise(exercise!.id!, { setting: settingDraft })
  }

  return (
    <div className="stack">
      <div className="topbar">
        <Link className="button" to={`/session/${sessionId}`}>‹ Back</Link>
        <span className="title">{exercise.name}</span>
      </div>

      <div className="card stack" style={{ gap: 6 }}>
        <div className="row">
          {editingSetting ? (
            <input
              aria-label="Setting"
              autoFocus
              placeholder="e.g. seat 4, back 2"
              value={settingDraft}
              onChange={(e) => setSettingDraft(e.target.value)}
              onBlur={saveSetting}
              onKeyDown={(e) => e.key === 'Enter' && saveSetting()}
            />
          ) : (
            <>
              <span className="grow" style={{ flex: 1 }}>
                <span className="sub">Setting: </span>
                <span>{exercise.setting || <span className="sub">none</span>}</span>
              </span>
              <button
                className="icon"
                aria-label="Edit setting"
                onClick={() => {
                  setSettingDraft(exercise.setting)
                  setEditingSetting(true)
                }}
              >
                ✎
              </button>
            </>
          )}
        </div>
        {last === null && <div className="sub">First time doing this exercise.</div>}
        {last && (
          <div>
            <div className="sub">{`Last time (${formatDate(last.session.startedAt)})`}</div>
            <div style={{ fontWeight: 600 }}>{formatEntrySummary(last.entry.weightKg, last.entry.reps)}</div>
          </div>
        )}
      </div>

      <label className="row">
        <span style={{ width: 72 }}>Weight</span>
        <input
          aria-label="Weight (kg)"
          type="text"
          inputMode="decimal"
          value={draft.weight}
          onChange={(e) => update({ ...draft, weight: e.target.value })}
        />
        <span className="sub">kg</span>
      </label>

      {draft.reps.map((r, i) => (
        <div className="row" key={i}>
          <span style={{ width: 72 }}>Set {i + 1}</span>
          <input
            aria-label={`Set ${i + 1} reps`}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={r}
            onChange={(e) => {
              const reps = [...draft.reps]
              reps[i] = e.target.value
              update({ ...draft, reps })
            }}
          />
          <span className="sub">reps</span>
          <button
            className="icon"
            aria-label={`Remove set ${i + 1}`}
            onClick={() => update({ ...draft, reps: draft.reps.filter((_, j) => j !== i) })}
          >
            ✕
          </button>
        </div>
      ))}

      <button onClick={() => update({ ...draft, reps: [...draft.reps, ''] })}>+ Add set</button>
    </div>
  )
}
