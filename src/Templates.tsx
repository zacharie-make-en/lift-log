import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import type { SavedExercise, WorkoutSet } from './db'

type Item = { exerciseId: string; sets: number; reps: number }
type Template = { id: string; name: string; items: Item[] }
type Log = (exerciseId: string, count: number, reps: number, weightKg: number) => void

type Props = {
  exercises: SavedExercise[]
  sets: WorkoutSet[]
  daySets: WorkoutSet[]
  unit: 'kg' | 'lb'
  busy: boolean
  onLog: Log
}

const LB_PER_KG = 2.20462262

export default function Templates({ exercises, sets, daySets, unit, busy, onLog }: Props) {
  const [templates, setTemplates] = useState<Template[]>([])
  const [selected, setSelected] = useState('')
  const template = templates.find((t) => t.id === selected)

  async function reload() {
    const { data, error } = await supabase.from('templates').select('*').order('name')
    if (error) alert(`Could not load templates: ${error.message}`)
    else setTemplates(data)
  }

  useEffect(() => {
    reload()
  }, [])

  async function saveTemplate() {
    const name = window.prompt('Template name, for example Push day')?.trim()
    if (!name) return
    // One line per exercise and rep count
    const items: Item[] = []
    for (const s of daySets) {
      const item = items.find((i) => i.exerciseId === s.exerciseId && i.reps === s.reps)
      if (item) item.sets++
      else items.push({ exerciseId: s.exerciseId, sets: 1, reps: s.reps })
    }
    const { error } = await supabase.from('templates').insert({ name, items })
    if (error) alert(`Could not save (is the name already used?): ${error.message}`)
    else reload()
  }

  async function deleteTemplate(t: Template) {
    if (!window.confirm(`Delete the template ${t.name}?`)) return
    const { error } = await supabase.from('templates').delete().eq('id', t.id)
    if (error) alert(error.message)
    setSelected('')
    reload()
  }

  // Your newest weight for this exercise, preferring the same number of reps
  function lastWeight(item: Item) {
    const done = sets
      .filter((s) => s.exerciseId === item.exerciseId)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    return (done.filter((s) => s.reps === item.reps).at(-1) ?? done.at(-1))?.weight ?? 0
  }

  return (
    <div>
      <p>
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Use a template...</option>
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>{' '}
        {template && <button onClick={() => deleteTemplate(template)}>Delete template</button>}{' '}
        {daySets.length > 0 && <button onClick={saveTemplate}>Save this workout as a template</button>}
      </p>
      {template?.items.map((item, i) => {
        const exercise = exercises.find((e) => e.id === item.exerciseId)
        if (!exercise) return null // the exercise was deleted
        return (
          <Row key={`${template.id}-${i}-${unit}`} name={exercise.name} item={item}
            weightKg={lastWeight(item)} unit={unit} busy={busy} onLog={onLog} />
        )
      })}
    </div>
  )
}

type RowProps = { name: string; item: Item; weightKg: number; unit: 'kg' | 'lb'; busy: boolean; onLog: Log }

function Row({ name, item, weightKg, unit, busy, onLog }: RowProps) {
  const factor = unit === 'lb' ? LB_PER_KG : 1
  const [count, setCount] = useState(String(item.sets))
  const [reps, setReps] = useState(String(item.reps))
  const [weight, setWeight] = useState(String(Math.round(weightKg * factor * 10) / 10))

  function log(event: { preventDefault(): void }) {
    event.preventDefault()
    onLog(item.exerciseId, Number(count), Number(reps), Number(weight) / factor)
  }

  return (
    <form onSubmit={log} style={{ marginBottom: 8 }}>
      <strong style={{ width: 180 }}>{name}</strong>
      <label>Sets<input type="number" min="1" max="20" required value={count} onChange={(e) => setCount(e.target.value)} /></label>
      <label>Reps<input type="number" min="1" required value={reps} onChange={(e) => setReps(e.target.value)} /></label>
      <label>Weight ({unit})<input type="number" min="0" step="any" required value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
      <button disabled={busy}>Log</button>
    </form>
  )
}
