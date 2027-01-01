import { useEffect, useState } from 'react'
import './App.css'
import ExerciseForm from './ExerciseForm'
import MuscleMap from './MuscleMap'
import Settings from './Settings'
import Templates from './Templates'
import Workout from './Workout'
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
  const [date, setDate] = useState(() => sessionStorage.getItem('date') ?? toDay(new Date()))
  const [exercises, setExercises] = useState<SavedExercise[]>([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [unit, setUnit] = useState<Unit>(() => (localStorage.getItem('unit') === 'lb' ? 'lb' : 'kg'))
  const custom = exercises.filter((e) => !e.isDefault)
  // Only ticked sets count for history, the muscle map and "last time"
  const completed = sets.filter((s) => s.done)

  useEffect(() => {
    localStorage.setItem('unit', unit)
  }, [unit])

  // Keep the chosen day when you refresh. Today isn't stored, so a tab left
  // open overnight moves on to the new day.
  useEffect(() => {
    if (date === toDay(new Date())) sessionStorage.removeItem('date')
    else sessionStorage.setItem('date', date)
  }, [date])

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
        const saved = data.session?.user.user_metadata.unit
        if (saved === 'kg' || saved === 'lb') setUnit(saved)
        setSets(loadedSets)
        setExercises(loadedExercises)
        setReady(true)
      })
      .catch((error) => alert(`Could not load your data: ${error.message}`))
  }, [])

  function changeUnit(next: Unit) {
    if (next === unit) return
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

  // Tick or edit a set: update the screen right away, then save
  async function updateSet(changed: WorkoutSet) {
    setSets((current) => current.map((s) => (s.id === changed.id ? changed : s)))
    try {
      await db.updateSet(changed.id, changed)
    } catch (error) {
      alert(`Could not save: ${(error as Error).message}`)
      setSets(await db.getSets())
    }
  }

  // Show one day's sets in a new order right away, then save it
  function reorderSets(ordered: WorkoutSet[]) {
    const ids = new Set(ordered.map((s) => s.id))
    setSets((current) => {
      let next = 0
      return current.map((s) => (ids.has(s.id) ? ordered[next++] : s))
    })
    change(() => db.reorderSets(ordered))
  }

  // Your last completed set of an exercise, preferring the same reps.
  // Sets are already sorted by day, then by their order in the workout.
  function lastSet(id: string, reps?: number) {
    const done = completed.filter((s) => s.exerciseId === id)
    return done.filter((s) => s.reps === reps).at(-1) ?? done.at(-1)
  }

  // Text like "Bench press: 3 × 8 at 60 kg"
  const describe = (group: WorkoutSet[]) => {
    const { exerciseId, reps, weight } = group[0]
    return `${nameOf(exerciseId)}: ${group.length} × ${reps} at ${fromKg(weight, unit)} ${unit}`
  }

  const daySets = sets.filter((s) => s.date === date)
  const nextPosition = Math.max(0, ...daySets.map((s) => s.position)) + 1 // new sets go last
  const dates = [...new Set(completed.map((s) => s.date))].sort().reverse()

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
      change(() => db.saveExercises([saved]))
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
        <p><button onClick={() => setDate(toDay(new Date()))}>Go to today</button></p>
        <Templates
          exercises={exercises} daySets={daySets} lastSet={lastSet} busy={busy}
          onLoad={(rows) => change(() => db.addSets(rows.map((r) => ({ ...r, date, done: false })), nextPosition))}
        />
        <Workout
          date={date} exercises={exercises} daySets={daySets} lastSet={lastSet} unit={unit} busy={busy}
          onAdd={(row) => change(() => db.addSets([{ ...row, date, done: false }], nextPosition))}
          onUpdate={updateSet}
          onReorder={reorderSets}
          onRemove={(ids) => change(() => db.deleteSets(ids))}
        />
        <MuscleMap sets={completed} exercises={exercises} date={date} />
      </>)}

      {page === 'History' && (
      <div>
        <h2>History</h2>
        {dates.length === 0 && <p>Your workouts will show here.</p>}
        <ul>
          {dates.map((d) => {
            const done = completed.filter((s) => s.date === d)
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
