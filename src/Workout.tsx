import { useState } from 'react'
import ExercisePicker from './ExercisePicker'
import MoveButtons from './MoveButtons'
import { label } from './exercises'
import { LB_PER_KG, fromKg, readable } from './format'
import type { Unit } from './format'
import { move } from './move'
import { isRecord } from './records'
import type { SavedExercise, WorkoutSet } from './db'

type Props = {
  date: string
  exercises: SavedExercise[]
  daySets: WorkoutSet[]
  completed: WorkoutSet[]
  lastSet: (id: string) => WorkoutSet | undefined
  unit: Unit
  busy: boolean
  onAdd: (row: { exerciseId: string; reps: number; weight: number }) => void
  onUpdate: (set: WorkoutSet) => void
  onReorder: (sets: WorkoutSet[]) => void
  onRemove: (ids: string[]) => void
}

export default function Workout({ date, exercises, daySets, completed, lastSet, unit, busy, onAdd, onUpdate, onReorder, onRemove }: Props) {
  const ids = [...new Set(daySets.map((s) => s.exerciseId))]
  const groups = ids.map((id) => daySets.filter((s) => s.exerciseId === id))

  const moveExercise = (index: number, by: -1 | 1) => onReorder(move(groups, index, by).flat())
  const moveSet = (group: number, index: number, by: -1 | 1) =>
    onReorder(groups.flatMap((rows, g) => (g === group ? move(rows, index, by) : rows)))

  function addExercise(exerciseId: string) {
    const last = lastSet(exerciseId)
    const weight = last?.weight ?? (unit === 'lb' ? 45 / LB_PER_KG : 20)
    onAdd({ exerciseId, reps: last?.reps ?? 8, weight })
  }

  // The sets you completed the last time you did an exercise, before the day on screen
  function lastTime(exerciseId: string) {
    const before = completed.filter((s) => s.exerciseId === exerciseId && s.date < date)
    return before.filter((s) => s.date === before.at(-1)?.date)
  }

  // Remove an exercise and all its sets from this day, asking first if any are ticked
  function removeExercise(name: string, rows: WorkoutSet[]) {
    const done = rows.filter((s) => s.done).length
    if (done > 0 && !window.confirm(`Remove ${name} from this workout? This deletes ${done} completed set(s).`)) return
    onRemove(rows.map((s) => s.id))
  }

  function removeSet(set: WorkoutSet) {
    if (!set.done || window.confirm('Delete this completed set?')) onRemove([set.id])
  }

  return (
    <div key={date}>
      {ids.length === 0 && <p className="card muted">Nothing here yet. Add an exercise below, or use a template.</p>}
      {ids.map((id, g) => {
        const rows = groups[g]
        const exercise = exercises.find((e) => e.id === id)
        const name = exercise ? label(exercise) : 'exercise'
        const previous = rows[rows.length - 1]
        const last = lastTime(id)
        return (
          <section key={id} className="card">
            <h3>
              <span className="title"><a className="link" href={`#exercise/${id}`}>{name}</a></span>
              <span className="muted count">
                {rows.filter((s) => s.done).length} of {rows.length} sets done
                {last.length > 0 && `, last time ${readable(last[0].date)}`}
              </span>
              <MoveButtons label={name} first={g === 0} last={g === ids.length - 1} busy={busy}
                onMove={(by) => moveExercise(g, by)} />
              <button className="icon danger" aria-label={`Remove ${name}`} disabled={busy} onClick={() => removeExercise(name, rows)}>✕</button>
            </h3>
            <table className="sets">
              <thead>
                <tr><th>Set</th><th>Weight ({unit})</th><th>Reps</th><th>Done</th><th aria-label="Order and remove" /></tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <SetRow key={`${s.id}-${unit}`} number={i + 1} set={s} lastTime={last[i]} record={s.done && isRecord(s, completed)} unit={unit}
                    last={i === rows.length - 1} busy={busy}
                    onMove={(by) => moveSet(g, i, by)} onUpdate={onUpdate} onRemove={() => removeSet(s)} />
                ))}
              </tbody>
            </table>
            <button disabled={busy}
              onClick={() => onAdd({ exerciseId: id, reps: previous.reps, weight: previous.weight })}>
              + Add set
            </button>
          </section>
        )
      })}
      <ExercisePicker exercises={exercises.filter((e) => !ids.includes(e.id))} busy={busy} onPick={addExercise} />
    </div>
  )
}

type RowProps = {
  number: number
  set: WorkoutSet
  lastTime?: WorkoutSet // the same set number, last time
  record: boolean
  unit: Unit
  last: boolean
  busy: boolean
  onMove: (by: -1 | 1) => void
  onUpdate: (set: WorkoutSet) => void
  onRemove: () => void
}

function SetRow({ number, set, lastTime, record, unit, last, busy, onMove, onUpdate, onRemove }: RowProps) {
  const factor = unit === 'lb' ? LB_PER_KG : 1
  const shown = String(fromKg(set.weight, unit))
  const [weight, setWeight] = useState(shown)
  const [reps, setReps] = useState(String(set.reps))

  // Read the boxes, keeping the old value if one is empty or invalid
  function current(): WorkoutSet {
    const r = Number(reps)
    const w = Number(weight)
    return {
      ...set,
      reps: Number.isInteger(r) && r > 0 ? r : set.reps,
      // Only convert if you changed it, so rounding never alters a saved weight
      weight: weight !== '' && weight !== shown && w >= 0 ? w / factor : set.weight,
    }
  }

  function saveEdits() {
    const next = current()
    if (next.reps !== set.reps || next.weight !== set.weight) onUpdate(next)
    if (weight === '') setWeight(shown)
    if (reps === '') setReps(String(set.reps))
  }

  return (
    <tr className={set.done ? 'done' : ''}>
      <td>{number}</td>
      <td><input type="number" min="0" step="any" inputMode="decimal" aria-label="Weight" value={weight}
        onChange={(e) => setWeight(e.target.value)} onBlur={saveEdits} />
        {lastTime && <small className="muted">Last {fromKg(lastTime.weight, unit)}</small>}</td>
      <td><input type="number" min="1" inputMode="numeric" aria-label="Reps" value={reps}
        onChange={(e) => setReps(e.target.value)} onBlur={saveEdits} />
        {lastTime && <small className="muted">Last {lastTime.reps}</small>}</td>
      <td><button className={set.done ? 'tick primary' : 'tick'} aria-label="Done" aria-pressed={set.done}
        onClick={() => onUpdate({ ...current(), done: !set.done })}>✓</button>
        {record && <small className="record" title="Your best weight, one-rep max or reps so far">Record</small>}</td>
      <td className="tools"><MoveButtons label={`set ${number}`} first={number === 1} last={last} busy={busy} onMove={onMove} />
        <button className="icon danger" aria-label="Remove set" onClick={onRemove}>✕</button></td>
    </tr>
  )
}