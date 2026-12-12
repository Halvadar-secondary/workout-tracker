import { db, type Entry, type Exercise, type Session } from './db'

export interface BackupFile {
  version: 1
  exportedAt: number
  exercises: Exercise[]
  sessions: Session[]
  entries: Entry[]
}

const INVALID = 'This file is not a valid backup.'
const LAST_EXPORT_KEY = 'lastExportAt'

export async function exportData(): Promise<BackupFile> {
  return db.transaction('r', db.exercises, db.sessions, db.entries, async () => ({
    version: 1 as const,
    exportedAt: Date.now(),
    exercises: await db.exercises.toArray(),
    sessions: await db.sessions.toArray(),
    entries: await db.entries.toArray(),
  }))
}

export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `workouts-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

const validExercise = (e: unknown) =>
  isObj(e) && isNum(e.id) && typeof e.name === 'string' && typeof e.setting === 'string' &&
  typeof e.archived === 'boolean' && isNum(e.createdAt)
const validSession = (s: unknown) =>
  isObj(s) && isNum(s.id) && isNum(s.startedAt) && (s.finishedAt === null || isNum(s.finishedAt))
const validEntry = (e: unknown) =>
  isObj(e) && isNum(e.id) && isNum(e.sessionId) && isNum(e.exerciseId) &&
  (e.weightKg === null || isNum(e.weightKg)) && Array.isArray(e.reps) && e.reps.every(isNum) &&
  isNum(e.order)

function parseBackup(json: string): BackupFile {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    throw new Error(INVALID)
  }
  if (
    !isObj(data) || data.version !== 1 ||
    !Array.isArray(data.exercises) || !Array.isArray(data.sessions) || !Array.isArray(data.entries) ||
    !data.exercises.every(validExercise) || !data.sessions.every(validSession) ||
    !data.entries.every(validEntry)
  ) {
    throw new Error(INVALID)
  }
  return data as unknown as BackupFile
}

/** Validates the backup fully, then replaces all data in one transaction. */
export async function importData(json: string): Promise<void> {
  const file = parseBackup(json)
  await db.transaction('rw', db.exercises, db.sessions, db.entries, async () => {
    await Promise.all([db.exercises.clear(), db.sessions.clear(), db.entries.clear()])
    await db.exercises.bulkAdd(file.exercises)
    await db.sessions.bulkAdd(file.sessions)
    await db.entries.bulkAdd(file.entries)
  })
}

export function getLastExportAt(): number | null {
  try {
    const v = localStorage.getItem(LAST_EXPORT_KEY)
    return v ? Number(v) : null
  } catch {
    return null
  }
}

export function setLastExportAt(ts: number): void {
  try {
    localStorage.setItem(LAST_EXPORT_KEY, String(ts))
  } catch {
    // storage unavailable; the date just won't be shown
  }
}
