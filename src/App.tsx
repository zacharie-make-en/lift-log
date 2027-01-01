import { useEffect, useState } from 'react'
import './App.css'
import ExerciseForm from './ExerciseForm'
import MuscleMap from './MuscleMap'
import Backup from './Backup'
import { DEFAULT_EXERCISES } from './exercises'
import type { Exercise } from './exercises'
import * as db from './db'
import type { WorkoutSet } from './db'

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

export default function App() {
  const [sets, setSets] = useState<WorkoutSet[]>([])
  const [date, setDate] = useState(() => toDay(new Date()))
  const [custom, setCustom] = useState<Exercise[]>([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const exercises = [...DEFAULT_EXERCISES, ...custom]
  const [exercise, setExercise] = useState(DEFAULT_EXERCISES[0].name)
  const [unit, setUnit] = useState<Unit>(() => (localStorage.getItem('unit') === 'lb' ? 'lb' : 'kg'))

  // The newest set of an exercise: latest workout date, then latest added
  const lastSet = (name: string) =>
    sets
      .filter((s) => s.exercise === name)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
      .at(-1)

  const [reps, setReps] = useState('8')
  const [weight, setWeight] = useState(() => (unit === 'lb' ? '45' : '20'))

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

  // Load your data once, when the app opens
  useEffect(() => {
    Promise.all([db.getSets(), db.getExercises()])
      .then(([loadedSets, loadedExercises]) => {
        setSets(loadedSets)
        setCustom(loadedExercises)
        // Fill the boxes with your last numbers for the selected exercise
        const last = loadedSets
          .filter((s) => s.exercise === DEFAULT_EXERCISES[0].name)
          .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
          .at(-1)
        if (last) {
          setReps(String(last.reps))
          setWeight(String(fromKg(last.weight, localStorage.getItem('unit') === 'lb' ? 'lb' : 'kg')))
        }
        setReady(true)
      })
      .catch((error) => alert(`Could not load your data: ${error.message}`))
  }, [])

  function changeUnit(next: Unit) {
    if (next === unit) return
    // Convert what's already typed in the weight box
    if (weight !== '') setWeight(String(fromKg(toKg(Number(weight), unit), next)))
    setUnit(next)
  }

  // Make a change in the database, then reload what's on screen
  async function change(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
    } catch (error) {
      alert(`Something went wrong: ${(error as Error).message}`)
    }
    try {
      setSets(await db.getSets())
      setCustom(await db.getExercises())
    } catch {
      alert('Could not reload. Refresh the page.')
    }
    setBusy(false)
  }

  function addSet(event: { preventDefault(): void }) {
    event.preventDefault()
    const newSet = { date, exercise, reps: Number(reps), weight: toKg(Number(weight), unit) }
    change(() => db.addSets(Array.from({ length: Number(count) }, () => newSet)))
  }

  function removeSet(id: string) {
    change(() => db.deleteSets([id]))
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
    const oldName = editing
    if (oldName) {
      if (exercise === oldName) setExercise(saved.name)
      setEditing(null)
      change(() => db.updateExercise(oldName, saved))
    } else {
      setExercise(saved.name)
      change(() => db.saveExercises([saved]))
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
    change(() => db.deleteExercise(name))
    if (exercise === name) setExercise(DEFAULT_EXERCISES[0].name)
    if (editing === name) setEditing(null)
  }

  if (!ready) return <p>Loading your workouts...</p>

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
        <button disabled={busy}>{count === '1' ? 'Add set' : 'Add sets'}</button>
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

      <Backup sets={sets} exercises={custom} busy={busy} change={change} />
    </main>
  )
}
