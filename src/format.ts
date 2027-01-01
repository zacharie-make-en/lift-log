import type { WorkoutSet } from './db'

export type Unit = 'kg' | 'lb'
export const LB_PER_KG = 2.20462262

// Weights are always saved in kg and only converted for the screen
export const fromKg = (kg: number, unit: Unit) => Math.round((unit === 'lb' ? kg * LB_PER_KG : kg) * 10) / 10

// Text like "Fri 1 Jan 2027". Noon keeps it on the right day in every time zone
export const readable = (day: string) => new Date(`${day}T12:00:00`)
  .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  .replace(',', '')

// Split a list into groups that share a key, keeping the order they first appear in
export function groupBy<T>(list: T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>()
  for (const item of list) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item])
  return [...groups]
}

// Text like "3 × 8 at 60 kg, 1 × 6 at 65 kg", putting identical sets together
export const describe = (sets: WorkoutSet[], unit: Unit) =>
  groupBy(sets, (s) => `${s.reps}|${s.weight.toFixed(3)}`)
    .map(([, same]) => `${same.length} × ${same[0].reps} at ${fromKg(same[0].weight, unit)} ${unit}`)
    .join(', ')
