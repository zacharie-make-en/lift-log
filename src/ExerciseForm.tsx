import { useState } from 'react'
import { MUSCLES } from './exercises'
import type { Exercise, Muscle } from './exercises'

type Role = 'primary' | 'secondary'

export default function ExerciseForm({ onSave }: { onSave: (exercise: Exercise) => boolean }) {
  const [name, setName] = useState('')
  const [roles, setRoles] = useState<Partial<Record<Muscle, Role>>>({})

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
    <section>
      <h2>New exercise</h2>
      <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <p>Click a muscle once for primary, twice for secondary.</p>
      {MUSCLES.map((m) => (
        <button key={m} type="button" className={roles[m]} onClick={() => cycle(m)}>
          {m} {roles[m] && `(${roles[m]})`}
        </button>
      ))}
      <p><button type="button" onClick={save}>Save exercise</button></p>
    </section>
  )
}
