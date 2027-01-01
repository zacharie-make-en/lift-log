import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

type Unit = 'kg' | 'lb'
type Theme = 'light' | 'dark'

export default function Settings({ unit, onUnitChange }: { unit: Unit; onUnitChange: (unit: Unit) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  // index.html sets the theme when the page opens
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'))

  function changeTheme(next: Theme) {
    setTheme(next)
    document.documentElement.dataset.theme = next
    localStorage.setItem('theme', next)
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
      <h2>Account</h2>
      <p>
        Signed in as {email}{' '}
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </p>
      <form onSubmit={changePassword}>
        <label>
          New password
          <input type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button>Change password</button>
      </form>
      <p>{message}</p>

      <h2>Appearance</h2>
      <button className={theme === 'light' ? 'primary' : ''} aria-pressed={theme === 'light'} onClick={() => changeTheme('light')}>Light</button>{' '}
      <button className={theme === 'dark' ? 'primary' : ''} aria-pressed={theme === 'dark'} onClick={() => changeTheme('dark')}>Dark</button>

      <h2>Units</h2>
      <button className={unit === 'kg' ? 'primary' : ''} onClick={() => onUnitChange('kg')}>kg</button>{' '}
      <button className={unit === 'lb' ? 'primary' : ''} onClick={() => onUnitChange('lb')}>lb</button>
    </>
  )
}
