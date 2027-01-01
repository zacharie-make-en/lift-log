import { useRef, useState } from 'react'
import ExerciseForm from './ExerciseForm'
import ExerciseSearch from './ExerciseSearch'
import { NO_FILTER, label, matches } from './exercises'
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
  const [filter, setFilter] = useState(NO_FILTER)
  // Phones hide the form until you add or edit; wide screens always show it
  const [adding, setAdding] = useState(false)
  const form = useRef<HTMLDivElement>(null)
  const filtering = filter.text.trim() !== '' || filter.equipment !== ''
  const found = exercises.filter((e) => matches(e, filter))
  const custom = found.filter((e) => !e.isDefault)
  const builtIn = found.filter((e) => e.isDefault)

  // When the form is above the list, bring it into view
  function edit(id: string) {
    onEdit(id)
    requestAnimationFrame(() => form.current?.scrollIntoView({ block: 'nearest' }))
  }

  function save(exercise: Exercise) {
    const saved = onSave(exercise)
    if (saved) setAdding(false)
    return saved
  }

  const row = (e: SavedExercise) => (
    <li key={e.id}>
      <span><a className="link" href={`#exercise/${e.id}`}>{label(e)}</a></span>
      <div className="tags">
        {e.primary.map((m) => <span key={m} className="tag main" title="Primary muscle">{m}</span>)}
        {e.secondary.map((m) => <span key={m} className="tag" title="Secondary muscle">{m}</span>)}
      </div>
      {!e.isDefault && (<>
        <button onClick={() => edit(e.id)}>Edit</button>
        <button className="danger" onClick={() => onDelete(e.id)}>Delete</button>
      </>)}
    </li>
  )

  return (
    <div className="columns form-first">
      <div>
        {!editing && (
          <button className="phone-only" onClick={() => setAdding(!adding)}>{adding ? 'Close form' : '+ New exercise'}</button>
        )}
        <div className="row"><ExerciseSearch filter={filter} onChange={setFilter} /></div>
        <section className="card">
          <h2>Your exercises</h2>
          {custom.length === 0 && <p className="muted">{filtering ? 'None match your search.' : 'Exercises you add will show here.'}</p>}
          <ul className="list">{custom.map(row)}</ul>
        </section>
        <section className="card">
          <h2>Built-in exercises</h2>
          {builtIn.length === 0 && <p className="muted">{filtering ? 'None match your search.' : 'There are none.'}</p>}
          <ul className="list">{builtIn.map(row)}</ul>
        </section>
      </div>
      <div ref={form} className={editing || adding ? '' : 'closed'}>
        <ExerciseForm
          key={editing ?? 'new'}
          editing={exercises.find((e) => e.id === editing)}
          onSave={save}
          onCancel={() => onEdit(null)}
        />
      </div>
    </div>
  )
}
