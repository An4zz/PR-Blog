import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import TileStrip from '../components/TileStrip'
import { field, primaryButton } from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { useAction } from '../hooks/useAction'
import { usePageTitle } from '../hooks/usePageTitle'

/** Where the link in a password reset email lands. */
export default function ResetPassword() {
  usePageTitle('Choose a new password')
  const { user, loading, resetLinkFailed, updatePassword } = useAuth()
  const { busy, error, run } = useAction()
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (await run(() => updatePassword(password))) setDone(true)
  }

  let content
  if (loading) {
    content = <p role="status">Checking your link…</p>
  } else if (done) {
    content = (
      <>
        <h1 className="text-4xl">Password changed</h1>
        <p role="status" className="text-soft">
          You’re logged in. Use your new password next time.
        </p>
        <Link to="/" replace className={primaryButton}>
          Go to Places
        </Link>
      </>
    )
  } else if (resetLinkFailed || !user) {
    content = (
      <>
        <h1 className="text-4xl">This link didn’t work</h1>
        <p className="text-soft">
          Each link works once and expires after a while. Ask for a new one and open
          the newest email.
        </p>
        <Link to="/login" replace state={{ mode: 'forgot' }} className={primaryButton}>
          Send a new link
        </Link>
      </>
    )
  } else {
    content = (
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <h1 className="text-4xl">Choose a new password</h1>
        <p className="text-soft">
          For <strong className="break-all text-ink">{user.email}</strong>
        </p>
        {/* Tells password managers which login to update. */}
        <input
          type="email"
          autoComplete="username"
          value={user.email ?? ''}
          readOnly
          hidden
        />
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">New password</span>
          <input
            type={shown ? 'text' : 'password'}
            autoComplete="new-password"
            autoCapitalize="none"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
            minLength={6}
            required
          />
          <span className="text-sm text-soft">At least 6 characters.</span>
        </label>
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input
            type="checkbox"
            checked={shown}
            onChange={(e) => setShown(e.target.checked)}
            className="h-5 w-5 accent-ink"
          />
          Show password
        </label>
        <ErrorNote message={error} />
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    )
  }

  return (
    <>
      <TileStrip />
      <div className="px-4 py-8 md:py-14">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4">{content}</div>
      </div>
    </>
  )
}
