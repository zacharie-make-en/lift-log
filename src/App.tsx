import { useEffect, useState } from 'react'
import './App.css'
import ExerciseForm from './ExerciseForm'
import MuscleMap from './MuscleMap'
import Settings from './Settings'
import Templates from './Templates'
import { supabase } from './supabaseClient'
import Backup from './Backup'
import type { Exercise } from './exercises'
import * as db from './db'
import type { SavedExercise, WorkoutSet } from './db'

// Turn a date into text like 2026-12-31, using your local time
function toDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

type Unit = 'kg' | 'lb'
const PAGES = ['Workout', 'History', 'Exercises', 'Settings']
const LB_PER_KG = 2.20462262

// Weights are always saved in kg and only converted for the screen
const fromKg = (kg: number, unit: Unit) => Math.round((unit === 'lb' ? kg * LB_PER_KG : kg) * 10) / 10
const toKg = (value: number, unit: Unit) => (unit === 'lb' ? value / LB_PER_KG : value)

// Put sets with the same exercise, reps and weight together
function groupSets(list: WorkoutSet[]) {
  const groups = new Map<string, WorkoutSet[]>()
  for (const s of list) {
    const key = `${s.exerciseId}|${s.reps}|${s.weight.toFixed(3)}`
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  return [...groups.entries()]
}

export default function App() {
  const [sets, setSets] = useState<WorkoutSet[]>([])
  const [date, setDate] = useState(() => toDay(new Date()))
  const [exercises, setExercises] = useState<SavedExercise[]>([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const custom = exercises.filter((e) => !e.isDefault)
  const [exercise, setExercise] = useState('') // the selected exercise's id
  const [unit, setUnit] = useState<Unit>(() => (localStorage.getItem('unit') === 'lb' ? 'lb' : 'kg'))

  // The newest set of an exercise: latest workout date, then latest added
  const lastSet = (id: string) =>
    sets
      .filter((s) => s.exerciseId === id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
      .at(-1)

  const [reps, setReps] = useState('8')
  const [weight, setWeight] = useState(() => (unit === 'lb' ? '45' : '20'))

  const [count, setCount] = useState('1')

  function pickExercise(id: string) {
    setExercise(id)
    const last = lastSet(id)
    if (last) {
      setReps(String(last.reps))
      setWeight(String(fromKg(last.weight, unit)))
    }
  }

  useEffect(() => {
    localStorage.setItem('unit', unit)
  }, [unit])

  // The part of the address after # says which page to show
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const page = PAGES.find((p) => `#${p.toLowerCase()}` === hash) ?? 'Workout'

  // Load your data once, when the app opens
  useEffect(() => {
    Promise.all([db.getSets(), db.getExercises(), supabase.auth.getSession()])
      .then(([loadedSets, loadedExercises, { data }]) => {
        // Use the unit saved on your account, if there is one
        const saved = data.session?.user.user_metadata.unit
        const loadedUnit: Unit = (saved ?? localStorage.getItem('unit')) === 'lb' ? 'lb' : 'kg'
        setUnit(loadedUnit)
        setWeight(loadedUnit === 'lb' ? '45' : '20')
        setSets(loadedSets)
        setExercises(loadedExercises)
        const first = loadedExercises.find((e) => e.name === 'Bench press') ?? loadedExercises[0]
        setExercise(first?.id ?? '')
        // Fill the boxes with your last numbers for the selected exercise
        const last = loadedSets
          .filter((s) => s.exerciseId === first?.id)
          .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
          .at(-1)
        if (last) {
          setReps(String(last.reps))
          setWeight(String(fromKg(last.weight, loadedUnit)))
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
    supabase.auth.updateUser({ data: { unit: next } }).then(({ error }) => {
      if (error) alert(`Could not save your unit: ${error.message}`)
    })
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
      setExercises(await db.getExercises())
    } catch {
      alert('Could not reload. Refresh the page.')
    }
    setBusy(false)
  }

  function addSet(event: { preventDefault(): void }) {
    event.preventDefault()
    const newSet = { date, exerciseId: exercise, reps: Number(reps), weight: toKg(Number(weight), unit) }
    change(() => db.addSets(Array.from({ length: Number(count) }, () => newSet)))
  }

  function removeSet(id: string) {
    change(() => db.deleteSets([id]))
  }

  // Text like "Bench press: 3 × 8 at 60 kg"
  const describe = (group: WorkoutSet[]) => {
    const { exerciseId, reps, weight } = group[0]
    return `${nameOf(exerciseId)}: ${group.length} × ${reps} at ${fromKg(weight, unit)} ${unit}`
  }

  const daySets = sets.filter((s) => s.date === date)
  const dates = [...new Set(sets.map((s) => s.date))].sort().reverse()

  // The name of the custom exercise being edited, or null when adding a new one
  const [editing, setEditing] = useState<string | null>(null)

  function saveExercise(saved: Exercise) {
    const taken = exercises.some(
      (e) => e.id !== editing && e.name.toLowerCase() === saved.name.toLowerCase())
    if (taken) {
      alert('That exercise already exists.')
      return false
    }
    const id = editing
    if (id) {
      setEditing(null)
      change(() => db.updateExercise(id, saved))
    } else {
      change(async () => {
        await db.saveExercises([saved])
        const added = (await db.getExercises()).find((e) => e.name === saved.name)
        if (added) setExercise(added.id)
      })
    }
    return true
  }

  const nameOf = (id: string) => exercises.find((e) => e.id === id)?.name ?? ''

  function deleteExercise(id: string) {
    const name = nameOf(id)
    const count = sets.filter((s) => s.exerciseId === id).length
    if (count > 0) {
      alert(`You can't delete ${name} because you've logged ${count} set(s) with it.`)
      return
    }
    if (!window.confirm(`Delete ${name}?`)) return
    change(() => db.deleteExercise(id))
    if (exercise === id) setExercise(exercises.find((e) => e.isDefault)?.id ?? '')
    if (editing === id) setEditing(null)
  }

  if (!ready) return <p>Loading your workouts...</p>

  return (
    <main>
      <h1>Lift log</h1>
      <nav>
        {PAGES.map((p) => (
          <a key={p} href={`#${p.toLowerCase()}`} className={p === page ? 'active' : ''}>{p}</a>
        ))}
      </nav>

      {page === 'Workout' && (<>

      <p>
        <label>
          Workout date
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </p>

      <Templates
        exercises={exercises} sets={sets} daySets={daySets} unit={unit} busy={busy}
        onLog={(exerciseId, count, reps, weight) =>
          change(() => db.addSets(Array.from({ length: count }, () => ({ date, exerciseId, reps, weight }))))}
      />

      <form onSubmit={addSet}>
        <label>
          Exercise
          <select value={exercise} onChange={(e) => pickExercise(e.target.value)}>
            {exercises.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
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
        {groupSets(daySets).map(([key, group]) => (
          <li key={key}>
            {describe(group)}
            {group.length > 1 && (
              <button disabled={busy} onClick={() => removeSet(group[group.length - 1].id)}>Remove one</button>
            )}
            <button disabled={busy} onClick={() => change(() => db.deleteSets(group.map((s) => s.id)))}>
              {group.length > 1 ? 'Remove all' : 'Remove'}
            </button>
          </li>
        ))}
      </ul>

      <MuscleMap sets={sets} exercises={exercises} date={date} />

      </>)}

      {page === 'History' && (
      <div>
        <h2>History</h2>
        {dates.length === 0 && <p>Your workouts will show here.</p>}
        <ul>
          {dates.map((d) => {
            const done = sets.filter((s) => s.date === d)
            return (
              <li key={d}>
                <button onClick={() => { setDate(d); window.location.hash = 'workout' }}>{d}</button>{' '}
                <ul>
                  {groupSets(done).map(([key, group]) => (
                    <li key={key}>{describe(group)}</li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ul>
      </div>

      )}

      {page === 'Exercises' && (<>
      <div>
        <h2>Your exercises</h2>
        {custom.length === 0 && <p>Exercises you add will show here.</p>}
        <ul>
          {custom.map((e) => (
            <li key={e.id}>
              {e.name}
              <button onClick={() => setEditing(e.id)}>Edit</button>
              <button onClick={() => deleteExercise(e.id)}>Delete</button>
            </li>
          ))}
        </ul>
      </div>

      <ExerciseForm
        key={editing ?? 'new'}
        editing={custom.find((e) => e.id === editing)}
        onSave={saveExercise}
        onCancel={() => setEditing(null)}
      />

      </>)}

      {page === 'Settings' && (<>
        <Settings unit={unit} onUnitChange={changeUnit} />
        <Backup sets={sets} exercises={exercises} busy={busy} change={change} />
      </>)}
    </main>
  )
}
