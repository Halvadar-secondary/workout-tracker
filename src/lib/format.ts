export function formatEntrySummary(weightKg: number | null, reps: number[]): string {
  const weight = `${weightKg === null ? '–' : weightKg} kg`
  return [weight, ...reps].join(' · ')
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatDate(ts: number, now: Date = new Date()): string {
  const d = new Date(ts)
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`
  return d.getFullYear() === now.getFullYear() ? base : `${base}, ${d.getFullYear()}`
}
