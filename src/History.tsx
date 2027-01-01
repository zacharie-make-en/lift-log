import { label } from './exercises'
import { fromKg, readable } from './format'
import type { Unit } from './format'
import type { SavedExercise, WorkoutSet } from './db'

// Split a list into groups that share a key, keeping the order they first appear in
function groupBy<T>(list: T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>()
  for (const item of list) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item])
  return [...groups]
}

// Text like "3 × 8 at 60 kg, 1 × 6 at 65 kg", putting identical sets together
const describe = (sets: WorkoutSet[], unit: Unit) =>
  groupBy(sets, (s) => `${s.reps}|${s.weight.toFixed(3)}`)
    .map(([, same]) => `${same.length} × ${same[0].reps} at ${fromKg(same[0].weight, unit)} ${unit}`)
    .join(', ')

type Props = {
  completed: WorkoutSet[]
  exercises: SavedExercise[]
  unit: Unit
  onOpen: (date: string) => void
}

export default function History({ completed, exercises, unit, onOpen }: Props) {
  const days = groupBy(completed, (s) => s.date).sort(([a], [b]) => b.localeCompare(a))

  return (
    <>
      <h1>History</h1>
      {days.length === 0 && <p className="card muted">Your workouts will show here once you tick some sets.</p>}
      {days.map(([date, sets]) => (
        <section key={date} className="card">
          <h2 className="heading">
            {readable(date)}
            <span className="muted count">{sets.length} {sets.length === 1 ? 'set' : 'sets'}</span>
            <button aria-label={`Open ${readable(date)}`} onClick={() => onOpen(date)}>Open</button>
          </h2>
          <ul className="list">
            {groupBy(sets, (s) => s.exerciseId).map(([id, rows]) => {
              const exercise = exercises.find((e) => e.id === id)
              return (
                <li key={id}>
                  <span>{exercise && label(exercise)}</span>
                  <span className="muted detail">{describe(rows, unit)}</span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}
