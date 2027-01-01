import { useState } from 'react'
import ExercisePicker from './ExercisePicker'
import FieldInput from './FieldInput'
import MoveButtons from './MoveButtons'
import { label } from './exercises'
import type { Units } from './format'
import { FIELDS, firstValues, fitKind, title as fieldTitle } from './measures'
import type { Values } from './measures'
import { move } from './move'
import type { SavedExercise } from './db'
import type { Item, Template } from './Templates'

// One exercise and what is planned for each of its sets.
// The key keeps each row's boxes with it when rows are moved or removed.
type Row = { key: number; values: Values }
type Group = { exerciseId: string; rows: Row[] }

let lastKey = 0
const newRow = (values: Values): Row => ({ key: ++lastKey, values })

function toGroups(items: Item[], exercises: SavedExercise[], units: Units): Group[] {
  const groups = new Map<string, Row[]>()
  for (const item of items) {
    const kind = exercises.find((e) => e.id === item.exerciseId)?.kind ?? 'reps'
    const rows = Array.from({ length: item.sets }, () => newRow(fitKind(item, kind, units)))
    groups.set(item.exerciseId, [...(groups.get(item.exerciseId) ?? []), ...rows])
  }
  return [...groups].map(([exerciseId, rows]) => ({ exerciseId, rows }))
}

type Props = {
  template: Template
  exercises: SavedExercise[]
  units: Units
  onSave: (name: string, items: Item[]) => Promise<void>
  onCancel: () => void
}

// Nothing is saved until you press Save changes
export default function TemplateEditor({ template, exercises, units, onSave, onCancel }: Props) {
  const [name, setName] = useState(template.name)
  const [groups, setGroups] = useState(() => toGroups(template.items, exercises, units))
  const [saving, setSaving] = useState(false)

  // Change one exercise's sets; an exercise with no sets left is removed
  const setRows = (index: number, rows: Row[]) =>
    setGroups(groups.map((g, i) => (i === index ? { ...g, rows } : g)).filter((g) => g.rows.length > 0))

  async function save() {
    const items = groups.flatMap((g) => g.rows.map(({ values }) => (
      { exerciseId: g.exerciseId, sets: 1, reps: values.reps, seconds: values.seconds, distance: values.distance })))
    if (!name.trim() || items.length === 0) {
      alert('Add a name and at least one exercise.')
      return
    }
    setSaving(true)
    await onSave(name.trim(), items)
    setSaving(false)
  }

  return (
    <section className="card">
      <h2>Edit template</h2>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {groups.map((group, g) => {
        const exercise = exercises.find((e) => e.id === group.exerciseId)
        const title = exercise ? label(exercise) : 'Deleted exercise'
        const kind = exercise?.kind ?? 'reps'
        const fields = FIELDS[kind].filter((f) => f !== 'weight') // templates never hold weights
        return (
          <div key={group.exerciseId}>
            <h3>
              <span className="title">{title}</span>
              <MoveButtons label={title} first={g === 0} last={g === groups.length - 1} busy={saving}
                onMove={(by) => setGroups(move(groups, g, by))} />
              <button type="button" className="icon danger" aria-label={`Remove ${title}`} onClick={() => setRows(g, [])}>✕</button>
            </h3>
            <table className="sets">
              <thead>
                <tr><th>Set</th>{fields.map((f) => <th key={f}>{fieldTitle(f, kind, units)}</th>)}<th aria-label="Order and remove" /></tr>
              </thead>
              <tbody>
                {group.rows.map((row, i) => (
                  <tr key={row.key}>
                    <td>{i + 1}</td>
                    {fields.map((f) => (
                      <td key={f}><FieldInput field={f} kind={kind} units={units} value={row.values[f]}
                        onChange={(value) => setRows(g, group.rows.map((r) => (
                          r === row ? { ...r, values: { ...r.values, [f]: value } } : r)))} /></td>
                    ))}
                    <td className="tools"><MoveButtons label={`set ${i + 1}`} first={i === 0} last={i === group.rows.length - 1}
                      busy={saving} onMove={(by) => setRows(g, move(group.rows, i, by))} />
                      <button type="button" className="icon danger" aria-label="Remove set"
                      onClick={() => setRows(g, group.rows.filter((r) => r !== row))}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" onClick={() => setRows(g, [...group.rows, newRow(group.rows[group.rows.length - 1].values)])}>
              + Add set
            </button>
          </div>
        )
      })}
      <ExercisePicker exercises={exercises.filter((e) => !groups.some((g) => g.exerciseId === e.id))} busy={saving}
        onPick={(exerciseId) => {
          const kind = exercises.find((e) => e.id === exerciseId)?.kind ?? 'reps'
          setGroups([...groups, { exerciseId, rows: [newRow(firstValues(kind, units))] }])
        }} />
      <div className="row">
        <button type="button" className="primary" disabled={saving} onClick={save}>Save changes</button>
        <button type="button" disabled={saving} onClick={onCancel}>Cancel</button>
      </div>
    </section>
  )
}
