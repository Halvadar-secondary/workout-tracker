import { beforeEach, describe, expect, test } from 'vitest'
import { db, resetDb } from './db'
import { createExercise } from './exercises'
import {
  addExerciseToSession,
  getLastEntry,
  listSessionEntries,
  normalizeReps,
  parseWeight,
  removeEntry,
  saveEntry,
} from './entries'

beforeEach(async () => {
  await resetDb()
})

describe('parseWeight', () => {
  test.each([
    ['22,5', 22.5],
    ['22.5', 22.5],
    ['80', 80],
    [' 80 ', 80],
    ['', null],
    ['abc', null],
    ['-5', null],
  ])('%j -> %j', (input, expected) => {
    expect(parseWeight(input)).toBe(expected)
  })
})

describe('normalizeReps', () => {
  test('drops null, zero, negative and NaN; rounds to integers', () => {
    expect(normalizeReps([12, null, 0, 8])).toEqual([12, 8])
    expect(normalizeReps([-1, Number.NaN, 9.6])).toEqual([10])
  })
})

async function session(startedAt: number, finished = true) {
  return db.sessions.add({ startedAt, finishedAt: finished ? startedAt + 1 : null })
}

describe('addExerciseToSession', () => {
  test('pre-fills weight and reps from the last entry', async () => {
    const ex = await createExercise('Leg Press')
    const prev = await session(1000)
    await db.entries.add({ sessionId: prev, exerciseId: ex, weightKg: 80, reps: [12, 10, 8], order: 0 })
    const now = await session(2000, false)
    const id = await addExerciseToSession(now, ex)
    const entry = await db.entries.get(id)
    expect(entry).toMatchObject({ sessionId: now, exerciseId: ex, weightKg: 80, reps: [12, 10, 8] })
  })

  test('for a never-used exercise creates weightKg null and reps []', async () => {
    const ex = await createExercise('Leg Press')
    const now = await session(2000, false)
    const entry = await db.entries.get(await addExerciseToSession(now, ex))
    expect(entry).toMatchObject({ weightKg: null, reps: [] })
  })

  test('twice for the same exercise returns the same entry id', async () => {
    const ex = await createExercise('Leg Press')
    const now = await session(2000, false)
    const a = await addExerciseToSession(now, ex)
    const b = await addExerciseToSession(now, ex)
    expect(b).toBe(a)
    expect(await db.entries.count()).toBe(1)
  })

  test('sets order to max order + 1', async () => {
    const a = await createExercise('A')
    const b = await createExercise('B')
    const now = await session(2000, false)
    await addExerciseToSession(now, a)
    const id = await addExerciseToSession(now, b)
    expect((await db.entries.get(id))?.order).toBe(1)
  })
})

describe('getLastEntry', () => {
  test('ignores the given session and later sessions', async () => {
    const ex = await createExercise('Leg Press')
    const s1 = await session(1000)
    const s2 = await session(2000)
    const s3 = await session(3000)
    const e1 = await db.entries.add({ sessionId: s1, exerciseId: ex, weightKg: 70, reps: [10], order: 0 })
    await db.entries.add({ sessionId: s2, exerciseId: ex, weightKg: 75, reps: [10], order: 0 })
    await db.entries.add({ sessionId: s3, exerciseId: ex, weightKg: 80, reps: [10], order: 0 })
    const last = await getLastEntry(ex, s2)
    expect(last?.entry.id).toBe(e1)
    expect(last?.session.id).toBe(s1)
  })

  test('returns undefined when there is no earlier entry', async () => {
    const ex = await createExercise('Leg Press')
    const s1 = await session(1000)
    expect(await getLastEntry(ex, s1)).toBeUndefined()
  })
})

describe('saveEntry', () => {
  test('stores normalized reps and the weight', async () => {
    const ex = await createExercise('Leg Press')
    const now = await session(2000, false)
    const id = await addExerciseToSession(now, ex)
    await saveEntry(id, 22.5, [10, null])
    expect(await db.entries.get(id)).toMatchObject({ weightKg: 22.5, reps: [10] })
  })
})

describe('removeEntry and listSessionEntries', () => {
  test('lists by order with exercise names; removed entries disappear', async () => {
    const a = await createExercise('A')
    const b = await createExercise('B')
    const now = await session(2000, false)
    const ea = await addExerciseToSession(now, a)
    await addExerciseToSession(now, b)
    expect((await listSessionEntries(now)).map((e) => e.exerciseName)).toEqual(['A', 'B'])
    await removeEntry(ea)
    expect((await listSessionEntries(now)).map((e) => e.exerciseName)).toEqual(['B'])
  })
})

describe('getLastEntry with empty entries', () => {
  test('skips entries that have no reps', async () => {
    const ex = await createExercise('Leg Press')
    const s1 = await session(1000)
    const s2 = await session(2000)
    const now = await session(3000, false)
    const real = await db.entries.add({ sessionId: s1, exerciseId: ex, weightKg: 80, reps: [10], order: 0 })
    await db.entries.add({ sessionId: s2, exerciseId: ex, weightKg: null, reps: [], order: 0 })
    expect((await getLastEntry(ex, now))?.entry.id).toBe(real)
  })
})
