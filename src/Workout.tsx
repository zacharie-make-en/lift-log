import { useState } from 'react'
import ExercisePicker from './ExercisePicker'
import FieldInput from './FieldInput'
import MoveButtons from './MoveButtons'
import { label } from './exercises'
import { readable } from './format'
import type { Units } from './format'
import { FIELDS, firstValues, fitKind, title, toText, valuesOf } from './measures'
import type { Kind, Values } from './measures'
import { move } from './move'
import { isRecord } from './records'
import type { SavedExercise, WorkoutSet } from './db'

type Props = {
  date: string
  exercises: SavedExercise[]
  daySets: WorkoutSet[]
  completed: WorkoutSet[]
  lastSet: (id: string) => WorkoutSet | undefined
  units: Units
  busy: boolean
  onAdd: (row: { exerciseId: string } & Values) => void
  onUpdate: (set: WorkoutSet) => void
  onReorder: (sets: WorkoutSet[]) => void
  onRemove: (ids: string[]) => void
}

export default function Workout({ date, exercises, daySets, completed, lastSet, units, busy, onAdd, onUpdate, onReorder, onRemove }: Props) {
  const ids = [...new Set(daySets.map((s) => s.exerciseId))]
  const groups = ids.map((id) => daySets.filter((s) => s.exerciseId === id))

  const moveExercise = (index: number, by: -1 | 1) => onReorder(move(groups, index, by).flat())
  const moveSet = (group: number, index: number, by: -1 | 1) =>
    onReorder(groups.flatMap((rows, g) => (g === group ? move(rows, index, by) : rows)))

  const kindOfExercise = (id: string) => exercises.find((e) => e.id === id)?.kind ?? 'reps'

  function addExercise(exerciseId: string) {
    const kind = kindOfExercise(exerciseId)
    const last = lastSet(exerciseId)
    onAdd({ exerciseId, ...(last ? fitKind(last, kind, units) : firstValues(kind, units)) })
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
        const kind = kindOfExercise(id)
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
                <tr>
                  <th>Set</th>
                  {FIELDS[kind].map((f) => <th key={f}>{title(f, kind, units)}</th>)}
                  <th className="done-column">Done</th>
                  <th aria-label="Order and remove" />
                </tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <SetRow key={`${s.id}-${units.weight}-${units.distance}`} number={i + 1} set={s} lastTime={last[i]} record={s.done && isRecord(s, completed, kind, units)} kind={kind} units={units}
                    last={i === rows.length - 1} busy={busy}
                    onMove={(by) => moveSet(g, i, by)} onUpdate={onUpdate} onRemove={() => removeSet(s)} />
                ))}
              </tbody>
            </table>
            <button disabled={busy}
              onClick={() => onAdd({ exerciseId: id, ...fitKind(previous, kind, units) })}>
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
  kind: Kind
  units: Units
  last: boolean
  busy: boolean
  onMove: (by: -1 | 1) => void
  onUpdate: (set: WorkoutSet) => void
  onRemove: () => void
}

function SetRow({ number, set, lastTime, record, kind, units, last, busy, onMove, onUpdate, onRemove }: RowProps) {
  // What the boxes hold. It is saved when you leave a box or tick the set
  const [draft, setDraft] = useState<Values>(() => valuesOf(set))

  function saveEdits() {
    if (FIELDS[kind].some((f) => draft[f] !== set[f])) onUpdate({ ...set, ...draft })
  }

  return (
    <tr className={set.done ? 'done' : ''}>
      <td>{number}</td>
      {FIELDS[kind].map((f) => (
        <td key={f}>
          <FieldInput field={f} kind={kind} units={units} value={draft[f]}
            onChange={(value) => setDraft((d) => ({ ...d, [f]: value }))} onBlur={saveEdits} />
          {lastTime && (lastTime[f] > 0 || f === 'weight') && <small className="muted">Last {toText(f, lastTime[f], kind, units)}</small>}
        </td>
      ))}
      <td><button className={set.done ? 'tick primary' : 'tick'} aria-label="Done" aria-pressed={set.done}
        onClick={() => onUpdate({ ...set, ...draft, done: !set.done })}>✓</button>
        {record && <small className="record" title="Your best so far">Record</small>}</td>
      <td className="tools"><MoveButtons label={`set ${number}`} first={number === 1} last={last} busy={busy} onMove={onMove} />
        <button className="icon danger" aria-label="Remove set" onClick={onRemove}>✕</button></td>
    </tr>
  )
}