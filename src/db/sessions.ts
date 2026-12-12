import { db, type Session } from './db'

export async function getActiveSession(): Promise<Session | undefined> {
  // finishedAt === null is not indexable in IndexedDB, so filter in memory.
  return db.sessions.filter((s) => s.finishedAt === null).first()
}

/** Starts a session, or returns the one already in progress. */
export async function startSession(): Promise<number> {
  return db.transaction('rw', db.sessions, async () => {
    const active = await getActiveSession()
    if (active) return active.id!
    return db.sessions.add({ startedAt: Date.now(), finishedAt: null })
  })
}

/** Finishes a session. Entries with no reps are dropped; a session left empty is deleted. */
export async function finishSession(id: number): Promise<'finished' | 'discarded'> {
  return db.transaction('rw', db.sessions, db.entries, async () => {
    await db.entries
      .where('sessionId')
      .equals(id)
      .filter((e) => e.reps.length === 0)
      .delete()
    const remaining = await db.entries.where('sessionId').equals(id).count()
    if (remaining === 0) {
      await db.sessions.delete(id)
      return 'discarded' as const
    }
    await db.sessions.update(id, { finishedAt: Date.now() })
    return 'finished' as const
  })
}

export async function deleteSession(id: number): Promise<void> {
  await db.transaction('rw', db.sessions, db.entries, async () => {
    await db.entries.where('sessionId').equals(id).delete()
    await db.sessions.delete(id)
  })
}

export async function listPastSessions(): Promise<Array<Session & { exerciseNames: string[] }>> {
  const [sessions, entries, exercises] = await Promise.all([
    db.sessions.toArray(),
    db.entries.toArray(),
    db.exercises.toArray(),
  ])
  const names = new Map(exercises.map((e) => [e.id!, e.name]))
  return sessions
    .filter((s) => s.finishedAt !== null)
    .sort((a, b) => b.startedAt - a.startedAt)
    .map((s) => ({
      ...s,
      exerciseNames: entries
        .filter((e) => e.sessionId === s.id && e.reps.length > 0)
        .sort((a, b) => a.order - b.order)
        .map((e) => names.get(e.exerciseId) ?? '?'),
    }))
}

/** Deletes a session's entries that have no reps (e.g. left empty while editing a past session). */
export async function pruneEmptyEntries(sessionId: number): Promise<void> {
  await db.entries
    .where('sessionId')
    .equals(sessionId)
    .filter((e) => e.reps.length === 0)
    .delete()
}
