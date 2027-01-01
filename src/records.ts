import { distanceUnit, fromMetres, kindOf, pace } from './measures'
import type { Kind, Values } from './measures'
import { fromKg } from './format'
import type { Units } from './format'
import type { WorkoutSet } from './db'

// Something that can have a record and be charted
export type Metric = {
  name: string
  short: string
  unit: string
  valueOf: (s: Values) => number
  show: (value: number) => number // as the number to display
  clock?: boolean // display it as a time
  lower?: boolean // lower is better
  minStep: number // the smallest gap worth showing on a chart's axis
}

// The heaviest single rep a set suggests you could do (Epley formula).
// It lets sets with different reps be compared, and is most accurate up to about 10 reps.
const oneRepMax = (s: Values) => (s.reps === 1 ? s.weight : s.weight * (1 + s.reps / 30))

// What counts as better for these sets, which must all be the same kind
export function metricsFor(kind: Kind, sets: Values[], units: Units): Metric[] {
  const same = (value: number) => value
  const kg = (value: number) => fromKg(value, units.weight)
  const weight: Metric = { name: 'Heaviest weight', short: 'Weight', unit: units.weight, valueOf: (s) => s.weight, show: kg, minStep: 1 }
  const distance: Metric = {
    name: 'Longest distance', short: 'Distance', unit: distanceUnit(kind, units), valueOf: (s) => s.distance,
    show: (value) => fromMetres(value, distanceUnit(kind, units)), minStep: kind === 'carry' ? 1 : 0.1,
  }
  const time: Metric = { name: 'Longest time', short: 'Time', unit: '', valueOf: (s) => s.seconds, show: same, clock: true, minStep: 1 }
  const weighted = sets.some((s) => s.weight > 0)

  if (kind === 'time') return [time]
  if (kind === 'carry') return weighted ? [weight, distance] : [distance]
  if (kind === 'cardio') {
    if (!sets.some((s) => s.distance > 0)) return [time]
    const fastest: Metric = {
      name: 'Fastest pace', short: 'Pace', unit: `/${units.distance}`, valueOf: (s) => pace(s, units), show: same,
      clock: true, lower: true, minStep: 1,
    }
    return sets.some((s) => pace(s, units) < Infinity) ? [distance, fastest] : [distance]
  }
  return weighted
    ? [{ name: 'Estimated one-rep max', short: 'One-rep max', unit: units.weight, valueOf: oneRepMax, show: kg, minStep: 1 }, weight]
    : [{ name: 'Most reps', short: 'Reps', unit: 'reps', valueOf: (s) => s.reps, show: same, minStep: 1 }]
}

// Higher is always better for a score
const score = (metric: Metric, s: Values) => (metric.lower ? -metric.valueOf(s) : metric.valueOf(s))

// The best set. If several tie, the first one is when the record was set
export function best(sets: WorkoutSet[], metric: Metric) {
  return sets.reduce((top, s) => (score(metric, s) > score(metric, top) ? s : top))
}

// Distances with their own best time, in metres
const DISTANCES: [string, number][] = [
  ['100 m', 100], ['200 m', 200], ['400 m', 400], ['500 m', 500], ['1 km', 1000], ['1 mile', 1609.344], ['2 km', 2000],
  ['5 km', 5000], ['10 km', 10000], ['20 km', 20000], ['Half marathon', 21097.5], ['40 km', 40000],
  ['Marathon', 42195], ['100 km', 100000],
]

// A set counts towards a distance from just under it, so 3.1 miles is 5 km, to 5% over it
const covers = (s: Values, metres: number) => s.seconds > 0 && s.distance >= metres * 0.995 && s.distance <= metres * 1.05

// The fastest set at each distance that has one. If several tie, the first one counts
export const bestTimes = (sets: WorkoutSet[]) =>
  DISTANCES.flatMap(([name, metres]) => {
    const matching = sets.filter((s) => covers(s, metres))
    return matching.length > 0 ? [{ name, set: matching.reduce((top, s) => (s.seconds < top.seconds ? s : top)) }] : []
  })

// Whether a completed set beat everything before it. `completed` must be in workout order.
// The first day of an exercise has nothing to beat, so it never counts.
export function isRecord(set: WorkoutSet, completed: WorkoutSet[], exerciseKind: Kind, units: Units) {
  const kind = kindOf(set, exerciseKind)
  const before = completed.slice(0, completed.indexOf(set))
    .filter((s) => s.exerciseId === set.exerciseId && kindOf(s, exerciseKind) === kind)
  if (!before.some((s) => s.date < set.date)) return false
  const fasterAtDistance = DISTANCES.some(([, metres]) => {
    const earlier = before.filter((s) => covers(s, metres))
    return covers(set, metres) && earlier.length > 0 && earlier.every((s) => set.seconds < s.seconds)
  })
  if (fasterAtDistance) return true
  // Pace is left out, or any short sprint would beat every long run.
  // A tiny margin stops unit conversions counting as a gain.
  return metricsFor(kind, [...before, set], units).filter((m) => !m.lower)
    .some((m) => score(m, set) > Math.max(...before.map((s) => score(m, s))) + 0.001)
}
