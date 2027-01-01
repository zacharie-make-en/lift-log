import type { Kind } from './measures'

export const MUSCLES = ['Chest', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Abs', 'Traps',
  'Lats', 'Lower back', 'Glutes', 'Quads', 'Hamstrings', 'Calves'] as const

export type Muscle = (typeof MUSCLES)[number]

// The database only accepts these, so changing the list also needs SQL
export const EQUIPMENT = ['None', 'Barbell', 'Dumbbell', 'Kettlebell', 'Machine', 'Plate',
  'Resistance Band', 'Other'] as const

export type Equipment = (typeof EQUIPMENT)[number]
export type Exercise = { name: string; equipment: Equipment; kind: Kind; primary: Muscle[]; secondary: Muscle[] }

// The name to show, like "Bench press (Barbell)", or just "Push-up" without equipment
export const label = (e: Exercise) => (e.equipment === 'None' ? e.name : `${e.name} (${e.equipment})`)

export type Filter = { text: string; equipment: Equipment | '' }
export const NO_FILTER: Filter = { text: '', equipment: '' }

// Every word typed must appear in the name, equipment, kind or muscles, so "dumbbell bench" and "cardio" work
export function matches(e: Exercise, filter: Filter) {
  if (filter.equipment && e.equipment !== filter.equipment) return false
  const all = [label(e), e.kind, ...e.primary, ...e.secondary].join(' ').toLowerCase()
  return filter.text.toLowerCase().split(/\s+/).every((word) => all.includes(word))
}
