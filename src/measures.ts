// The ways a set can be measured, and how each value is typed, stored and shown.
// Stored values are always kg, metres and seconds, and a value that isn't used is 0.
import { LB_PER_KG, fromKg, groupBy } from './format'
import type { Units } from './format'

export const KINDS = {
  reps: 'Weight and reps',
  time: 'Time',
  cardio: 'Distance and time',
  carry: 'Weight and distance',
} as const

export type Kind = keyof typeof KINDS
export type Field = 'weight' | 'reps' | 'distance' | 'seconds'
export type Values = Record<Field, number>

// The boxes each kind shows, in order
export const FIELDS: Record<Kind, Field[]> = {
  reps: ['weight', 'reps'],
  time: ['seconds'],
  cardio: ['distance', 'seconds'],
  carry: ['weight', 'distance'],
}

export const FIELD_NAMES: Record<Field, string> = { weight: 'Weight', reps: 'Reps', distance: 'Distance', seconds: 'Time' }

const METRES = { m: 1, km: 1000, mi: 1609.344 }

// Carries are short, so they are always in metres
export const distanceUnit = (kind: Kind, units: Units) => (kind === 'carry' ? 'm' : units.distance)

export function fromMetres(metres: number, unit: keyof typeof METRES) {
  const places = unit === 'm' ? 1 : 100
  return Math.round((metres / METRES[unit]) * places) / places
}

// Only the measured values of a set, for copying it
export const valuesOf = ({ weight, reps, distance, seconds }: Values): Values => ({ weight, reps, distance, seconds })

// What a first set starts with
export function firstValues(kind: Kind, units: Units): Values {
  const weight = units.weight === 'lb' ? 45 / LB_PER_KG : 20
  return {
    reps: { weight, reps: 8, distance: 0, seconds: 0 },
    time: { weight: 0, reps: 0, distance: 0, seconds: 60 },
    cardio: { weight: 0, reps: 0, distance: 0, seconds: 20 * 60 },
    carry: { weight, reps: 0, distance: 50, seconds: 0 },
  }[kind]
}

// Keep only the values this kind uses, filling in any it can't do without
export function fitKind(values: Partial<Values>, kind: Kind, units: Units): Values {
  const result: Values = { weight: 0, reps: 0, distance: 0, seconds: 0 }
  for (const field of FIELDS[kind]) {
    const optional = field === 'weight' || (kind === 'cardio' && field === 'distance')
    result[field] = values[field] || (optional ? 0 : firstValues(kind, units)[field])
  }
  return result
}

// 90 as "1:30", 3700 as "1:01:40"
export function clock(seconds: number) {
  const s = Math.round(seconds)
  const two = (n: number) => String(n).padStart(2, '0')
  const hours = Math.floor(s / 3600), minutes = Math.floor(s / 60) % 60
  return hours ? `${hours}:${two(minutes)}:${two(s % 60)}` : `${minutes}:${two(s % 60)}`
}

// Phone number pads have no colon, so put the colons in as digits are typed: 2530 becomes 25:30
export function typeClock(text: string) {
  const digits = text.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6)
  if (!digits) return ''
  const d = digits.padStart(3, '0')
  return d.length > 4 ? `${d.slice(0, -4)}:${d.slice(-4, -2)}:${d.slice(-2)}` : `${d.slice(0, -2)}:${d.slice(-2)}`
}

// The heading of a box, like "Weight (kg)"
export function title(field: Field, kind: Kind, units: Units) {
  if (field === 'weight') return `Weight (${units.weight})`
  if (field === 'distance') return `Distance (${distanceUnit(kind, units)})`
  return FIELD_NAMES[field]
}

// A stored value as the text in its box
export function toText(field: Field, value: number, kind: Kind, units: Units) {
  if (field === 'weight') return String(fromKg(value, units.weight))
  if (field === 'distance') return String(fromMetres(value, distanceUnit(kind, units)))
  return field === 'seconds' ? clock(value) : String(value)
}

// The text in a box as a stored value, or undefined if it isn't valid
export function fromText(field: Field, text: string, kind: Kind, units: Units) {
  if (text.trim() === '') return undefined
  if (field === 'seconds') {
    const seconds = text.split(':').reduce((total, part) => total * 60 + Number(part), 0)
    return seconds > 0 ? seconds : undefined
  }
  const n = Number(text)
  if (field === 'reps') return Number.isInteger(n) && n > 0 ? n : undefined
  if (!(n >= 0) || (kind === 'carry' && field === 'distance' && n === 0)) return undefined
  return field === 'weight' ? n / (units.weight === 'lb' ? LB_PER_KG : 1) : n * METRES[distanceUnit(kind, units)]
}

// How a set was really measured. Usually its exercise's kind, but a set logged
// before the exercise's kind was changed only has the old values.
export function kindOf(set: Values, kind: Kind): Kind {
  if (FIELDS[kind].some((f) => f !== 'weight' && set[f] > 0)) return kind
  if (set.reps > 0) return 'reps'
  if (set.seconds > 0) return set.distance > 0 ? 'cardio' : 'time'
  return 'carry'
}

// Seconds per km or mile, or Infinity when there is no distance to work it out from
export const pace = (set: Values, units: Units) =>
  (set.distance > 0 && set.seconds > 0 ? set.seconds / (set.distance / METRES[units.distance]) : Infinity)

// Text like "3 × 8 at 60 kg" or "5 km in 25:00 (5:00 /km)", putting identical sets together
export function describe(sets: Values[], exerciseKind: Kind, units: Units) {
  return groupBy(sets, (s) => FIELDS[kindOf(s, exerciseKind)].map((f) => s[f].toFixed(3)).join('|')).map(([, same]) => {
    const set = same[0]
    const kind = kindOf(set, exerciseKind)
    const text = (field: Field) => toText(field, set[field], kind, units)
    const at = set.weight > 0 ? ` at ${text('weight')} ${units.weight}` : ''
    const times = same.length > 1 ? `${same.length} × ` : ''
    if (kind === 'reps') return `${same.length} × ${set.reps}${at || ' reps'}`
    if (kind === 'time') return times + text('seconds')
    if (kind === 'carry') return `${times}${text('distance')} m${at}`
    if (set.distance === 0) return times + text('seconds')
    const speed = set.seconds > 0 ? ` in ${text('seconds')} (${clock(pace(set, units))} /${units.distance})` : ''
    return `${times}${text('distance')} ${units.distance}${speed}`
  }).join(', ')
}
