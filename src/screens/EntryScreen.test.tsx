import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, test } from 'vitest'
import { db, resetDb } from '../db/db'
import { addExerciseToSession } from '../db/entries'
import EntryScreen from './EntryScreen'

const year = new Date().getFullYear()
let exerciseId: number
let sessionId: number

beforeEach(async () => {
  await resetDb()
  exerciseId = await db.exercises.add({ name: 'Leg Press', setting: 'seat 4, back 2', archived: false, createdAt: 1 })
  sessionId = await db.sessions.add({ startedAt: Date.now(), finishedAt: null })
})

async function withHistory() {
  const prev = await db.sessions.add({ startedAt: new Date(year, 11, 9).getTime(), finishedAt: 1 })
  await db.entries.add({ sessionId: prev, exerciseId, weightKg: 80, reps: [12, 10, 8], order: 0 })
}

function renderEntry(entryId: number) {
  return render(
    <MemoryRouter initialEntries={[`/session/${sessionId}/entry/${entryId}`]}>
      <Routes>
        <Route path="/session/:sessionId/entry/:entryId" element={<EntryScreen />} />
      </Routes>
    </MemoryRouter>,
  )
}

test('shows exercise name, setting and last time summary with date', async () => {
  await withHistory()
  renderEntry(await addExerciseToSession(sessionId, exerciseId))
  expect(await screen.findByText('Leg Press')).toBeInTheDocument()
  expect(screen.getByText('seat 4, back 2')).toBeInTheDocument()
  expect(await screen.findByText('Last time (Dec 9)')).toBeInTheDocument()
  expect(screen.getByText('80 kg · 12 · 10 · 8')).toBeInTheDocument()
})

test('shows no last-time block for a first-ever exercise', async () => {
  renderEntry(await addExerciseToSession(sessionId, exerciseId))
  expect(await screen.findByText('Leg Press')).toBeInTheDocument()
  expect(await screen.findByText(/first time/i)).toBeInTheDocument()
  expect(screen.queryByText(/last time/i)).not.toBeInTheDocument()
})

test('prefilled inputs show the entry stored weight and reps', async () => {
  await withHistory()
  renderEntry(await addExerciseToSession(sessionId, exerciseId))
  expect(await screen.findByLabelText('Weight (kg)')).toHaveValue('80')
  expect(screen.getByLabelText('Set 1 reps')).toHaveValue('12')
  expect(screen.getByLabelText('Set 2 reps')).toHaveValue('10')
  expect(screen.getByLabelText('Set 3 reps')).toHaveValue('8')
})

test('first-ever exercise starts with empty weight and one empty set', async () => {
  renderEntry(await addExerciseToSession(sessionId, exerciseId))
  expect(await screen.findByLabelText('Weight (kg)')).toHaveValue('')
  expect(screen.getByLabelText('Set 1 reps')).toHaveValue('')
  expect(screen.queryByLabelText('Set 2 reps')).not.toBeInTheDocument()
})

test('typing a weight with a comma saves 22.5', async () => {
  const user = userEvent.setup()
  const id = await addExerciseToSession(sessionId, exerciseId)
  renderEntry(id)
  const weight = await screen.findByLabelText('Weight (kg)')
  await user.clear(weight)
  await user.type(weight, '22,5')
  await waitFor(async () => expect((await db.entries.get(id))?.weightKg).toBe(22.5))
})

test('Add set appends an empty row; typed reps persist across a reload', async () => {
  const user = userEvent.setup()
  await withHistory()
  const id = await addExerciseToSession(sessionId, exerciseId)
  const { unmount } = renderEntry(id)
  await user.click(await screen.findByRole('button', { name: /add set/i }))
  const set4 = screen.getByLabelText('Set 4 reps')
  expect(set4).toHaveValue('')
  await user.type(set4, '6')
  await user.clear(screen.getByLabelText('Set 1 reps'))
  await user.type(screen.getByLabelText('Set 1 reps'), '15')
  await waitFor(async () => expect((await db.entries.get(id))?.reps).toEqual([15, 10, 8, 6]))
  unmount()
  renderEntry(id)
  expect(await screen.findByLabelText('Set 1 reps')).toHaveValue('15')
  expect(screen.getByLabelText('Set 4 reps')).toHaveValue('6')
})

test('removing a set saves the remaining reps', async () => {
  const user = userEvent.setup()
  await withHistory()
  const id = await addExerciseToSession(sessionId, exerciseId)
  renderEntry(id)
  await user.click(await screen.findByRole('button', { name: 'Remove set 2' }))
  await waitFor(async () => expect((await db.entries.get(id))?.reps).toEqual([12, 8]))
})

test('editing the setting updates the exercise', async () => {
  const user = userEvent.setup()
  renderEntry(await addExerciseToSession(sessionId, exerciseId))
  await user.click(await screen.findByRole('button', { name: /edit setting/i }))
  const input = screen.getByLabelText('Setting')
  await user.clear(input)
  await user.type(input, 'seat 5')
  await user.tab()
  await waitFor(async () => expect((await db.exercises.get(exerciseId))?.setting).toBe('seat 5'))
  expect(await screen.findByText('seat 5')).toBeInTheDocument()
})
