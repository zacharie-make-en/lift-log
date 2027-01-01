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

  const [count, setCount] = useState('1')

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
    // Make one entry per set, each with its own id
    const now = Date.now()
    const newSets = Array.from({ length: Number(count) }, (_, i) => (
      { id: now + i, date, exercise, reps: Number(reps), weight: toKg(Number(weight), unit) }))
    setSets([...sets, ...newSets])
  }

  function removeSet(id: number) {
    setSets(sets.filter((s) => s.id !== id))
  }

  const daySets = sets.filter((s) => s.date === date)
  const dates = [...new Set(sets.map((s) => s.date))].sort().reverse()

  // The name of the custom exercise being edited, or null when adding a new one
  const [editing, setEditing] = useState<string | null>(null)

  function saveExercise(saved: Exercise) {
    const taken = exercises.some(
      (e) => e.name !== editing && e.name.toLowerCase() === saved.name.toLowerCase())
    if (taken) {
      alert('That exercise already exists.')
      return false
    }
    if (editing) {
      setCustom(custom.map((e) => (e.name === editing ? saved : e)))
      // Keep logged sets connected if the name changed
      setSets(sets.map((s) => (s.exercise === editing ? { ...s, exercise: saved.name } : s)))
      if (exercise === editing) setExercise(saved.name)
      setEditing(null)
    } else {
      setCustom([...custom, saved])
      setExercise(saved.name)
    }
    return true
  }

  function deleteExercise(name: string) {
    const count = sets.filter((s) => s.exercise === name).length
    if (count > 0) {
      alert(`You can't delete ${name} because you've logged ${count} set(s) with it.`)
      return
    }
    if (!window.confirm(`Delete ${name}?`)) return
    setCustom(custom.filter((e) => e.name !== name))
    if (exercise === name) setExercise(DEFAULT_EXERCISES[0].name)
    if (editing === name) setEditing(null)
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
          Sets
          <input type="number" min="1" max="20" required value={count} onChange={(e) => setCount(e.target.value)} />
        </label>
        <label>
          Reps
          <input type="number" min="1" required value={reps} onChange={(e) => setReps(e.target.value)} />
        </label>
        <label>
          Weight ({unit})
          <input type="number" min="0" step="any" required value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
        <button>{count === '1' ? 'Add set' : 'Add sets'}</button>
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

      <div>
        <h2>Your exercises</h2>
        {custom.length === 0 && <p>Exercises you add will show here.</p>}
        <ul>
          {custom.map((e) => (
            <li key={e.name}>
              {e.name}
              <button onClick={() => setEditing(e.name)}>Edit</button>
              <button onClick={() => deleteExercise(e.name)}>Delete</button>
            </li>
          ))}
        </ul>
      </div>

      <ExerciseForm
        key={editing ?? 'new'}
        editing={custom.find((e) => e.name === editing)}
        onSave={saveExercise}
        onCancel={() => setEditing(null)}
      />

      <Backup />
    </main>
  )
}
