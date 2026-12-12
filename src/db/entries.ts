import { db, type Entry, type Session } from './db'

/** Parses a typed weight. Accepts a decimal comma ("22,5"). Returns null for blank/invalid. */
export function parseWeight(input: string): number | null {
  const s = input.trim().replace(',', '.')
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null
  return Number(s)
}

/** Keeps only positive rep counts, rounded to whole numbers. */
export function normalizeReps(input: Array<number | null>): number[] {
  return input
    .filter((r): r is number => r !== null && Number.isFinite(r))
    .map((r) => Math.round(r))
    .filter((r) => r > 0)
}

/** Most recent entry for the exercise in a session that started before the given session. */
export async function getLastEntry(
  exerciseId: number,
  beforeSessionId: number,
): Promise<{ entry: Entry; session: Session } | undefined> {
  const target = await db.sessions.get(beforeSessionId)
  const cutoff = target?.startedAt ?? Number.POSITIVE_INFINITY
  const entries = await db.entries.where('exerciseId').equals(exerciseId).toArray()
  const sessions = await db.sessions.bulkGet(entries.map((e) => e.sessionId))
  let best: { entry: Entry; session: Session } | undefined
  entries.forEach((entry, i) => {
    const session = sessions[i]
    if (entry.reps.length === 0) return // an empty entry is not a real "last time"
    if (!session || session.id === beforeSessionId || session.startedAt >= cutoff) return
    if (!best || session.startedAt > best.session.startedAt) best = { entry, session }
  })
  return best
}

/** Adds the exercise to the session (pre-filled from last time), or returns the existing entry. */
export async function addExerciseToSession(sessionId: number, exerciseId: number): Promise<number> {
  return db.transaction('rw', db.entries, db.sessions, async () => {
    const existing = await db.entries.where({ sessionId, exerciseId }).first()
    if (existing) return existing.id!
    const last = await getLastEntry(exerciseId, sessionId)
    const inSession = await db.entries.where('sessionId').equals(sessionId).toArray()
    const order = inSession.reduce((max, e) => Math.max(max, e.order), -1) + 1
    return db.entries.add({
      sessionId,
      exerciseId,
      weightKg: last?.entry.weightKg ?? null,
      reps: last ? [...last.entry.reps] : [],
      order,
    })
  })
}

export async function saveEntry(
  entryId: number,
  weightKg: number | null,
  reps: Array<number | null>,
): Promise<void> {
  await db.entries.update(entryId, { weightKg, reps: normalizeReps(reps) })
}

export async function removeEntry(entryId: number): Promise<void> {
  await db.entries.delete(entryId)
}

export async function listSessionEntries(
  sessionId: number,
): Promise<Array<Entry & { exerciseName: string }>> {
  const entries = await db.entries.where('sessionId').equals(sessionId).sortBy('order')
  const exercises = await db.exercises.bulkGet(entries.map((e) => e.exerciseId))
  return entries.map((e, i) => ({ ...e, exerciseName: exercises[i]?.name ?? '?' }))
}
