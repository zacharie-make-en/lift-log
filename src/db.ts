// Everything that talks to the database lives here
import { supabase } from './supabaseClient'
import type { Exercise } from './exercises'
import type { Values } from './measures'

export type WorkoutSet = Values & { id: string; createdAt: string; position: number; date: string; exerciseId: string; done: boolean }
export type SavedExercise = Exercise & { id: string; isDefault: boolean }
export type NewSet = Omit<WorkoutSet, 'id' | 'createdAt' | 'position'> & { createdAt?: string }

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

// Sets come back by day, in workout order
export async function getSets(): Promise<WorkoutSet[]> {
  const all: WorkoutSet[] = []
  // Supabase returns a limited number of rows at a time, so read in pages
  for (;;) {
    const { data, error } = await supabase.from('sets').select('*')
      .order('date').order('position').order('created_at').order('id').range(all.length, all.length + 499)
    check(error)
    if (!data || data.length === 0) return all
    all.push(...data.map((r) => ({
      id: r.id, createdAt: r.created_at, position: r.position, date: r.date, exerciseId: r.exercise_id,
      reps: r.reps, weight: Number(r.weight_kg), seconds: r.seconds, distance: Number(r.distance_m), done: r.done,
    })))
  }
}

const toColumns = (v: Values) => ({ reps: v.reps, weight_kg: v.weight, seconds: v.seconds, distance_m: v.distance })

// firstPosition is where the first new set goes in its day; the rest follow it
export async function addSets(sets: NewSet[], firstPosition: number) {
  if (sets.length === 0) return
  const now = new Date().toISOString()
  const rows = sets.map((s, i) => ({
    date: s.date, exercise_id: s.exerciseId, ...toColumns(s), done: s.done,
    position: firstPosition + i, created_at: s.createdAt ?? now,
  }))
  check((await supabase.from('sets').insert(rows)).error)
}

export async function updateSet(id: string, s: Values & { done: boolean }) {
  check((await supabase.from('sets').update({ ...toColumns(s), done: s.done }).eq('id', id)).error)
}

// Save a new order for one day's sets, numbering them from 1.
// Only the position is sent, so this can never undo an edit to a set.
export async function reorderSets(sets: WorkoutSet[]) {
  const results = await Promise.all(sets
    .map((s, i) => ({ s, position: i + 1 }))
    .filter(({ s, position }) => s.position !== position)
    .map(({ s, position }) => supabase.from('sets').update({ position }).eq('id', s.id)))
  results.forEach((r) => check(r.error))
}

export async function deleteSets(ids: string[]) {
  for (let i = 0; i < ids.length; i += 100) {
    check((await supabase.from('sets').delete().in('id', ids.slice(i, i + 100))).error)
  }
}

export async function getExercises(): Promise<SavedExercise[]> {
  const { data, error } = await supabase.from('exercises').select('*').order('name').order('equipment')
  check(error)
  return (data ?? []).map((r) => ({ id: r.id, isDefault: r.user_id === null, name: r.name, equipment: r.equipment, kind: r.kind, primary: r.primary_muscles, secondary: r.secondary_muscles }))
}

const toRow = (e: Exercise) => ({ name: e.name, equipment: e.equipment, kind: e.kind, primary_muscles: e.primary, secondary_muscles: e.secondary })

export async function saveExercises(list: Exercise[]) {
  if (list.length === 0) return
  check((await supabase.from('exercises').upsert(list.map(toRow), { onConflict: 'user_id,name,equipment' })).error)
}

export async function updateExercise(id: string, e: Exercise) {
  check((await supabase.from('exercises').update(toRow(e)).eq('id', id)).error)
}

export async function deleteExercise(id: string) {
  check((await supabase.from('exercises').delete().eq('id', id)).error)
}
