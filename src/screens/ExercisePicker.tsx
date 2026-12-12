import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { addExerciseToSession } from '../db/entries'
import { createExercise, listExercisesForPicker } from '../db/exercises'

export default function ExercisePicker() {
  const navigate = useNavigate()
  const sessionId = Number(useParams().sessionId)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [setting, setSetting] = useState('')
  const exercises = useLiveQuery(() => listExercisesForPicker(query), [query])

  const trimmed = query.trim()
  const exactMatch = exercises?.some((e) => e.name.toLowerCase() === trimmed.toLowerCase())
  const canCreate = trimmed !== '' && exercises !== undefined && !exactMatch

  async function pick(exerciseId: number) {
    const entryId = await addExerciseToSession(sessionId, exerciseId)
    navigate(`/session/${sessionId}/entry/${entryId}`, { replace: true })
  }

  async function create() {
    await pick(await createExercise(trimmed, setting))
  }

  return (
    <div className="stack">
      <div className="topbar">
        <Link className="button" to={`/session/${sessionId}`}>‹ Back</Link>
        <span className="title">Add exercise</span>
      </div>

      <input
        autoFocus
        type="search"
        placeholder="Search or add an exercise"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setCreating(false)
        }}
      />

      {canCreate && !creating && (
        <button className="primary" onClick={() => setCreating(true)}>
          New exercise "{trimmed}"
        </button>
      )}
      {canCreate && creating && (
        <div className="card stack">
          <div><strong>{trimmed}</strong></div>
          <input
            placeholder="Setting (optional), e.g. seat 4"
            value={setting}
            onChange={(e) => setSetting(e.target.value)}
          />
          <button className="primary" onClick={create}>Add</button>
        </div>
      )}

      {exercises && exercises.length > 0 && (
        <ul className="list">
          {exercises.map((e) => (
            <li key={e.id}>
              <button
                className="grow"
                style={{ border: 'none', background: 'none', justifyContent: 'flex-start', textAlign: 'left', padding: 0 }}
                onClick={() => pick(e.id!)}
              >
                <span>
                  <div>{e.name}</div>
                  {e.setting && <div className="sub">{e.setting}</div>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {exercises && exercises.length === 0 && !trimmed && (
        <p className="empty">No exercises yet. Type a name above to add one.</p>
      )}
    </div>
  )
}
