import { useState } from 'react'
import { supabase } from '../supabaseClient.js'
import { Spinner, TextField } from '../components/ui.jsx'
import { toUserMessage } from '../data/helpers.js'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [error, setError] = useState('')

  async function logIn(event) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setIsLoggingIn(true)
    setError('')
    const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    // Nothing else to do when it works: App.jsx sees the new session and opens the app
    if (loginError) {
      setError(
        loginError.code === 'invalid_credentials'
          ? 'Wrong email or password.'
          : `Login failed: ${toUserMessage(loginError)}`,
      )
    }
    setIsLoggingIn(false)
  }

  return (
    <main className="login full-height">
      <form onSubmit={logIn} className="stack" noValidate>
        <div>
          <h1>Royal Pad Print</h1>
          <p className="muted">Log in with your staff account</p>
        </div>
        <TextField
          label="Email" type="email" autoComplete="username" value={email} disabled={isLoggingIn}
          onChange={(event) => { setEmail(event.target.value); setError('') }}
        />
        <TextField
          label="Password" type="password" autoComplete="current-password" value={password} disabled={isLoggingIn}
          onChange={(event) => { setPassword(event.target.value); setError('') }}
        />
        <button type="submit" className="button primary" disabled={isLoggingIn}>
          {isLoggingIn ? <Spinner small /> : 'Log in'}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </main>
  )
}
