import { beforeEach, describe, expect, test } from 'vitest'
import { db, resetDb } from './db'
import { createExercise } from './exercises'
import {
  deleteSession,
  finishSession,
  getActiveSession,
  listPastSessions,
  pruneEmptyEntries,
  startSession,
} from './sessions'

beforeEach(async () => {
  await resetDb()
})

describe('startSession', () => {
  test('twice returns the same id and only one active session exists', async () => {
    const a = await startSession()
    const b = await startSession()
    expect(b).toBe(a)
    expect(await db.sessions.count()).toBe(1)
    expect((await getActiveSession())?.id).toBe(a)
  })

  test('concurrent double tap still creates one session', async () => {
    const [a, b] = await Promise.all([startSession(), startSession()])
    expect(b).toBe(a)
    expect(await db.sessions.count()).toBe(1)
  })
})

describe('finishSession', () => {
  test('with no entries deletes the session and returns discarded', async () => {
    const id = await startSession()
    expect(await finishSession(id)).toBe('discarded')
    expect(await db.sessions.get(id)).toBeUndefined()
  })

  test('with entries sets finishedAt', async () => {
    const id = await startSession()
    const ex = await createExercise('Leg Press')
    await db.entries.add({ sessionId: id, exerciseId: ex, weightKg: 80, reps: [10], order: 0 })
    expect(await finishSession(id)).toBe('finished')
    expect((await db.sessions.get(id))?.finishedAt).toEqual(expect.any(Number))
    expect(await getActiveSession()).toBeUndefined()
  })

  test('drops entries with no reps', async () => {
    const id = await startSession()
    const a = await createExercise('A')
    const b = await createExercise('B')
    await db.entries.add({ sessionId: id, exerciseId: a, weightKg: 80, reps: [10], order: 0 })
    await db.entries.add({ sessionId: id, exerciseId: b, weightKg: 80, reps: [], order: 1 })
    expect(await finishSession(id)).toBe('finished')
    expect((await db.entries.where('sessionId').equals(id).toArray()).map((e) => e.exerciseId)).toEqual([a])
  })

  test('with only empty entries discards the session', async () => {
    const id = await startSession()
    const a = await createExercise('A')
    await db.entries.add({ sessionId: id, exerciseId: a, weightKg: null, reps: [], order: 0 })
    expect(await finishSession(id)).toBe('discarded')
    expect(await db.entries.count()).toBe(0)
  })
})

describe('deleteSession', () => {
  test('removes its entries', async () => {
    const id = await startSession()
    const ex = await createExercise('Leg Press')
    await db.entries.add({ sessionId: id, exerciseId: ex, weightKg: 80, reps: [10], order: 0 })
    await deleteSession(id)
    expect(await db.sessions.count()).toBe(0)
    expect(await db.entries.count()).toBe(0)
  })
})

describe('listPastSessions', () => {
  test('excludes the active session, newest first, includes exercise names in entry order', async () => {
    const a = await createExercise('Leg Press')
    const b = await createExercise('Chest Press')
    const s1 = await db.sessions.add({ startedAt: 1000, finishedAt: 1100 })
    const s2 = await db.sessions.add({ startedAt: 2000, finishedAt: 2100 })
    await db.entries.add({ sessionId: s2, exerciseId: a, weightKg: 1, reps: [1], order: 1 })
    await db.entries.add({ sessionId: s2, exerciseId: b, weightKg: 1, reps: [1], order: 0 })
    await db.entries.add({ sessionId: s1, exerciseId: a, weightKg: 1, reps: [1], order: 0 })
    await startSession()
    const past = await listPastSessions()
    expect(past.map((s) => s.id)).toEqual([s2, s1])
    expect(past[0].exerciseNames).toEqual(['Chest Press', 'Leg Press'])
  })
})

describe('empty entries in past sessions', () => {
  test('listPastSessions leaves out exercises with no reps', async () => {
    const a = await createExercise('A')
    const b = await createExercise('B')
    const s = await db.sessions.add({ startedAt: 1000, finishedAt: 1100 })
    await db.entries.add({ sessionId: s, exerciseId: a, weightKg: 1, reps: [1], order: 0 })
    await db.entries.add({ sessionId: s, exerciseId: b, weightKg: null, reps: [], order: 1 })
    expect((await listPastSessions())[0].exerciseNames).toEqual(['A'])
  })

  test('pruneEmptyEntries deletes only the empty entries of that session', async () => {
    const a = await createExercise('A')
    const s1 = await db.sessions.add({ startedAt: 1000, finishedAt: 1100 })
    const s2 = await db.sessions.add({ startedAt: 2000, finishedAt: 2100 })
    const keep = await db.entries.add({ sessionId: s1, exerciseId: a, weightKg: 1, reps: [1], order: 0 })
    await db.entries.add({ sessionId: s1, exerciseId: a, weightKg: null, reps: [], order: 1 })
    const other = await db.entries.add({ sessionId: s2, exerciseId: a, weightKg: null, reps: [], order: 0 })
    await pruneEmptyEntries(s1)
    expect((await db.entries.toArray()).map((e) => e.id).sort()).toEqual([keep, other].sort())
  })
})
