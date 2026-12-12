import { beforeEach, describe, expect, test } from 'vitest'
import { db, resetDb } from './db'
import {
  createExercise,
  listAllExercises,
  listExercisesForPicker,
  removeExercise,
  updateExercise,
} from './exercises'

beforeEach(async () => {
  await resetDb()
})

async function addSessionWith(exerciseIds: number[], startedAt: number) {
  const sessionId = await db.sessions.add({ startedAt, finishedAt: startedAt + 1 })
  let order = 0
  for (const exerciseId of exerciseIds) {
    await db.entries.add({ sessionId, exerciseId, weightKg: 50, reps: [10], order: order++ })
  }
  return sessionId
}

describe('createExercise', () => {
  test('trims name and stores setting default empty string', async () => {
    const id = await createExercise('  Leg Press  ')
    const ex = await db.exercises.get(id)
    expect(ex?.name).toBe('Leg Press')
    expect(ex?.setting).toBe('')
    expect(ex?.archived).toBe(false)
  })

  test('stores a given setting', async () => {
    const id = await createExercise('Leg Press', 'seat 4')
    expect((await db.exercises.get(id))?.setting).toBe('seat 4')
  })

  test('with an existing name, case-insensitive, returns the existing id', async () => {
    const a = await createExercise('Leg Press')
    const b = await createExercise(' leg press ')
    expect(b).toBe(a)
    expect(await db.exercises.count()).toBe(1)
  })

  test('matching an archived exercise unarchives it and returns its id', async () => {
    const id = await createExercise('Leg Press')
    await db.exercises.update(id, { archived: true })
    const again = await createExercise('LEG PRESS')
    expect(again).toBe(id)
    expect((await db.exercises.get(id))?.archived).toBe(false)
  })

  test('rejects an empty name', async () => {
    await expect(createExercise('   ')).rejects.toThrow()
  })
})

describe('updateExercise', () => {
  test('changes name and setting', async () => {
    const id = await createExercise('Leg Press')
    await updateExercise(id, { name: ' Leg Press 2 ', setting: 'seat 5' })
    const ex = await db.exercises.get(id)
    expect(ex?.name).toBe('Leg Press 2')
    expect(ex?.setting).toBe('seat 5')
  })
})

describe('removeExercise', () => {
  test('with no entries deletes it', async () => {
    const id = await createExercise('Leg Press')
    expect(await removeExercise(id)).toBe('deleted')
    expect(await db.exercises.get(id)).toBeUndefined()
  })

  test('with entries archives it and keeps entries', async () => {
    const id = await createExercise('Leg Press')
    await addSessionWith([id], 1000)
    expect(await removeExercise(id)).toBe('archived')
    expect((await db.exercises.get(id))?.archived).toBe(true)
    expect(await db.entries.where('exerciseId').equals(id).count()).toBe(1)
  })
})

describe('listExercisesForPicker', () => {
  test('orders recently used first, then alphabetical, excludes archived', async () => {
    const zebra = await createExercise('Zebra Curl')
    const apple = await createExercise('Apple Press')
    const mid = await createExercise('Middle Row')
    const unused = await createExercise('Banana Fly')
    const hidden = await createExercise('Aaa Hidden')
    await db.exercises.update(hidden, { archived: true })
    await addSessionWith([mid], 1000)
    await addSessionWith([zebra], 2000)
    void apple; void unused
    const names = (await listExercisesForPicker()).map((e) => e.name)
    expect(names).toEqual(['Zebra Curl', 'Middle Row', 'Apple Press', 'Banana Fly'])
  })

  test('filters by case-insensitive substring', async () => {
    await createExercise('Leg Press')
    await createExercise('Chest Press')
    await createExercise('Lat Pulldown')
    const names = (await listExercisesForPicker('PRESS')).map((e) => e.name)
    expect(names.sort()).toEqual(['Chest Press', 'Leg Press'])
  })
})

describe('listAllExercises', () => {
  test('returns non-archived exercises alphabetically', async () => {
    await createExercise('b')
    await createExercise('A')
    const h = await createExercise('c')
    await db.exercises.update(h, { archived: true })
    expect((await listAllExercises()).map((e) => e.name)).toEqual(['A', 'b'])
  })
})
