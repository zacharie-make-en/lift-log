import { useState } from 'react'
import { label } from './exercises'
import { groupBy, mondayOf, readable, shiftDay, toDay } from './format'
import type { Units } from './format'
import { clock, fromMetres, kindOf } from './measures'
import type { SavedExercise, WorkoutSet } from './db'

type Props = {
  completed: WorkoutSet[]
  exercises: SavedExercise[]
  units: Units
}

const total = (sets: WorkoutSet[], field: 'distance' | 'seconds') => sets.reduce((sum, s) => sum + s[field], 0)
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const dayCount = (sets: WorkoutSet[]) => count(new Set(sets.map((s) => s.date)).size, 'day')

// One week, Monday to Sunday, with strength and cardio side by side
export default function WeekSummary({ completed, exercises, units }: Props) {
  const [thisWeek] = useState(() => mondayOf(toDay(new Date())))
  const [start, setStart] = useState(thisWeek)

  // Everything that isn't cardio counts as strength, including holds and carries
  function week(monday: string) {
    const sets = completed.filter((s) => s.date >= monday && s.date < shiftDay(monday, 7))
    const isCardio = (s: WorkoutSet) =>
      kindOf(s, exercises.find((e) => e.id === s.exerciseId)?.kind ?? 'reps') === 'cardio'
    return { strength: sets.filter((s) => !isCardio(s)), cardio: sets.filter(isCardio) }
  }

  // Text like "12.5 km, 1:05:00", leaving out whichever wasn't logged
  const amounts = (sets: WorkoutSet[]) => {
    const distance = total(sets, 'distance'), seconds = total(sets, 'seconds')
    return [
      distance > 0 && `${fromMetres(distance, units.distance)} ${units.distance}`,
      seconds > 0 && clock(seconds),
    ].filter(Boolean).join(', ')
  }

  const { strength, cardio } = week(start)
  const before = week(shiftDay(start, -7))

  return (
    <section className="card">
      <h2 className="heading">
        {start === thisWeek ? 'This week' : `Week of ${readable(start)}`}
        <span className="move">
          <button className="icon" aria-label="Previous week" disabled={!completed.some((s) => s.date < start)}
            onClick={() => setStart(shiftDay(start, -7))}>‹</button>
          <button className="icon" aria-label="Next week"
            disabled={start >= thisWeek && !completed.some((s) => s.date >= shiftDay(start, 7))}
            onClick={() => setStart(shiftDay(start, 7))}>›</button>
        </span>
      </h2>
      <div className="stats">
        <div>
          <span className="muted">Strength</span>
          <strong>{count(strength.length, 'set')}</strong>
          <span className="muted">{dayCount(strength)}</span>
          <span className="muted">Week before: {count(before.strength.length, 'set')}</span>
        </div>
        <div>
          <span className="muted">Cardio</span>
          <strong>{clock(total(cardio, 'seconds'))}</strong>
          <span className="muted">{dayCount(cardio)}</span>
          <span className="muted">Week before: {clock(total(before.cardio, 'seconds'))}</span>
        </div>
      </div>
      {cardio.length > 0 && (
        <ul className="list week-cardio">
          {groupBy(cardio, (s) => s.exerciseId).map(([id, sets]) => {
            const exercise = exercises.find((e) => e.id === id)
            return (
              <li key={id}>
                <span>{exercise && <a className="link" href={`#exercise/${id}`}>{label(exercise)}</a>}</span>
                <span className="muted detail">{amounts(sets)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
