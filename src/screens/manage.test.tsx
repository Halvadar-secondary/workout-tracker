import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'
import { db, resetDb } from '../db/db'
import Backup from './Backup'
import Exercises from './Exercises'

beforeEach(async () => {
  await resetDb()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

const inRouter = (el: React.ReactNode) => render(<MemoryRouter>{el}</MemoryRouter>)

test('exercises screen renames an exercise on blur', async () => {
  const user = userEvent.setup()
  const id = await db.exercises.add({ name: 'Leg Press', setting: '', archived: false, createdAt: 1 })
  inRouter(<Exercises />)
  const name = await screen.findByLabelText('Name of Leg Press')
  await user.clear(name)
  await user.type(name, 'Leg Press X')
  await user.tab()
  await waitFor(async () => expect((await db.exercises.get(id))?.name).toBe('Leg Press X'))
})

test('deleting an exercise with history hides it and says so', async () => {
  const user = userEvent.setup()
  const id = await db.exercises.add({ name: 'Leg Press', setting: '', archived: false, createdAt: 1 })
  await db.entries.add({ sessionId: 1, exerciseId: id, weightKg: 1, reps: [1], order: 0 })
  inRouter(<Exercises />)
  await user.click(await screen.findByRole('button', { name: 'Delete Leg Press' }))
  expect(await screen.findByText(/has history, so it was hidden instead/i)).toBeInTheDocument()
  expect((await db.exercises.get(id))?.archived).toBe(true)
})

test('backup screen imports a file and shows an error for a bad one', async () => {
  const user = userEvent.setup()
  inRouter(<Backup />)
  const input = await screen.findByLabelText(/import backup/i)
  await user.upload(input, new File(['nope'], 'x.json', { type: 'application/json' }))
  expect(await screen.findByText(/not a valid backup/i)).toBeInTheDocument()

  const good = JSON.stringify({
    version: 1, exportedAt: 1,
    exercises: [{ id: 7, name: 'Row', setting: '', archived: false, createdAt: 1 }],
    sessions: [], entries: [],
  })
  await user.upload(input, new File([good], 'y.json', { type: 'application/json' }))
  await waitFor(async () => expect((await db.exercises.toArray()).map((e) => e.name)).toEqual(['Row']))
  expect(await screen.findByText(/backup restored/i)).toBeInTheDocument()
})
