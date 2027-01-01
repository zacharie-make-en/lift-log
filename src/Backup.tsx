import type { ChangeEvent } from 'react'

const KEYS = ['sets', 'exercises']

export default function Backup() {
  function exportData() {
    const data = Object.fromEntries(KEYS.map((k) => [k, JSON.parse(localStorage.getItem(k) ?? '[]')]))
    const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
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
      if (!KEYS.every((k) => Array.isArray(data[k]))) throw new Error('Wrong format')
      if (window.confirm('Replace everything in the app with this backup?')) {
        KEYS.forEach((k) => localStorage.setItem(k, JSON.stringify(data[k])))
        window.location.reload()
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
          <input type="file" accept=".json" onChange={importData} />
        </label>
      </p>
    </div>
  )
}