import { useEffect, useState } from 'react'
import './App.css'
import ExerciseList from './ExerciseList'
import History from './History'
import MuscleMap from './MuscleMap'
import Progress from './Progress'
import Settings from './Settings'
import Templates from './Templates'
import Workout from './Workout'
import { supabase } from './supabaseClient'
import Backup from './Backup'
import { label } from './exercises'
import type { Units } from './format'
import type { Exercise } from './exercises'
import * as db from './db'
import type { SavedExercise, WorkoutSet } from './db'

// Turn a date into text like 2026-12-31, using your local time
function toDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// The day before (-1) or after (1). Starting at noon avoids clock-change problems
function shiftDay(day: string, by: -1 | 1) {
  const d = new Date(`${day}T12:00:00`)
  d.setDate(d.getDate() + by)
  return toDay(d)
}

const PAGES = ['Workout', 'History', 'Exercises', 'Settings']

export default function App() {
  const [sets, setSets] = useState<WorkoutSet[]>([])
  const [date, setDate] = useState(() => sessionStorage.getItem('date') ?? toDay(new Date()))
  const [exercises, setExercises] = useState<SavedExercise[]>([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [units, setUnits] = useState<Units>(() => ({
    weight: localStorage.getItem('unit') === 'lb' ? 'lb' : 'kg',
    distance: localStorage.getItem('distanceUnit') === 'mi' ? 'mi' : 'km',
  }))
  // Only ticked sets count for history, the muscle map and "last time"
  const completed = sets.filter((s) => s.done)

  useEffect(() => {
    localStorage.setItem('unit', units.weight)
    localStorage.setItem('distanceUnit', units.distance)
  }, [units])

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
  // #exercise/<id> is one exercise's progress; it isn't in the menu
  const exerciseId = hash.startsWith('#exercise/') ? hash.slice('#exercise/'.length) : ''
  const page = exerciseId ? 'Progress' : PAGES.find((p) => `#${p.toLowerCase()}` === hash) ?? 'Workout'

  // Load your data once, when the app opens
  useEffect(() => {
    Promise.all([db.getSets(), db.getExercises(), supabase.auth.getSession()])
      .then(([loadedSets, loadedExercises, { data }]) => {
        const { unit, distanceUnit } = data.session?.user.user_metadata ?? {}
        setUnits((current) => ({
          weight: unit === 'kg' || unit === 'lb' ? unit : current.weight,
          distance: distanceUnit === 'km' || distanceUnit === 'mi' ? distanceUnit : current.distance,
        }))
        setSets(loadedSets)
        setExercises(loadedExercises)
        setReady(true)
      })
      .catch((error) => alert(`Could not load your data: ${error.message}`))
  }, [])

  function changeUnits(next: Units) {
    setUnits(next)
    supabase.auth.updateUser({ data: { unit: next.weight, distanceUnit: next.distance } }).then(({ error }) => {
      if (error) alert(`Could not save your units: ${error.message}`)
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

  const daySets = sets.filter((s) => s.date === date)
  const nextPosition = Math.max(0, ...daySets.map((s) => s.position)) + 1 // new sets go last

  // The ID of the custom exercise being edited, or null when adding a new one
  const [editing, setEditing] = useState<string | null>(null)

  function saveExercise(saved: Exercise) {
    const taken = exercises.some(
      (e) => e.id !== editing && e.equipment === saved.equipment
        && e.name.toLowerCase() === saved.name.toLowerCase())
    if (taken) {
      alert(`${label(saved)} already exists.`)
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

  function deleteExercise(id: string) {
    const exercise = exercises.find((e) => e.id === id)
    if (!exercise) return
    const name = label(exercise)
    const count = sets.filter((s) => s.exerciseId === id).length
    if (count > 0) {
      alert(`You can't delete ${name} because you've logged ${count} set(s) with it.`)
      return
    }
    if (!window.confirm(`Delete ${name}?`)) return
    change(() => db.deleteExercise(id))
    if (editing === id) setEditing(null)
  }

  function openDay(day: string) {
    setDate(day)
    window.location.hash = 'workout'
  }

  if (!ready) return <main><p>Loading your workouts...</p></main>

  return (
    <>
    <header className="top">
      <div>
        <strong>Lift log</strong>
        <nav>
          {PAGES.map((p) => (
            <a key={p} href={`#${p.toLowerCase()}`} className={p === (exerciseId ? 'Exercises' : page) ? 'active' : ''}
              aria-current={p === page ? 'page' : undefined}>{p}</a>
          ))}
        </nav>
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    </header>

    <main className={page === 'Workout' || page === 'Exercises' ? 'wide' : ''}>
      {page === 'Workout' && (<>
        <div className="row toolbar">
          <button aria-label="Previous day" onClick={() => setDate(shiftDay(date, -1))}>‹</button>
          <input type="date" aria-label="Workout date" value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button aria-label="Next day" onClick={() => setDate(shiftDay(date, 1))}>›</button>
          <button onClick={() => setDate(toDay(new Date()))}>Today</button>
          <Templates
            exercises={exercises} daySets={daySets} lastSet={lastSet} units={units} busy={busy}
            onLoad={(rows) => change(() => db.addSets(rows.map((r) => ({ ...r, date, done: false })), nextPosition))}
          />
        </div>
        <div className="columns">
        <Workout
          date={date} exercises={exercises} daySets={daySets} completed={completed} lastSet={lastSet} units={units} busy={busy}
          onAdd={(row) => change(() => db.addSets([{ ...row, date, done: false }], nextPosition))}
          onUpdate={updateSet}
          onReorder={reorderSets}
          onRemove={(ids) => change(() => db.deleteSets(ids))}
        />
        <MuscleMap sets={completed} exercises={exercises} date={date} />
        </div>
      </>)}

      {page === 'History' && (
        <History completed={completed} exercises={exercises} units={units}
          onOpen={openDay} />
      )}

      {page === 'Progress' && (
        <Progress key={exerciseId} exercise={exercises.find((e) => e.id === exerciseId)} completed={completed}
          units={units} onOpen={openDay} />
      )}

      {page === 'Exercises' && (
        <ExerciseList exercises={exercises} editing={editing} onEdit={setEditing}
          onSave={saveExercise} onDelete={deleteExercise} />
      )}

      {page === 'Settings' && (<>
        <Settings units={units} onUnitsChange={changeUnits} />
        <Backup sets={sets} exercises={exercises} busy={busy} change={change} />
      </>)}
    </main>
    </>
  )
}
