import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import TemplateEditor from './TemplateEditor'
import type { SavedExercise, WorkoutSet } from './db'
import type { Units } from './format'
import { fitKind } from './measures'
import type { Values } from './measures'

// A template is the plan only: weights come from what you last lifted.
// Templates made before timed and cardio exercises have no seconds or distance.
export type Item = { exerciseId: string; sets: number; reps: number; seconds?: number; distance?: number }
export type Template = { id: string; name: string; items: Item[] }
type Row = { exerciseId: string } & Values

type Props = {
  exercises: SavedExercise[]
  daySets: WorkoutSet[]
  lastSet: (id: string, reps?: number) => WorkoutSet | undefined
  units: Units
  busy: boolean
  onLoad: (rows: Row[]) => void
}

export default function Templates({ exercises, daySets, lastSet, units, busy, onLoad }: Props) {
  const [templates, setTemplates] = useState<Template[]>([])
  const [selected, setSelected] = useState('')
  const [editing, setEditing] = useState(false)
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
    // Save each set's exercise, reps, time and distance, in order
    const items: Item[] = daySets.map((s) => (
      { exerciseId: s.exerciseId, sets: 1, reps: s.reps, seconds: s.seconds, distance: s.distance }))
    const { error } = await supabase.from('templates').insert({ name, items })
    if (error) alert(`Could not save (is the name already used?): ${error.message}`)
    else reload()
  }

  async function updateTemplate(t: Template, name: string, items: Item[]) {
    const { data, error } = await supabase.from('templates').update({ name, items }).eq('id', t.id).select('id')
    if (error) return alert(`Could not save (is the name already used?): ${error.message}`)
    // Changing a template that is gone isn't an error, it just changes nothing
    if (data.length === 0) return alert('Could not save: this template no longer exists.')
    await reload()
    setEditing(false)
  }

  async function deleteTemplate(t: Template) {
    if (!window.confirm(`Delete the template ${t.name}?`)) return
    const { error } = await supabase.from('templates').delete().eq('id', t.id)
    if (error) alert(error.message)
    setSelected('')
    reload()
  }

  // Put every set of the template in today's list, not yet ticked
  function load() {
    if (!template) return
    onLoad(template.items.flatMap((item) => {
      const exercise = exercises.find((e) => e.id === item.exerciseId)
      if (!exercise) return []
      const weight = lastSet(item.exerciseId, item.reps)?.weight ?? 0 // 0 if never completed
      const values = fitKind({ ...item, weight }, exercise.kind, units)
      return Array.from({ length: item.sets }, () => ({ exerciseId: item.exerciseId, ...values }))
    }))
    setSelected('')
  }

  if (template && editing) {
    return (
      <TemplateEditor template={template} exercises={exercises} units={units}
        onSave={(name, items) => updateTemplate(template, name, items)}
        onCancel={() => setEditing(false)} />
    )
  }

  return (
    <div className="row">
      <select value={selected} onChange={(e) => setSelected(e.target.value)}>
        <option value="">Use a template...</option>
        {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>{' '}
      {template && <button className="primary" disabled={busy} onClick={load}>Add to workout</button>}{' '}
      {template && <button onClick={() => setEditing(true)}>Edit template</button>}{' '}
      {template && <button className="danger" onClick={() => deleteTemplate(template)}>Delete template</button>}{' '}
      {daySets.length > 0 && <button onClick={saveTemplate}>Save as template</button>}
    </div>
  )
}
