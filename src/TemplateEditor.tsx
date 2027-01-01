import { useState } from 'react'
import MoveButtons from './MoveButtons'
import { move } from './move'
import type { SavedExercise } from './db'
import type { Item, Template } from './Templates'

// One exercise and the reps of each of its sets, kept as text while you type
type Group = { exerciseId: string; reps: string[] }

function toGroups(items: Item[]): Group[] {
  const groups = new Map<string, string[]>()
  for (const item of items) {
    const reps = Array.from({ length: item.sets }, () => String(item.reps))
    groups.set(item.exerciseId, [...(groups.get(item.exerciseId) ?? []), ...reps])
  }
  return [...groups].map(([exerciseId, reps]) => ({ exerciseId, reps }))
}

type Props = {
  template: Template
  exercises: SavedExercise[]
  onSave: (name: string, items: Item[]) => Promise<void>
  onCancel: () => void
}

// Nothing is saved until you press Save changes
export default function TemplateEditor({ template, exercises, onSave, onCancel }: Props) {
  const [name, setName] = useState(template.name)
  const [groups, setGroups] = useState(() => toGroups(template.items))
  const [saving, setSaving] = useState(false)

  // Change one exercise's sets; an exercise with no sets left is removed
  const setReps = (index: number, reps: string[]) =>
    setGroups(groups.map((g, i) => (i === index ? { ...g, reps } : g)).filter((g) => g.reps.length > 0))

  async function save() {
    const items = groups.flatMap((g) => g.reps.map((r) => (
      { exerciseId: g.exerciseId, sets: 1, reps: Number(r) })))
    if (!name.trim() || items.length === 0) {
      alert('Add a name and at least one exercise.')
      return
    }
    if (items.some((item) => !Number.isInteger(item.reps) || item.reps < 1)) {
      alert('Reps must be whole numbers of 1 or more.')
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
        const title = exercises.find((e) => e.id === group.exerciseId)?.name ?? 'Deleted exercise'
        return (
          <div key={group.exerciseId}>
            <h3>
              {title}{' '}
              <MoveButtons label={title} first={g === 0} last={g === groups.length - 1} busy={saving}
                onMove={(by) => setGroups(move(groups, g, by))} />
              <button type="button" className="icon danger" aria-label={`Remove ${title}`} onClick={() => setReps(g, [])}>✕</button>
            </h3>
            <table>
              <thead>
                <tr><th>Set</th><th>Reps</th><th>Order</th><th>Remove</th></tr>
              </thead>
              <tbody>
                {group.reps.map((reps, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td><input type="number" min="1" aria-label="Reps" value={reps}
                      onChange={(e) => setReps(g, group.reps.map((r, n) => (n === i ? e.target.value : r)))} /></td>
                    <td><MoveButtons label={`set ${i + 1}`} first={i === 0} last={i === group.reps.length - 1}
                      busy={saving} onMove={(by) => setReps(g, move(group.reps, i, by))} /></td>
                    <td><button type="button" className="icon danger" aria-label="Remove set"
                      onClick={() => setReps(g, group.reps.filter((_, n) => n !== i))}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" onClick={() => setReps(g, [...group.reps, group.reps[group.reps.length - 1]])}>
              + Add set
            </button>
          </div>
        )
      })}
      <p>
        <select value="" aria-label="Add exercise to template"
          onChange={(e) => setGroups([...groups, { exerciseId: e.target.value, reps: ['8'] }])}>
          <option value="" disabled>+ Add exercise...</option>
          {exercises.filter((e) => !groups.some((g) => g.exerciseId === e.id)).map((e) => (
            <option key={e.id} value={e.id}>{e.name}</option>
          ))}
        </select>
      </p>
      <div className="row">
        <button type="button" className="primary" disabled={saving} onClick={save}>Save changes</button>
        <button type="button" disabled={saving} onClick={onCancel}>Cancel</button>
      </div>
    </section>
  )
}
