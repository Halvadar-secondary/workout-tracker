import { db, type Exercise } from './db'

const key = (name: string) => name.trim().toLowerCase()
const byName = (a: Exercise, b: Exercise) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })

/** Creates an exercise, or returns the id of an existing one with the same name (unarchiving it). */
export async function createExercise(name: string, setting = ''): Promise<number> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Exercise name is required')
  return db.transaction('rw', db.exercises, async () => {
    const existing = (await db.exercises.toArray()).find((e) => key(e.name) === key(trimmed))
    if (existing) {
      if (existing.archived) await db.exercises.update(existing.id!, { archived: false })
      return existing.id!
    }
    return db.exercises.add({
      name: trimmed,
      setting: setting.trim(),
      archived: false,
      createdAt: Date.now(),
    })
  })
}

export async function updateExercise(
  id: number,
  changes: { name?: string; setting?: string },
): Promise<void> {
  const patch: Partial<Exercise> = {}
  if (changes.name !== undefined) {
    const trimmed = changes.name.trim()
    if (trimmed) patch.name = trimmed
  }
  if (changes.setting !== undefined) patch.setting = changes.setting.trim()
  await db.exercises.update(id, patch)
}

/** Deletes an unused exercise; archives one that has history. */
export async function removeExercise(id: number): Promise<'deleted' | 'archived'> {
  return db.transaction('rw', db.exercises, db.entries, async () => {
    const used = await db.entries.where('exerciseId').equals(id).count()
    if (used > 0) {
      await db.exercises.update(id, { archived: true })
      return 'archived' as const
    }
    await db.exercises.delete(id)
    return 'deleted' as const
  })
}

/** Non-archived exercises: most recently used first, then never-used alphabetically. */
export async function listExercisesForPicker(query = ''): Promise<Exercise[]> {
  const q = key(query)
  const [exercises, sessions, entries] = await Promise.all([
    db.exercises.toArray(),
    db.sessions.toArray(),
    db.entries.toArray(),
  ])
  const startedAt = new Map(sessions.map((s) => [s.id!, s.startedAt]))
  const lastUsed = new Map<number, number>()
  for (const e of entries) {
    const t = startedAt.get(e.sessionId) ?? 0
    if (t > (lastUsed.get(e.exerciseId) ?? -1)) lastUsed.set(e.exerciseId, t)
  }
  return exercises
    .filter((e) => !e.archived && (!q || e.name.toLowerCase().includes(q)))
    .sort((a, b) => {
      const ua = lastUsed.get(a.id!)
      const ub = lastUsed.get(b.id!)
      if (ua !== undefined && ub !== undefined && ua !== ub) return ub - ua
      if (ua !== undefined && ub === undefined) return -1
      if (ua === undefined && ub !== undefined) return 1
      return byName(a, b)
    })
}

export async function listAllExercises(): Promise<Exercise[]> {
  return (await db.exercises.toArray()).filter((e) => !e.archived).sort(byName)
}
