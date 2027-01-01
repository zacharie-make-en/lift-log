import type { WorkoutSet } from './db'

// The heaviest single rep a set suggests you could do (Epley formula).
// It lets sets with different reps be compared, and is most accurate up to about 10 reps.
export const oneRepMax = (s: WorkoutSet) => (s.reps === 1 ? s.weight : s.weight * (1 + s.reps / 30))

// The set with the highest value. If several tie, the first one is when the record was set
export function best(sets: WorkoutSet[], valueOf: (s: WorkoutSet) => number) {
  return sets.reduce<WorkoutSet | undefined>((top, s) => (!top || valueOf(s) > valueOf(top) ? s : top), undefined)
}

// Whether a completed set beat everything before it. `completed` must be in workout order.
// The first day of an exercise has nothing to beat, so it never counts.
export function isRecord(set: WorkoutSet, completed: WorkoutSet[]) {
  const before = completed.slice(0, completed.indexOf(set)).filter((s) => s.exerciseId === set.exerciseId)
  if (!before.some((s) => s.date < set.date)) return false
  // A tiny margin stops lb conversions counting as a gain
  const beats = (valueOf: (s: WorkoutSet) => number) => valueOf(set) > Math.max(...before.map(valueOf)) + 0.001
  if (beats((s) => s.weight) || beats(oneRepMax)) return true
  // Without any weight, more reps is the record
  return set.weight === 0 && before.every((s) => s.weight === 0) && beats((s) => s.reps)
}
