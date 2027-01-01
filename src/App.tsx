import { useEffect, useState } from 'react'
import './App.css'
import ExerciseForm from './ExerciseForm'
import MuscleMap from './MuscleMap'
import Backup from './Backup'
import { DEFAULT_EXERCISES } from './exercises'
import type { Exercise } from './exercises'

type WorkoutSet = {
  id: number
  date: string
  exercise: string
  reps: number
  weight: number
}

// Turn a date into text like 2026-12-31, using your local time
function toDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

type Unit = 'kg' | 'lb'
const LB_PER_KG = 2.20462262

// Weights are always saved in kg and only converted for the screen
const fromKg = (kg: number, unit: Unit) => Math.round((unit === 'lb' ? kg * LB_PER_KG : kg) * 10) / 10
const toKg = (value: number, unit: Unit) => (unit === 'lb' ? value / LB_PER_KG : value)

// Read a saved list from the browser, or start empty
function load<T>(key: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]')
  } catch {
    return []
  }
}

export default function App() {
  // Sets saved before dates existed get theirs from their id
  const [sets, setSets] = useState(() =>
    load<WorkoutSet>('sets').map((s) => ({ ...s, date: s.date ?? toDay(new Date(s.id)) })))
  const [date, setDate] = useState(() => toDay(new Date()))
  const [custom, setCustom] = useState(() => load<Exercise>('exercises'))
  const exercises = [...DEFAULT_EXERCISES, ...custom]
  const [exercise, setExercise] = useState(DEFAULT_EXERCISES[0].name)
  const [unit, setUnit] = useState<Unit>(() => (localStorage.getItem('unit') === 'lb' ? 'lb' : 'kg'))

  // The newest set of an exercise: latest workout date, then latest added
  const lastSet = (name: string) =>
    sets
      .filter((s) => s.exercise === name)
      .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
      .at(-1)

  // Start the boxes with what you did last time, if there is one
  const [reps, setReps] = useState(() => String(lastSet(exercise)?.reps ?? 8))
  const [weight, setWeight] = useState(() =>
    String(fromKg(lastSet(exercise)?.weight ?? toKg(unit === 'lb' ? 45 : 20, unit), unit)))

  function pickExercise(name: string) {
    setExercise(name)
    const last = lastSet(name)
    if (last) {
      setReps(String(last.reps))
      setWeight(String(fromKg(last.weight, unit)))
    }
  }

  useEffect(() => {
    localStorage.setItem('unit', unit)
  }, [unit])

  function changeUnit(next: Unit) {
    if (next === unit) return
    // Convert what's already typed in the weight box
    if (weight !== '') setWeight(String(fromKg(toKg(Number(weight), unit), next)))
    setUnit(next)
  }

  useEffect(() => {
    localStorage.setItem('sets', JSON.stringify(sets))
  }, [sets])

  useEffect(() => {
    localStorage.setItem('exercises', JSON.stringify(custom))
  }, [custom])

  function addSet(event: { preventDefault(): void }) {
    event.preventDefault()
    const newSet = { id: Date.now(), date, exercise, reps: Number(reps), weight: toKg(Number(weight), unit) }
    setSets([...sets, newSet])
  }

  function removeSet(id: number) {
    setSets(sets.filter((s) => s.id !== id))
  }

  const daySets = sets.filter((s) => s.date === date)
  const dates = [...new Set(sets.map((s) => s.date))].sort().reverse()

  function addExercise(newExercise: Exercise) {
    if (exercises.some((e) => e.name.toLowerCase() === newExercise.name.toLowerCase())) {
      alert('That exercise already exists.')
      return false
    }
    setCustom([...custom, newExercise])
    setExercise(newExercise.name)
    return true
  }

  return (
    <main>
      <h1>Lift log</h1>

      <p>
        <label>
          Workout date
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </p>

      <p>
        Units:{' '}
        <button className={unit === 'kg' ? 'primary' : ''} onClick={() => changeUnit('kg')}>kg</button>{' '}
        <button className={unit === 'lb' ? 'primary' : ''} onClick={() => changeUnit('lb')}>lb</button>
      </p>

      <form onSubmit={addSet}>
        <label>
          Exercise
          <select value={exercise} onChange={(e) => pickExercise(e.target.value)}>
            {exercises.map((e) => (
              <option key={e.name}>{e.name}</option>
            ))}
          </select>
        </label>
        <label>
          Reps
          <input type="number" min="1" required value={reps} onChange={(e) => setReps(e.target.value)} />
        </label>
        <label>
          Weight ({unit})
          <input type="number" min="0" step="any" required value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
        <button>Add set</button>
      </form>

      <ul>
        {daySets.map((s) => (
          <li key={s.id}>
            {s.exercise}: {s.reps} reps at {fromKg(s.weight, unit)} {unit}
            <button onClick={() => removeSet(s.id)}>Remove</button>
          </li>
        ))}
      </ul>

      <MuscleMap sets={sets} exercises={exercises} date={date} />

      <div>
        <h2>History</h2>
        {dates.length === 0 && <p>Your workouts will show here.</p>}
        <ul>
          {dates.map((d) => {
            const done = sets.filter((s) => s.date === d)
            return (
              <li key={d}>
                <button onClick={() => setDate(d)}>{d}</button>{' '}
                {done.length} sets: {[...new Set(done.map((s) => s.exercise))].join(', ')}
              </li>
            )
          })}
        </ul>
      </div>

      <ExerciseForm onSave={addExercise} />

      <Backup />
    </main>
  )
}
