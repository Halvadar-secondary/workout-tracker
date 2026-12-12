import { beforeEach, describe, expect, test } from 'vitest'
import { backupFileName, exportData, getLastExportAt, importData, setLastExportAt } from './backup'
import { db, resetDb } from './db'

beforeEach(async () => {
  await resetDb()
})

async function populate() {
  const ex = await db.exercises.add({ name: 'Leg Press', setting: 'seat 4', archived: false, createdAt: 1 })
  const s = await db.sessions.add({ startedAt: 1000, finishedAt: 1100 })
  await db.entries.add({ sessionId: s, exerciseId: ex, weightKg: 22.5, reps: [12, 10], order: 0 })
}

async function snapshot() {
  return {
    exercises: await db.exercises.toArray(),
    sessions: await db.sessions.toArray(),
    entries: await db.entries.toArray(),
  }
}

describe('backup', () => {
  test('export then import round-trips all rows with ids preserved', async () => {
    await populate()
    const before = await snapshot()
    const file = await exportData()
    expect(file.version).toBe(1)
    await resetDb()
    await importData(JSON.stringify(file))
    expect(await snapshot()).toEqual(before)
  })

  test('importData replaces existing data rather than merging', async () => {
    await populate()
    const file = await exportData()
    await db.exercises.add({ name: 'Extra', setting: '', archived: false, createdAt: 2 })
    await importData(JSON.stringify(file))
    expect((await db.exercises.toArray()).map((e) => e.name)).toEqual(['Leg Press'])
  })

  test('importData rejects non-JSON and leaves data unchanged', async () => {
    await populate()
    const before = await snapshot()
    await expect(importData('not json {')).rejects.toThrow(/not a valid backup/i)
    expect(await snapshot()).toEqual(before)
  })

  test.each([
    ['missing version', { exercises: [], sessions: [], entries: [] }],
    ['missing arrays', { version: 1, exercises: [] }],
    ['wrong row shape', { version: 1, exercises: [{ id: 1 }], sessions: [], entries: [] }],
    ['plain array', []],
  ])('importData rejects %s and leaves data unchanged', async (_name, payload) => {
    await populate()
    const before = await snapshot()
    await expect(importData(JSON.stringify(payload))).rejects.toThrow(/not a valid backup/i)
    expect(await snapshot()).toEqual(before)
  })

  test('backupFileName formats the local date', () => {
    expect(backupFileName(new Date(2026, 11, 13))).toBe('workouts-2026-12-13.json')
    expect(backupFileName(new Date(2026, 0, 5))).toBe('workouts-2026-01-05.json')
  })

  test('last export time round-trips through storage', () => {
    setLastExportAt(12345)
    expect(getLastExportAt()).toBe(12345)
  })
})
