import { label } from './exercises'
import { describe, groupBy, readable } from './format'
import type { Unit } from './format'
import type { SavedExercise, WorkoutSet } from './db'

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
                  <span>{exercise && <a className="link" href={`#exercise/${id}`}>{label(exercise)}</a>}</span>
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
