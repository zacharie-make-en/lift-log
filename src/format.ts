export type Units = { weight: 'kg' | 'lb'; distance: 'km' | 'mi' }
export const LB_PER_KG = 2.20462262

// Weights are always saved in kg and only converted for the screen
export const fromKg = (kg: number, unit: Units['weight']) => Math.round((unit === 'lb' ? kg * LB_PER_KG : kg) * 10) / 10

// Text like "Fri 1 Jan 2027". Noon keeps it on the right day in every time zone
export const readable = (day: string) => new Date(`${day}T12:00:00`)
  .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  .replace(',', '')

// Turn a date into text like 2026-12-31, using your local time
export function toDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Move a day by a number of days, such as -1 for the day before. Starting at noon avoids clock-change problems
export function shiftDay(day: string, by: number) {
  const d = new Date(`${day}T12:00:00`)
  d.setDate(d.getDate() + by)
  return toDay(d)
}

// The Monday of a day's week. getDay() counts from Sunday
export const mondayOf = (day: string) => shiftDay(day, -((new Date(`${day}T12:00:00`).getDay() + 6) % 7))

// Split a list into groups that share a key, keeping the order they first appear in
export function groupBy<T>(list: T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>()
  for (const item of list) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item])
  return [...groups]
}
