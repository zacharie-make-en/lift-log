import { useEffect, useState } from 'react'
import LineChart from './LineChart'
import { label } from './exercises'
import { describe, fromKg, groupBy, readable } from './format'
import { best, oneRepMax } from './records'
import type { Unit } from './format'
import type { SavedExercise, WorkoutSet } from './db'

type Props = {
  exercise?: SavedExercise
  completed: WorkoutSet[]
  unit: Unit
  onOpen: (date: string) => void
}

// One exercise's records, chart and past workouts
export default function Progress({ exercise, completed, unit, onOpen }: Props) {
  const [choice, setChoice] = useState(0)

  // You may have been far down the page you came from.
  // The braces matter: scrollTo can return a promise, which React would try to run as cleanup
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const sets = completed.filter((s) => s.exerciseId === exercise?.id)
  const days = groupBy(sets, (s) => s.date)
  const weight = (s: WorkoutSet) => s.weight
  const reps = (s: WorkoutSet) => s.reps
  const kg = (value: number) => fromKg(value, unit)

  // Exercises done without weight are measured by reps instead
  const metrics = sets.some((s) => s.weight > 0)
    ? [
        { name: 'Estimated one-rep max', short: 'One-rep max', valueOf: oneRepMax, show: kg, unit },
        { name: 'Heaviest weight', short: 'Weight', valueOf: weight, show: kg, unit },
      ]
    : [{ name: 'Most reps', short: 'Reps', valueOf: reps, show: (n: number) => n, unit: 'reps' }]
  const metric = metrics[choice] ?? metrics[0]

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
              const top = best(sets, m.valueOf)!
              return (
                <div key={m.name}>
                  <span className="muted">{m.name}</span>
                  <strong>{m.show(m.valueOf(top))} {m.unit}</strong>
                  <span className="muted">
                    {top.weight > 0 && `${top.reps} × ${kg(top.weight)} ${unit}, `}{readable(top.date)}
                  </span>
                </div>
              )
            })}
          </div>
          {metrics.length > 1 && (
            <p className="muted note">The one-rep max is worked out from your weight and reps. It is most accurate for sets of 10 reps or fewer.</p>
          )}
        </section>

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
          <LineChart label={metric.name} unit={metric.unit} points={days.map(([date, rows]) => (
            { date, value: metric.show(Math.max(...rows.map(metric.valueOf))) }))} />
        </section>

        <section className="card">
          <h2>Workouts</h2>
          <ul className="list">
            {[...days].reverse().map(([date, rows]) => (
              <li key={date}>
                <span>{readable(date)}</span>
                <span className="muted detail">{describe(rows, unit)}</span>
                <button aria-label={`Open ${readable(date)}`} onClick={() => onOpen(date)}>Open</button>
              </li>
            ))}
          </ul>
        </section>
      </>)}
    </>
  )
}
