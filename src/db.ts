// Everything that talks to the database lives here
import { supabase } from './supabaseClient'
import type { Exercise } from './exercises'

export type WorkoutSet = { id: string; createdAt: string; date: string; exerciseId: string; reps: number; weight: number }
export type SavedExercise = Exercise & { id: string; isDefault: boolean }
export type NewSet = Omit<WorkoutSet, 'id' | 'createdAt'>

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

export async function getSets(): Promise<WorkoutSet[]> {
  const all: WorkoutSet[] = []
  // Supabase returns a limited number of rows at a time, so read in pages
  for (;;) {
    const { data, error } = await supabase.from('sets').select('*')
      .order('created_at').order('id').range(all.length, all.length + 499)
    check(error)
    if (!data || data.length === 0) return all
    all.push(...data.map((r) => ({
      id: r.id, createdAt: r.created_at, date: r.date, exerciseId: r.exercise_id,
      reps: r.reps, weight: Number(r.weight_kg),
    })))
  }
}

export async function addSets(sets: NewSet[]) {
  if (sets.length === 0) return
  const now = Date.now()
  const rows = sets.map((s, i) => ({
    date: s.date, exercise_id: s.exerciseId, reps: s.reps, weight_kg: s.weight,
    created_at: new Date(now + i).toISOString(), // keeps sets in the order you added them
  }))
  check((await supabase.from('sets').insert(rows)).error)
}

export async function deleteSets(ids: string[]) {
  for (let i = 0; i < ids.length; i += 100) {
    check((await supabase.from('sets').delete().in('id', ids.slice(i, i + 100))).error)
  }
}

export async function getExercises(): Promise<SavedExercise[]> {
  const { data, error } = await supabase.from('exercises').select('*').order('name')
  check(error)
  return (data ?? []).map((r) => ({ id: r.id, isDefault: r.user_id === null, name: r.name, primary: r.primary_muscles, secondary: r.secondary_muscles }))
}

const toRow = (e: Exercise) => ({ name: e.name, primary_muscles: e.primary, secondary_muscles: e.secondary })

export async function saveExercises(list: Exercise[]) {
  if (list.length === 0) return
  check((await supabase.from('exercises').upsert(list.map(toRow), { onConflict: 'user_id,name' })).error)
}

export async function updateExercise(id: string, e: Exercise) {
  check((await supabase.from('exercises').update(toRow(e)).eq('id', id)).error)
}

export async function deleteExercise(id: string) {
  check((await supabase.from('exercises').delete().eq('id', id)).error)
}
