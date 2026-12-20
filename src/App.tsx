
import { useState, useEffect } from 'react'
import type { FormEvent } from 'react'
import { supabase } from './lib/supabase'
import './App.css'

type Staff = {
  full_name: string
  username: string
  role: 'OWNER' | 'ADMIN'
  is_active: boolean
}

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [initializing, setInitializing] = useState(true)
  const [error, setError] = useState('')
  const [staff, setStaff] = useState<Staff | null>(null)

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from('staff_users')
      .select('full_name, username, role, is_active')
      .eq('id', userId)
      .single()

    if (error || !data || !data.is_active) {
      await supabase.auth.signOut()
      setStaff(null)
      setError('Account is inactive or has no staff access.')
      return
    }

    setStaff(data)
  }

  useEffect(() => {
    async function restoreSession() {
      try {
        const { data } = await supabase.auth.getUser()

        if (data.user) {
          await loadProfile(data.user.id)
        }
      } catch {
        setError('Unable to restore session.')
      } finally {
        setInitializing(false)
      }
    }

    restoreSession()
  }, [])

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

      if (error) {
        setError(error.message)
        return
      }

      if (data.user) {
        await loadProfile(data.user.id)
        setPassword('')
      }
    } catch {
      setError('Connection failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      setError(error.message)
      return
    }

    setStaff(null)
    setPassword('')
    setError('')
  }

  if (initializing) {
    return (
      <main className="login-page">
        <p>Loading Lesari Laundry...</p>
      </main>
    )
  }

  if (staff) {
    return (
      <main className="login-page">
        <div className="login-container">
          <header className="brand">
            <img
              src="/lesari-logo.png"
              alt="Lesari Laundry"
              className="brand-logo"
            />
          </header>

          <section className="login-card">
            <h2>{staff.role === 'OWNER'
              ? 'Owner Dashboard'
              : 'Admin Dashboard'}</h2>

            <p>Welcome back, {staff.full_name}.</p>

            <p>Account role: {staff.role}</p>

            <p>Authentication successful.</p>

            {error && (
              <div className="error-message">{error}</div>
            )}

            <button
              className="primary-button"
              onClick={handleLogout}
            >
              Sign out
            </button>
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className="login-page">
      <div className="login-container">

        <header className="brand">
          <img
            src="/lesari-logo.png"
            alt="Lesari Laundry"
            className="brand-logo"
          />

          <h1>Lesari Laundry</h1>
          <p>Fresh laundry. Seamless service.</p>
        </header>

        <section className="login-card">
          <h2>Welcome back</h2>
          <p>Sign in to your Lesari Laundry account.</p>

          <form onSubmit={handleLogin}>
            <label htmlFor="email">Email address</label>

            <input
              id="email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label htmlFor="password">Password</label>

            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {error && (
              <div className="error-message">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="primary-button"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="separator">
            Customer access
          </div>

          <button
            className="google-button"
            onClick={() =>
              alert('Google login coming soon.')
            }
          >
            Continue with Google
          </button>
        </section>

        <footer>Lesari Laundry · Pemogan, Bali</footer>
      </div>
    </main>
  )
}

export default App
