import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useNotebook } from './notebookStore'
import { Masthead } from './shared'
import { supabase } from './supabase'

type AuthMode =
  | 'login'
  | 'signup'
  | 'verify-signup'
  | 'forgot'
  | 'verify-recovery'
  | 'reset-password'

const MAX_OTP_ATTEMPTS = 5
const RESEND_COOLDOWN_SEC = 60

export default function AuthPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useNotebook()

  const initialParam = params.get('mode')
  const [mode, setMode] = useState<AuthMode>(
    initialParam === 'signup' ? 'signup' : initialParam === 'forgot' ? 'forgot' : 'login'
  )

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [attempts, setAttempts] = useState(0)

  useEffect(() => {
    if (user && mode !== 'verify-recovery' && mode !== 'reset-password') {
      navigate('/notebook', { replace: true })
    }
  }, [user, mode, navigate])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  function switchMode(next: AuthMode) {
    setMode(next)
    setError('')
    setNotice('')
    setOtp('')
    setAttempts(0)
    if (next === 'login' || next === 'signup' || next === 'forgot') {
      setParams({ mode: next }, { replace: true })
    }
  }

  async function handleGoogleSignIn() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { error: authErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (authErr) setError(authErr.message)
    } catch {
      setError('Could not start Google sign-in. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleLogin(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const cleanEmail = email.trim()
    if (!cleanEmail || !password) {
      setError('Enter both your email and password.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      })
      if (signInErr) {
        if (signInErr.message.toLowerCase().includes('email not confirmed')) {
          setNotice('Your email is not verified yet. Enter the 6-digit code sent to your inbox.')
          setMode('verify-signup')
        } else {
          setError(signInErr.message)
        }
        return
      }
      navigate('/notebook', { replace: true })
    } finally {
      setBusy(false)
    }
  }

  async function handleSignup(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const cleanName = fullName.trim()
    const cleanEmail = email.trim()
    if (!cleanName) {
      setError('Enter your name so we can personalize your notebook cover.')
      return
    }
    if (!cleanEmail || password.length < 8) {
      setError('Enter a valid email and a password of at least 8 characters.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: cleanName },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (signUpErr) {
        setError(signUpErr.message)
        return
      }
      if (data.session) {
        navigate('/notebook', { replace: true })
        return
      }
      setCooldown(RESEND_COOLDOWN_SEC)
      setAttempts(0)
      setNotice(`We sent a 6-digit verification code to ${cleanEmail}.`)
      setMode('verify-signup')
    } finally {
      setBusy(false)
    }
  }

  async function handleVerifySignupOtp(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (attempts >= MAX_OTP_ATTEMPTS) {
      setError('Too many verification attempts. Request a new code to continue.')
      return
    }
    const cleanOtp = otp.trim()
    if (!/^\d{6,10}$/.test(cleanOtp)) {
      setError('Enter the verification code from your email (6 to 10 digits).')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: cleanOtp,
        type: 'signup',
      })
      if (verifyErr) {
        setAttempts((a) => a + 1)
        setError(verifyErr.message)
        return
      }
      navigate('/notebook', { replace: true })
    } finally {
      setBusy(false)
    }
  }

  async function handleResendSignup() {
    if (busy || cooldown > 0) return
    setBusy(true)
    setError('')
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      })
      if (resendErr) {
        setError(resendErr.message)
        return
      }
      setCooldown(RESEND_COOLDOWN_SEC)
      setAttempts(0)
      setNotice('A fresh verification code has been sent to your email.')
    } finally {
      setBusy(false)
    }
  }

  async function handleForgotRequest(event: FormEvent) {
    event.preventDefault()
    if (busy || cooldown > 0) return
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Enter the email address for your IDEON account.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail)
      if (resetErr) {
        setError(resetErr.message)
        return
      }
      setCooldown(RESEND_COOLDOWN_SEC)
      setAttempts(0)
      setNotice(
        `If an email/password account exists for ${cleanEmail}, a 6-digit recovery code was sent.`
      )
      setMode('verify-recovery')
    } finally {
      setBusy(false)
    }
  }

  async function handleVerifyRecoveryOtp(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (attempts >= MAX_OTP_ATTEMPTS) {
      setError('Too many OTP attempts. Request a fresh recovery code.')
      return
    }
    const cleanOtp = otp.trim()
    if (!/^\d{6,10}$/.test(cleanOtp)) {
      setError('Enter the recovery code from your email (6 to 10 digits).')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: cleanOtp,
        type: 'recovery',
      })
      if (verifyErr) {
        setAttempts((a) => a + 1)
        setError(verifyErr.message)
        return
      }
      setNotice('Code verified. Choose your new password below.')
      setMode('reset-password')
    } finally {
      setBusy(false)
    }
  }

  async function handleSetNewPassword(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match. Re-enter the same new password.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data, error: updErr } = await supabase.auth.updateUser({ password: newPassword })
      if (updErr || !data.user) {
        setError(updErr?.message ?? 'Could not update password. Request a fresh recovery code.')
        return
      }
      await supabase.auth.signOut({ scope: 'global' })
      setPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setOtp('')
      setShowPassword(false)
      setMode('login')
      setNotice('Password updated and previous sessions signed out. Please log in with your new password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="sheet" tabIndex={-1}>
      <div className="leaf">
        <Masthead />
        <Link className="nav-link" to="/">
          ← Back to cover
        </Link>

        <header className="page-heading">
          <p className="overline">Private notebook access</p>
          <h1>
            <mark>
              {mode === 'signup'
                ? 'Create your notebook'
                : mode === 'verify-signup'
                  ? 'Verify your email'
                  : mode === 'forgot' || mode === 'verify-recovery' || mode === 'reset-password'
                    ? 'Recover your notebook'
                    : 'Open your notebook'}
            </mark>
          </h1>
          <p className="small">
            Your projects, page numbers, palettes, and checklists are private to your account.
          </p>
        </header>

        <div className="auth-google-box">
          <button
            type="button"
            className="google-btn"
            disabled={busy}
            onClick={handleGoogleSignIn}
          >
            Continue with Google
          </button>
          <p className="small">
            If you created your notebook with Google, always use Continue with Google instead of a
            password.
          </p>
        </div>

        <div className="auth-note-card">
          <p className="small">
            <strong>Note on phone OTP:</strong> SMS sign-in is paused while an SMS provider is
            being finalized. Use Google or Email &amp; Password to access your notebook.
          </p>
        </div>
      </div>

      <div className="leaf">
        <Masthead />

        {notice && (
          <p role="status" className="auth-notice">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="problem">
            {error}
          </p>
        )}

        {mode === 'login' && (
          <form className="auth-form" onSubmit={handleLogin}>
            <h2>Log in with email</h2>
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Password
              <div className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="toggle-pw-btn"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>
            <div className="form-actions">
              <button type="submit" className="primary" disabled={busy}>
                {busy ? 'Signing in…' : 'Log in'}
              </button>
              <button type="button" className="link-btn" onClick={() => switchMode('forgot')}>
                Forgot password?
              </button>
            </div>
            <p className="small">
              New to IDEON?{' '}
              <button type="button" className="link-btn" onClick={() => switchMode('signup')}>
                Create your notebook
              </button>
            </p>
          </form>
        )}

        {mode === 'signup' && (
          <form className="auth-form" onSubmit={handleSignup}>
            <h2>Create an email account</h2>
            <label>
              Your name
              <input
                type="text"
                autoComplete="name"
                placeholder="Charan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Password (8+ characters)
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <div className="form-actions">
              <button type="submit" className="primary" disabled={busy}>
                {busy ? 'Creating notebook…' : 'Create your notebook'}
              </button>
            </div>
            <p className="small">
              Already have a notebook?{' '}
              <button type="button" className="link-btn" onClick={() => switchMode('login')}>
                Log in
              </button>
            </p>
          </form>
        )}

        {mode === 'verify-signup' && (
          <form className="auth-form" onSubmit={handleVerifySignupOtp}>
            <h2>Enter verification code</h2>
            <p className="small">
              Sent to <strong>{email}</strong>
            </p>
            <label>
              Verification code
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6,10}"
                minLength={6}
                maxLength={10}
                placeholder="Enter code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                required
              />
            </label>
            <div className="form-actions">
              <button
                type="submit"
                className="primary"
                disabled={busy || attempts >= MAX_OTP_ATTEMPTS}
              >
                {busy ? 'Verifying…' : 'Verify & open notebook'}
              </button>
              <button
                type="button"
                disabled={busy || cooldown > 0}
                onClick={handleResendSignup}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
            <p className="small">
              <button type="button" className="link-btn" onClick={() => switchMode('login')}>
                Back to login
              </button>
            </p>
          </form>
        )}

        {mode === 'forgot' && (
          <form className="auth-form" onSubmit={handleForgotRequest}>
            <h2>Reset your password</h2>
            <p className="small">
              Enter your verified email address. We will send a 6-digit recovery code to enter
              inside IDEON.
            </p>
            <label>
              Verified email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <div className="form-actions">
              <button type="submit" className="primary" disabled={busy || cooldown > 0}>
                {busy
                  ? 'Sending code…'
                  : cooldown > 0
                    ? `Wait ${cooldown}s`
                    : 'Send recovery code'}
              </button>
              <button type="button" className="link-btn" onClick={() => switchMode('login')}>
                Back to login
              </button>
            </div>
          </form>
        )}

        {mode === 'verify-recovery' && (
          <form className="auth-form" onSubmit={handleVerifyRecoveryOtp}>
            <h2>Enter recovery code</h2>
            <p className="small">
              Enter the code sent to <strong>{email}</strong>.
            </p>
            <label>
              Recovery code
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6,10}"
                minLength={6}
                maxLength={10}
                placeholder="Enter code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                required
              />
            </label>
            <div className="form-actions">
              <button
                type="submit"
                className="primary"
                disabled={busy || attempts >= MAX_OTP_ATTEMPTS}
              >
                {busy ? 'Checking…' : 'Verify code'}
              </button>
              <button
                type="button"
                disabled={busy || cooldown > 0}
                onClick={handleForgotRequest}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {mode === 'reset-password' && (
          <form className="auth-form" onSubmit={handleSetNewPassword}>
            <h2>Set a new password</h2>
            <p className="small">
              Updating password for <strong>{email}</strong>
            </p>
            <label>
              New password (8+ characters)
              <div className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="toggle-pw-btn"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>
            <label>
              Confirm new password
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
              />
            </label>
            <div className="form-actions">
              <button type="submit" className="primary" disabled={busy}>
                {busy ? 'Updating…' : 'Update password & return to login'}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  )
}

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const { authReady, user } = useNotebook()

  useEffect(() => {
    if (authReady && user) {
      navigate('/notebook', { replace: true })
    }
  }, [authReady, user, navigate])

  return (
    <main className="sheet" tabIndex={-1}>
      <div className="leaf">
        <Masthead />
        <p role="status">Completing sign-in and opening your personal notebook…</p>
      </div>
      <div className="leaf">
        <Masthead />
      </div>
    </main>
  )
}
