import { useState } from 'react'
import ExerciseForm from './ExerciseForm'
import type { SavedExercise } from './db'
import type { Exercise } from './exercises'

type Props = {
  exercises: SavedExercise[]
  editing: string | null
  onEdit: (id: string | null) => void
  onSave: (exercise: Exercise) => boolean
  onDelete: (id: string) => void
}

export default function ExerciseList({ exercises, editing, onEdit, onSave, onDelete }: Props) {
  const [search, setSearch] = useState('')

  // Match the name or any muscle
  const text = search.trim().toLowerCase()
  const found = exercises.filter((e) =>
    [e.name, ...e.primary, ...e.secondary].some((word) => word.toLowerCase().includes(text)))
  const custom = found.filter((e) => !e.isDefault)
  const builtIn = found.filter((e) => e.isDefault)

  const row = (e: SavedExercise) => (
    <li key={e.id}>
      <span>{e.name}</span>
      <div className="tags">
        {e.primary.map((m) => <span key={m} className="tag main" title="Primary muscle">{m}</span>)}
        {e.secondary.map((m) => <span key={m} className="tag" title="Secondary muscle">{m}</span>)}
      </div>
      {!e.isDefault && (<>
        <button onClick={() => onEdit(e.id)}>Edit</button>
        <button className="danger" onClick={() => onDelete(e.id)}>Delete</button>
      </>)}
    </li>
  )

  return (
    <div className="columns form-first">
      <div>
        <input type="search" className="search" aria-label="Search exercises" placeholder="Search by name or muscle"
          value={search} onChange={(e) => setSearch(e.target.value)} />
        <section className="card">
          <h2>Your exercises</h2>
          {custom.length === 0 && <p className="muted">{text ? 'None match your search.' : 'Exercises you add will show here.'}</p>}
          <ul className="list">{custom.map(row)}</ul>
        </section>
        <section className="card">
          <h2>Built-in exercises</h2>
          {builtIn.length === 0 && <p className="muted">{text ? 'None match your search.' : 'There are none.'}</p>}
          <ul className="list">{builtIn.map(row)}</ul>
        </section>
      </div>
      <ExerciseForm
        key={editing ?? 'new'}
        editing={exercises.find((e) => e.id === editing)}
        onSave={onSave}
        onCancel={() => onEdit(null)}
      />
    </div>
  )
}
