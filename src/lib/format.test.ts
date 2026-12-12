import { describe, expect, test } from 'vitest'
import { formatDate, formatEntrySummary } from './format'

describe('formatEntrySummary', () => {
  test.each([
    [80, [12, 10, 8], '80 kg · 12 · 10 · 8'],
    [22.5, [10], '22.5 kg · 10'],
    [null, [10], '– kg · 10'],
    [80, [], '80 kg'],
  ] as const)('%j %j -> %s', (w, reps, expected) => {
    expect(formatEntrySummary(w, [...reps])).toBe(expected)
  })
})

describe('formatDate', () => {
  test('omits the year for the current year', () => {
    const now = new Date(2026, 11, 13)
    expect(formatDate(new Date(2026, 11, 9).getTime(), now)).toBe('Dec 9')
  })
  test('includes the year otherwise', () => {
    const now = new Date(2026, 11, 13)
    expect(formatDate(new Date(2025, 11, 9).getTime(), now)).toBe('Dec 9, 2025')
  })
})
