import { useState } from 'react'
import ExerciseSearch from './ExerciseSearch'
import { NO_FILTER, label, matches } from './exercises'
import type { SavedExercise } from './db'

type Props = {
  exercises: SavedExercise[] // the ones you can still add
  busy?: boolean
  onPick: (id: string) => void
}

// A button that opens a searchable list; choosing an exercise adds it and closes the list
export default function ExercisePicker({ exercises, busy, onPick }: Props) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState(NO_FILTER)
  const found = exercises.filter((e) => matches(e, filter))

  function close() {
    setOpen(false)
    setFilter(NO_FILTER)
  }

  function pick(id: string) {
    onPick(id)
    close()
  }

  if (!open) return <p><button type="button" disabled={busy} onClick={() => setOpen(true)}>+ Add exercise</button></p>

  return (
    <section className="card picker" aria-label="Add exercise" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div className="row">
        <ExerciseSearch autoFocus filter={filter} onChange={setFilter} />
        <button type="button" onClick={close}>Cancel</button>
      </div>
      {found.length === 0 && <p className="muted">None match your search.</p>}
      <ul>
        {found.map((e) => (
          <li key={e.id}><button type="button" disabled={busy} onClick={() => pick(e.id)}>{label(e)}</button></li>
        ))}
      </ul>
    </section>
  )
}
