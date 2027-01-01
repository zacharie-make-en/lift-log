import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabaseClient'
import App from './App'

// Shows the login form until someone is signed in, then shows the app
export default function AuthGate() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      // After signing out, drop the #page part of the address
      if (event === 'SIGNED_OUT') window.history.replaceState(null, '', window.location.pathname)
      setSession(newSession)
      setLoading(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  async function logIn(event: { preventDefault(): void }) {
    event.preventDefault()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setMessage(error ? error.message : '')
  }

  async function signUp() {
    if (!email || password.length < 6) {
      setMessage('Enter an email and a password of at least 6 characters.')
      return
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    })
    setMessage(error ? error.message : 'Check your email to confirm your account.')
  }

  if (loading) return <main><p>Loading...</p></main>

  if (session) return <App />

  return (
    <main>
      <section className="card login">
      <h1>Lift log</h1>
      <form onSubmit={logIn}>
        <label>
          Email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="primary">Log in</button>
        <button type="button" onClick={signUp}>Sign up</button>
      </form>
      {message && <p>{message}</p>}
      </section>
    </main>
  )
}
