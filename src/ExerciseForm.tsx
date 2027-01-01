import { useState } from 'react'
import { MUSCLES } from './exercises'
import type { Exercise, Muscle } from './exercises'

type Role = 'primary' | 'secondary'

type Props = {
  editing?: Exercise
  onSave: (exercise: Exercise) => boolean
  onCancel: () => void
}

export default function ExerciseForm({ editing, onSave, onCancel }: Props) {
  // When editing, start with the exercise's current name and muscles
  const [name, setName] = useState(editing?.name ?? '')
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
    if (onSave({ name: name.trim(), primary, secondary })) {
      setName('')
      setRoles({})
    }
  }

  return (
    <section className="card">
      <h2>{editing ? 'Edit exercise' : 'New exercise'}</h2>
      <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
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
