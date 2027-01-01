import type { ChangeEvent } from 'react'
import * as db from './db'
import type { WorkoutSet } from './db'
import type { Exercise } from './exercises'

type Props = {
  sets: WorkoutSet[]
  exercises: Exercise[]
  busy: boolean
  change: (action: () => Promise<void>) => Promise<void>
}

export default function Backup({ sets, exercises, busy, change }: Props) {
  function exportData() {
    const file = new Blob([JSON.stringify({ sets, exercises }, null, 2)], { type: 'application/json' })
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
          await db.addSets(data.sets)
          await db.deleteSets(sets.map((s) => s.id))
          const keep = new Set(data.exercises.map((e: Exercise) => e.name))
          for (const e of exercises) if (!keep.has(e.name)) await db.deleteExercise(e.name)
        })
      }
    } catch {
      alert('That file is not a Lift log backup.')
    }
    input.value = ''
  }

  return (
    <div>
      <h2>Backup</h2>
      <button onClick={exportData}>Export backup</button>
      <p>
        <label>
          Import backup
          <input type="file" accept=".json" disabled={busy} onChange={importData} />
        </label>
      </p>
    </div>
  )
}
