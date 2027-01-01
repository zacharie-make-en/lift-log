import type { ChangeEvent } from 'react'
import * as db from './db'
import type { SavedExercise, WorkoutSet } from './db'
import type { Exercise } from './exercises'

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
      sets: sets.map((s) => ({
        date: s.date, reps: s.reps, weight: s.weight, done: s.done, createdAt: s.createdAt,
        exercise: exercises.find((e) => e.id === s.exerciseId)?.name,
      })),
      exercises: exercises.filter((e) => !e.isDefault)
        .map(({ name, primary, secondary }) => ({ name, primary, secondary })),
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
          await db.saveExercises(data.exercises)
          const saved = await db.getExercises()
          await db.addSets(data.sets.map((s: { date: string; exercise: string; reps: number; weight: number; done?: boolean; createdAt?: string }) => {
            const match = saved.find((e) => e.name === s.exercise)
            if (!match) throw new Error(`Unknown exercise in backup: ${s.exercise}`)
            return { date: s.date, reps: s.reps, weight: s.weight, done: s.done ?? true, createdAt: s.createdAt, exerciseId: match.id }
          }), 1) // the backup lists sets in order, so numbering them in sequence keeps it
          await db.deleteSets(sets.map((s) => s.id))
          const keep = new Set(data.exercises.map((e: Exercise) => e.name))
          for (const e of exercises) if (!e.isDefault && !keep.has(e.name)) await db.deleteExercise(e.id)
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
