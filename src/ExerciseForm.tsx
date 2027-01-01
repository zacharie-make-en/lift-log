import { useState } from 'react'
import { EQUIPMENT, MUSCLES } from './exercises'
import { KINDS } from './measures'
import type { Kind } from './measures'
import type { Equipment, Exercise, Muscle } from './exercises'

type Role = 'primary' | 'secondary'

type Props = {
  editing?: Exercise
  onSave: (exercise: Exercise) => boolean
  onCancel: () => void
}

export default function ExerciseForm({ editing, onSave, onCancel }: Props) {
  // When editing, start with the exercise's current details
  const [name, setName] = useState(editing?.name ?? '')
  const [equipment, setEquipment] = useState<Equipment>(editing?.equipment ?? 'None')
  const [kind, setKind] = useState<Kind>(editing?.kind ?? 'reps')
  const [roles, setRoles] = useState<Partial<Record<Muscle, Role>>>(() =>
    Object.fromEntries([
      ...(editing?.primary ?? []).map((m) => [m, 'primary']),
      ...(editing?.secondary ?? []).map((m) => [m, 'secondary']),
    ]))

  // Each click goes: off, primary, secondary, off
  function cycle(muscle: Muscle) {
    const next = !roles[muscle] ? 'primary' : roles[muscle] === 'primary' ? 'secondary' : undefined
    setRoles({ ...roles, [muscle]: next })
  }

  function save() {
    const primary = MUSCLES.filter((m) => roles[m] === 'primary')
    const secondary = MUSCLES.filter((m) => roles[m] === 'secondary')
    if (!name.trim() || primary.length === 0) {
      alert('Add a name and at least one primary muscle.')
      return
    }
    if (onSave({ name: name.trim(), equipment, kind, primary, secondary })) {
      setName('')
      setEquipment('None')
      setKind('reps')
      setRoles({})
    }
  }

  return (
    <section className="card">
      <h2>{editing ? 'Edit exercise' : 'New exercise'}</h2>
      <div className="row">
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Equipment
          <select value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
            {EQUIPMENT.map((q) => <option key={q}>{q}</option>)}
          </select>
        </label>
        <label>
          What you log
          <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            {Object.entries(KINDS).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
          </select>
        </label>
      </div>
      <p className="muted">Click a muscle once for primary, twice for secondary.</p>
      <div className="row">
        {MUSCLES.map((m) => (
          <button key={m} type="button" className={roles[m]} onClick={() => cycle(m)}>
            {m} {roles[m] && `(${roles[m]})`}
          </button>
        ))}
      </div>
      <div className="row">
        <button type="button" className="primary" onClick={save}>{editing ? 'Save changes' : 'Save exercise'}</button>
        {editing && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </section>
  )
}
