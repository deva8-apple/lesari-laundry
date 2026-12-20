import { useState, useEffect } from 'react'
import type { FormEvent } from 'react'
import { supabase } from './lib/supabase'
import Dashboard from './components/Dashboard'
import LanguageSwitcher from './components/LanguageSwitcher'
import { useTranslation } from 'react-i18next'
import i18n, { useStaffLanguage } from './i18n'
import './App.css'

type Staff = {
  full_name: string
  username: string
  role: 'OWNER' | 'ADMIN'
  is_active: boolean
}

// Login-specific translations share the existing i18n instance.
const english = {
  loading: 'Loading Lesari Laundry...',
  tagline: 'Fresh laundry. Seamless service.',
  welcome: 'Welcome back',
  signInHint: 'Sign in to your Lesari Laundry account.',
  email: 'Email address',
  emailPlaceholder: 'Enter your email',
  password: 'Password',
  passwordPlaceholder: 'Enter your password',
  signingIn: 'Signing in...',
  signIn: 'Sign in',
  customerAccess: 'Customer access',
  google: 'Continue with Google',
  googleSoon: 'Customer Google login is coming soon.',
  inactive: 'Account is inactive or has no staff access.',
  sessionError: 'Unable to restore session.',
  credentials: 'Incorrect email or password.',
  unconfirmed: 'Please confirm your email before signing in.',
  rateLimited: 'Too many attempts. Please wait and try again.',
  loginError: 'Unable to sign in. Please try again.',
  connection: 'Connection failed. Please try again.',
  logoutError: 'Unable to sign out. Please try again.',
}

const indonesian: Record<keyof typeof english, string> = {
  loading: 'Memuat Lesari Laundry...',
  tagline: 'Laundry bersih. Pelayanan mudah.',
  welcome: 'Selamat datang kembali',
  signInHint: 'Masuk ke akun Lesari Laundry Anda.',
  email: 'Alamat email',
  emailPlaceholder: 'Masukkan email Anda',
  password: 'Kata sandi',
  passwordPlaceholder: 'Masukkan kata sandi',
  signingIn: 'Sedang masuk...',
  signIn: 'Masuk',
  customerAccess: 'Akses pelanggan',
  google: 'Lanjutkan dengan Google',
  googleSoon: 'Login pelanggan dengan Google akan segera tersedia.',
  inactive: 'Akun tidak aktif atau tidak memiliki akses staf.',
  sessionError: 'Sesi tidak dapat dipulihkan.',
  credentials: 'Email atau kata sandi salah.',
  unconfirmed: 'Konfirmasi email Anda terlebih dahulu sebelum masuk.',
  rateLimited: 'Terlalu banyak percobaan. Tunggu sebentar dan coba lagi.',
  loginError: 'Tidak dapat masuk. Silakan coba lagi.',
  connection: 'Koneksi gagal. Silakan coba lagi.',
  logoutError: 'Tidak dapat keluar. Silakan coba lagi.',
}

i18n.addResourceBundle('en', 'login', english, true, true)
i18n.addResourceBundle('id', 'login', indonesian, true, true)

type LoginMessage = keyof typeof english

function loginErrorKey(error: { message: string; code?: string }): LoginMessage {
  const message = error.message.toLowerCase()
  if (error.code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return 'credentials'
  }
  if (error.code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return 'unconfirmed'
  }
  if (error.code === 'over_request_rate_limit' || message.includes('too many requests')) {
    return 'rateLimited'
  }
  return 'loginError'
}

function App() {
  const { t } = useTranslation('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [initializing, setInitializing] = useState(true)
  const [error, setError] = useState<LoginMessage | ''>('')
  const [staff, setStaff] = useState<Staff | null>(null)

  // One unconditional hook, before all conditional returns.
  useStaffLanguage(staff?.role)

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from('staff_users')
      .select('full_name, username, role, is_active')
      .eq('id', userId)
      .single()

    if (error || !data || !data.is_active) {
      await supabase.auth.signOut()
      setStaff(null)
      setError('inactive')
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
        setError('sessionError')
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
        setError(loginErrorKey(error))
        return
      }

      if (data.user) {
        await loadProfile(data.user.id)
        setPassword('')
      }
    } catch {
      setError('connection')
    } finally {
      setLoading(false)
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      setError('logoutError')
      return
    }

    setStaff(null)
    setPassword('')
    setError('')
  }

  if (initializing) {
    return (
      <main className="login-page">
        <p>{t('loading')}</p>
      </main>
    )
  }

  if (staff) {
    return (
      <>
        {error && (
          <div className="error-message" role="alert">{t(error)}</div>
        )}

        <Dashboard
          staff={staff}
          onLogout={handleLogout}
        />
      </>
    )
  }

  return (
    <main className="login-page">
      <div className="login-container">
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <LanguageSwitcher disabled={loading} />
        </div>

        <header className="brand">
          <img
            src="/lesari-logo.png"
            alt="Lesari Laundry"
            className="brand-logo"
          />

          <h1>Lesari Laundry</h1>
          <p>{t('tagline')}</p>
        </header>

        <section className="login-card">
          <h2>{t('welcome')}</h2>
          <p>{t('signInHint')}</p>

          <form onSubmit={handleLogin}>
            <label htmlFor="email">{t('email')}</label>

            <input
              id="email"
              type="email"
              autoComplete="username"
              placeholder={t('emailPlaceholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label htmlFor="password">{t('password')}</label>

            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder={t('passwordPlaceholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {error && (
              <div className="error-message" role="alert">
                {t(error)}
              </div>
            )}

            <button
              type="submit"
              className="primary-button"
              disabled={loading}
            >
              {t(loading ? 'signingIn' : 'signIn')}
            </button>
          </form>

          <div className="separator">
            {t('customerAccess')}
          </div>

          <button
            type="button"
            className="google-button"
            disabled={loading}
            onClick={() => alert(t('googleSoon'))}
          >
            {t('google')}
          </button>
        </section>

        <footer>Lesari Laundry · Pemogan, Bali</footer>
      </div>
    </main>
  )
}

export default App
