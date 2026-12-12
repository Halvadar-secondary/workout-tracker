import Dexie, { type Table } from 'dexie'

export interface Exercise {
  id?: number
  name: string
  setting: string
  archived: boolean
  createdAt: number
}

export interface Session {
  id?: number
  startedAt: number
  finishedAt: number | null
}

export interface Entry {
  id?: number
  sessionId: number
  exerciseId: number
  weightKg: number | null
  reps: number[]
  order: number
}

export const db = new Dexie('workout-tracker') as Dexie & {
  exercises: Table<Exercise, number>
  sessions: Table<Session, number>
  entries: Table<Entry, number>
}

db.version(1).stores({
  exercises: '++id, name, archived',
  sessions: '++id, startedAt, finishedAt',
  entries: '++id, sessionId, exerciseId, [sessionId+exerciseId]',
})

/** Clears every table. Used by tests and by backup import. */
export async function resetDb(): Promise<void> {
  await db.transaction('rw', db.exercises, db.sessions, db.entries, async () => {
    await Promise.all([db.exercises.clear(), db.sessions.clear(), db.entries.clear()])
  })
}
