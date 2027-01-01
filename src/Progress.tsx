import { useEffect, useState } from 'react'
import LineChart from './LineChart'
import { label } from './exercises'
import { groupBy, readable } from './format'
import type { Units } from './format'
import { clock, describe, kindOf } from './measures'
import { best, bestTimes, metricsFor } from './records'
import type { SavedExercise, WorkoutSet } from './db'

type Props = {
  exercise?: SavedExercise
  completed: WorkoutSet[]
  units: Units
  onOpen: (date: string) => void
}

// One exercise's records, chart and past workouts
export default function Progress({ exercise, completed, units, onOpen }: Props) {
  const [choice, setChoice] = useState(0)

  // You may have been far down the page you came from.
  // The braces matter: scrollTo can return a promise, which React would try to run as cleanup
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const sets = completed.filter((s) => s.exerciseId === exercise?.id)
  const days = groupBy(sets, (s) => s.date)
  const exerciseKind = exercise?.kind ?? 'reps'

  // Sets logged before the exercise's kind was changed can't be compared with the newer ones
  const kind = sets.length > 0 ? kindOf(sets[sets.length - 1], exerciseKind) : exerciseKind
  const comparable = sets.filter((s) => kindOf(s, exerciseKind) === kind)
  const metrics = metricsFor(kind, comparable, units)
  const times = kind === 'cardio' ? bestTimes(comparable) : []
  const metric = metrics[choice] ?? metrics[0]
  const points = groupBy(comparable, (s) => s.date)
    .map(([date, rows]) => ({ date, value: metric.show(metric.valueOf(best(rows, metric))) }))
    .filter((p) => Number.isFinite(p.value)) // no pace without a distance

  return (
    <>
      <button onClick={() => window.history.back()}>‹ Back</button>
      <h1 className="page-title">{exercise ? label(exercise) : 'This exercise no longer exists'}</h1>
      {exercise && sets.length === 0 && <p className="card muted">Your progress will show here once you tick some sets.</p>}
      {sets.length > 0 && (<>
        <section className="card">
          <h2>Records</h2>
          <div className="stats">
            {metrics.map((m) => {
              const top = best(comparable, m)
              const value = m.show(m.valueOf(top))
              return (
                <div key={m.name}>
                  <span className="muted">{m.name}</span>
                  <strong>{m.clock ? clock(value) : value} {m.unit}</strong>
                  {m.short !== 'Time' && <span className="muted">{describe([top], exerciseKind, units)}</span>}
                  <span className="muted">{readable(top.date)}</span>
                </div>
              )
            })}
          </div>
          {metrics[0].short === 'One-rep max' && (
            <p className="muted note">The one-rep max is worked out from your weight and reps. It is most accurate for sets of 10 reps or fewer.</p>
          )}
        </section>

        {kind === 'cardio' && comparable.some((s) => s.distance > 0) && (
          <section className="card">
            <h2>Best times</h2>
            {times.length === 0 && <p className="muted">Log a common distance, such as 1 km or 5 km, to see your best time.</p>}
            <ul className="list">
              {times.map(({ name, set }) => (
                <li key={name}>
                  <span>{name}</span>
                  <span className="muted detail">{describe([set], exerciseKind, units)}, {readable(set.date)}</span>
                  <strong>{clock(set.seconds)}</strong>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card">
          <h2>Best set each workout</h2>
          {metrics.length > 1 && (
            <div className="choice">
              {metrics.map((m, i) => (
                <button key={m.name} className={m === metric ? 'primary' : ''} aria-pressed={m === metric}
                  onClick={() => setChoice(i)}>{m.short}</button>
              ))}
            </div>
          )}
          <LineChart metric={metric} points={points} />
        </section>

        <section className="card">
          <h2>Workouts</h2>
          <ul className="list">
            {[...days].reverse().map(([date, rows]) => (
              <li key={date}>
                <span>{readable(date)}</span>
                <span className="muted detail">{describe(rows, exerciseKind, units)}</span>
                <button aria-label={`Open ${readable(date)}`} onClick={() => onOpen(date)}>Open</button>
              </li>
            ))}
          </ul>
        </section>
      </>)}
    </>
  )
}
