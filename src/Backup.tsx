import type { ChangeEvent } from 'react'
import * as db from './db'
import { label } from './exercises'
import type { SavedExercise, WorkoutSet } from './db'
import type { Equipment, Exercise } from './exercises'

// A set in a backup file. Older backups have no equipment, builtIn, done, createdAt, seconds or distance
type BackupSet = {
  date: string; exercise: string; equipment?: Equipment; builtIn?: boolean
  reps: number; weight: number; seconds?: number; distance?: number; done?: boolean; createdAt?: string
}

// Find a backup set's exercise. Before equipment existed, a name meant your own exercise
// if you had one, otherwise the built-in, which was the barbell version or used nothing.
function findExercise(saved: SavedExercise[], custom: Exercise[], s: BackupSet) {
  const find = (equipment: Equipment, builtIn: boolean) =>
    saved.find((e) => e.name === s.exercise && e.equipment === equipment && e.isDefault === builtIn)
  if (s.equipment) return find(s.equipment, s.builtIn ?? false)
  if (custom.some((e) => e.name === s.exercise)) return find('None', false)
  return find('Barbell', true) ?? find('None', true)
}

type Props = {
  sets: WorkoutSet[]
  exercises: SavedExercise[]
  busy: boolean
  change: (action: () => Promise<void>) => Promise<void>
}

export default function Backup({ sets, exercises, busy, change }: Props) {
  function exportData() {
    // Backups use exercise names, so they still work if IDs change
    const backup = {
      sets: sets.map((s) => {
        const e = exercises.find((e) => e.id === s.exerciseId)
        return {
          date: s.date, reps: s.reps, weight: s.weight, seconds: s.seconds, distance: s.distance, done: s.done, createdAt: s.createdAt,
          exercise: e?.name, equipment: e?.equipment, builtIn: e?.isDefault,
        }
      }),
      exercises: exercises.filter((e) => !e.isDefault)
        .map(({ name, equipment, kind, primary, secondary }) => ({ name, equipment, kind, primary, secondary })),
    }
    const file = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'lift-log-backup.json'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!Array.isArray(data.sets) || !Array.isArray(data.exercises)) throw new Error('Wrong format')
      if (window.confirm('Replace everything in your account with this backup?')) {
        await change(async () => {
          // Add the backup first and remove old data after, so a failure loses nothing
          const custom: Exercise[] = data.exercises.map((e: Exercise) => (
            { ...e, equipment: e.equipment ?? 'None', kind: e.kind ?? 'reps' }))
          await db.saveExercises(custom)
          const saved = await db.getExercises()
          await db.addSets(data.sets.map((s: BackupSet) => {
            const match = findExercise(saved, custom, s)
            if (!match) throw new Error(`Unknown exercise in backup: ${s.exercise}`)
            return {
              date: s.date, reps: s.reps, weight: s.weight, seconds: s.seconds ?? 0, distance: s.distance ?? 0,
              done: s.done ?? true, createdAt: s.createdAt, exerciseId: match.id,
            }
          }), 1) // the backup lists sets in order, so numbering them in sequence keeps it
          await db.deleteSets(sets.map((s) => s.id))
          const keep = new Set(custom.map(label))
          for (const e of exercises) if (!e.isDefault && !keep.has(label(e))) await db.deleteExercise(e.id)
        })
      }
    } catch {
      alert('That file is not a Lift log backup.')
    }
    input.value = ''
  }

  return (
    <section className="card">
      <h2>Backup</h2>
      <button onClick={exportData}>Export backup</button>
      <p>
        <label>
          Import backup
          <input type="file" accept=".json" disabled={busy} onChange={importData} />
        </label>
      </p>
    </section>
  )
}
