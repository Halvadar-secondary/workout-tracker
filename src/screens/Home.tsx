import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { getActiveSession, listPastSessions, startSession } from '../db/sessions'
import { formatDate } from '../lib/format'

export default function Home() {
  const navigate = useNavigate()
  const active = useLiveQuery(() => getActiveSession().then((s) => s ?? null))
  const past = useLiveQuery(listPastSessions)

  async function start() {
    const id = await startSession()
    navigate(`/session/${id}`)
  }

  return (
    <div className="stack">
      <div className="topbar">
        <span className="title">Workouts</span>
        <Link className="button" to="/exercises">Exercises</Link>
        <Link className="button" to="/backup">Backup</Link>
      </div>

      {active !== undefined && (
        <button className="primary big" onClick={start}>
          {active ? 'Resume workout' : 'Start workout'}
        </button>
      )}

      <h2>History</h2>
      {past && past.length === 0 && <p className="empty">No workouts yet.</p>}
      {past && past.length > 0 && (
        <ul className="list">
          {past.map((s) => (
            <li key={s.id}>
              <Link className="grow" to={`/session/${s.id}`}>
                <div>{formatDate(s.startedAt)}</div>
                <div className="sub">{s.exerciseNames.join(', ')}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
