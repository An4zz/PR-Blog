import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import TileStrip from '../components/TileStrip'
import { field, primaryButton, textButton } from '../components/tripStyles'
import { usePageTitle } from '../hooks/usePageTitle'
import { useAuth } from '../context/AuthContext'
import { friendlyError } from '../lib/errors'
import { MAX } from '../lib/limits'

type Mode = 'signin' | 'signup' | 'forgot'

const TITLES: Record<Mode, string> = {
  signin: 'Log in',
  signup: 'Create an account',
  forgot: 'Reset your password',
}

const INTROS: Record<Mode, string> = {
  signin: 'Log in to add and edit places. Everyone else can browse without an account.',
  signup: 'Sign up to add and review places. Anyone can browse without an account.',
  forgot: 'Enter the email you signed up with and we’ll send you a link to choose a new password.',
}

const SUBMIT: Record<Mode, string> = {
  signin: 'Sign in',
  signup: 'Create account',
  forgot: 'Email me a link',
}

export default function Login() {
  const { signIn, signUp, sendPasswordReset, configured } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { from?: string; mode?: Mode } | null
  const from = state?.from ?? '/'

  const [mode, setMode] = useState<Mode>(state?.mode ?? 'signin')
  usePageTitle(TITLES[mode])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      if (mode === 'signup') {
        const loggedIn = await signUp(email, password, name.trim())
        if (loggedIn) {
          navigate(from, { replace: true })
        } else {
          // Email confirmation is enabled in Supabase.
          setNotice(
            'Account created! Check your email for a confirmation link, then come back and sign in.'
          )
          setMode('signin')
        }
      } else if (mode === 'forgot') {
        await sendPasswordReset(email.trim())
        // Supabase doesn't say whether the account exists, so neither do we.
        setNotice(
          `If ${email.trim()} has an account, a link is on its way. It can take a few minutes, and may land in spam.`
        )
      } else {
        await signIn(email, password)
        navigate(from, { replace: true })
      }
    } catch (err) {
      setError(
        mode === 'forgot'
          ? friendlyError(err)
          : err instanceof Error
            ? err.message
            : 'Something went wrong.'
      )
    } finally {
      setBusy(false)
    }
  }

  function switchTo(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  const isSignup = mode === 'signup'

  return (
    <>
      <TileStrip />
      <div className="px-4 py-8 md:py-14">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex w-full max-w-md flex-col gap-4"
        >
          <h1 className="text-4xl">{TITLES[mode]}</h1>
          <p className="text-soft">{INTROS[mode]}</p>

          {!configured && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
              Supabase isn’t configured yet, so accounts are disabled. Add the
              VITE_SUPABASE_* environment variables to enable them.
            </p>
          )}

          {notice && (
            <p
              role="status"
              className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800"
            >
              {notice}
            </p>
          )}

          {isSignup && (
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">Your name</span>
              <input
                type="text"
                autoComplete="name"
                value={name}
                maxLength={MAX.account}
                onChange={(e) => setName(e.target.value)}
                className={field}
                placeholder="Shown as the author of your posts"
                required
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
              required
            />
          </label>

          {mode !== 'forgot' && (
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <input
                type="password"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={field}
                minLength={6}
                required
              />
              {isSignup && (
                <span className="text-sm text-soft">At least 6 characters.</span>
              )}
            </label>
          )}

          {mode === 'signin' && (
            <button
              type="button"
              onClick={() => switchTo('forgot')}
              className={`self-start ${textButton}`}
            >
              Forgot password?
            </button>
          )}

          {error && (
            <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {isSignup && (
            <p className="text-soft">
              Your name and anything you post will be public. See our{' '}
              <Link to="/privacy" className="text-sky-700 underline">
                privacy page
              </Link>
              .
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !configured}
            className={primaryButton}
          >
            {busy ? 'Please wait…' : SUBMIT[mode]}
          </button>

          <button
            type="button"
            onClick={() => switchTo(mode === 'signin' ? 'signup' : 'signin')}
            className="min-h-11 font-bold text-lagoon underline underline-offset-4"
          >
            {mode === 'signin'
              ? 'New here? Create an account'
              : isSignup
                ? 'Already have an account? Log in'
                : 'Back to log in'}
          </button>
        </form>
      </div>
    </>
  )
}
