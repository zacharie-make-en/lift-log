import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import type { Units } from './format'

const THEMES = ['System', 'Light', 'Dark']

export default function Settings({ units, onUnitsChange }: { units: Units; onUnitsChange: (units: Units) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  // '' means follow the computer. index.html applies the saved theme when the page opens.
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') ?? '')

  function changeTheme(next: string) {
    setTheme(next)
    if (next) {
      document.documentElement.dataset.theme = next
      localStorage.setItem('theme', next)
    } else {
      delete document.documentElement.dataset.theme
      localStorage.removeItem('theme')
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ''))
  }, [])

  async function changePassword(event: { preventDefault(): void }) {
    event.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    setMessage(error ? error.message : 'Password changed.')
    if (!error) setPassword('')
  }

  return (
    <>
      <section className="card">
        <h2>Account</h2>
        <p>Signed in as {email}</p>
        <form onSubmit={changePassword}>
          <label>
            New password
            <input type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button>Change password</button>
        </form>
        {message && <p>{message}</p>}
      </section>

      <section className="card">
        <h2>Appearance</h2>
        <div className="choice">
          {THEMES.map((name) => {
            const value = name === 'System' ? '' : name.toLowerCase()
            return (
              <button key={name} className={theme === value ? 'primary' : ''} aria-pressed={theme === value}
                onClick={() => changeTheme(value)}>{name}</button>
            )
          })}
        </div>
      </section>

      <section className="card">
        <h2>Units</h2>
        <div className="row">
          <div className="choice" role="group" aria-label="Weight">
            {(['kg', 'lb'] as const).map((u) => (
              <button key={u} className={units.weight === u ? 'primary' : ''} aria-pressed={units.weight === u}
                onClick={() => onUnitsChange({ ...units, weight: u })}>{u}</button>
            ))}
          </div>
          <div className="choice" role="group" aria-label="Distance">
            {(['km', 'mi'] as const).map((u) => (
              <button key={u} className={units.distance === u ? 'primary' : ''} aria-pressed={units.distance === u}
                onClick={() => onUnitsChange({ ...units, distance: u })}>{u}</button>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
