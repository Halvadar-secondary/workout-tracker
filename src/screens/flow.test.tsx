import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import { db, resetDb } from '../db/db'

beforeEach(async () => {
  await resetDb()
  window.location.hash = '#/'
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

test('start a workout, add a new exercise, finish it, see it in history', async () => {
  const user = userEvent.setup()
  render(<App />)

  await user.click(await screen.findByRole('button', { name: /start workout/i }))
  await user.click(await screen.findByRole('link', { name: /add exercise/i }))

  await user.type(await screen.findByPlaceholderText(/search or add/i), 'Leg Press')
  await user.click(await screen.findByRole('button', { name: /new exercise "Leg Press"/i }))
  await user.click(await screen.findByRole('button', { name: /^add$/i }))

  await waitFor(() => expect(window.location.hash).toMatch(/#\/session\/\d+\/entry\/\d+/))
  const entry = (await db.entries.toArray())[0]
  await db.entries.update(entry.id!, { weightKg: 80, reps: [10] })

  window.location.hash = `#/session/${entry.sessionId}`
  await user.click(await screen.findByRole('button', { name: /finish/i }))

  expect(await screen.findByText('Leg Press')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: /start workout/i })).toBeInTheDocument()
})

test('home shows Resume when a workout is in progress', async () => {
  await db.sessions.add({ startedAt: Date.now(), finishedAt: null })
  render(<App />)
  expect(await screen.findByRole('button', { name: /resume workout/i })).toBeInTheDocument()
})

test('session screen lists entries with summary and can remove one', async () => {
  const sid = await db.sessions.add({ startedAt: Date.now(), finishedAt: null })
  const ex = await db.exercises.add({ name: 'Chest Press', setting: '', archived: false, createdAt: 1 })
  await db.entries.add({ sessionId: sid, exerciseId: ex, weightKg: 80, reps: [12, 10, 8], order: 0 })
  window.location.hash = `#/session/${sid}`
  const user = userEvent.setup()
  render(<App />)
  expect(await screen.findByText('80 kg · 12 · 10 · 8')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /remove chest press/i }))
  await waitFor(async () => expect(await db.entries.count()).toBe(0))
})

test('opening a finished session removes its empty entries', async () => {
  const sid = await db.sessions.add({ startedAt: 1000, finishedAt: 1100 })
  const ex = await db.exercises.add({ name: 'Row', setting: '', archived: false, createdAt: 1 })
  await db.entries.add({ sessionId: sid, exerciseId: ex, weightKg: null, reps: [], order: 0 })
  window.location.hash = `#/session/${sid}`
  render(<App />)
  await waitFor(async () => expect(await db.entries.count()).toBe(0))
})
