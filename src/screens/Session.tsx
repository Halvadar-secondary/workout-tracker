import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from '../db/db'
import { listSessionEntries, removeEntry } from '../db/entries'
import { deleteSession, finishSession, pruneEmptyEntries } from '../db/sessions'
import { formatDate, formatEntrySummary } from '../lib/format'

export default function Session() {
  const navigate = useNavigate()
  const sessionId = Number(useParams().sessionId)
  const session = useLiveQuery(() => db.sessions.get(sessionId).then((s) => s ?? null), [sessionId])
  const entries = useLiveQuery(() => listSessionEntries(sessionId), [sessionId])
  const finished = !!session?.finishedAt

  // Past sessions are never finished again, so tidy up exercises left with no sets after editing.
  useEffect(() => {
    if (finished) void pruneEmptyEntries(sessionId)
  }, [finished, sessionId])

  if (session === undefined || entries === undefined) return null
  if (session === null) {
    return (
      <div className="stack">
        <p className="empty">This workout no longer exists.</p>
        <Link className="button" to="/">Home</Link>
      </div>
    )
  }

  const inProgress = session.finishedAt === null

  async function finish() {
    await finishSession(sessionId)
    navigate('/', { replace: true })
  }

  async function remove() {
    if (!confirm('Delete this workout? This cannot be undone.')) return
    await deleteSession(sessionId)
    navigate('/', { replace: true })
  }

  return (
    <div className="stack">
      <div className="topbar">
        <Link className="button" to="/">‹ Home</Link>
        <span className="title">{formatDate(session.startedAt)}</span>
        {inProgress && (
          <button className="primary" onClick={finish}>Finish</button>
        )}
      </div>

      {entries.length === 0 && <p className="empty">No exercises yet.</p>}
      {entries.length > 0 && (
        <ul className="list">
          {entries.map((e) => (
            <li key={e.id}>
              <Link className="grow" to={`/session/${sessionId}/entry/${e.id}`}>
                <div>{e.exerciseName}</div>
                <div className="sub">{formatEntrySummary(e.weightKg, e.reps)}</div>
              </Link>
              <button
                className="icon"
                aria-label={`Remove ${e.exerciseName}`}
                onClick={() => {
                  if (confirm(`Remove ${e.exerciseName} from this workout?`)) void removeEntry(e.id!)
                }}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <Link className="button big" to={`/session/${sessionId}/add`}>+ Add exercise</Link>

      {!inProgress && (
        <button className="danger" onClick={remove}>Delete workout</button>
      )}
    </div>
  )
}
