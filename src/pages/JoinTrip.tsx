import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import PageHeader from '../components/PageHeader'
import TileStrip from '../components/TileStrip'
import { field, primaryButton, secondaryButton } from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { fetchInvite, joinTrip, type InvitePreview } from '../data/trips'
import { useAction } from '../hooks/useAction'
import { usePageTitle } from '../hooks/usePageTitle'
import { useTrips } from '../hooks/useTrips'
import { friendlyError } from '../lib/errors'

const SOMEONE_ELSE = 'new'

/** Where an invite link leads: pick who you are, then join the trip. */
export default function JoinTrip() {
  usePageTitle('Join a trip')
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { displayName } = useAuth()
  const { reload } = useTrips()
  const { busy, error, run } = useAction()
  // undefined while loading, null when the link no longer works.
  const [invite, setInvite] = useState<InvitePreview | null>()
  const [loadError, setLoadError] = useState<string | null>(null)
  const [who, setWho] = useState<string | null>(null)
  const [name, setName] = useState(displayName)

  useEffect(() => {
    let active = true
    fetchInvite(code)
      .then((i) => active && setInvite(i))
      .catch((e) => active && setLoadError(friendlyError(e)))
    return () => {
      active = false
    }
  }, [code])

  if (invite?.already_joined)
    return <Navigate to={`/trips/${invite.trip_id}`} replace />
  if (!invite) {
    return (
      <>
        <TileStrip />
        <div className="flex flex-col items-center gap-4 px-4 py-14 text-center">
          {loadError ? (
            <ErrorNote message={loadError} />
          ) : invite === undefined ? (
            <p role="status">Loading…</p>
          ) : (
            <>
              <h1 className="text-3xl">This invite link doesn’t work</h1>
              <p>It may have been turned off. Ask the organizer for a new one.</p>
              <Link to="/trips" className={secondaryButton}>
                Go to trips
              </Link>
            </>
          )}
        </div>
      </>
    )
  }

  // Preselect the name that matches this account, if there is one.
  const guess = invite.names.find(
    (n) => n.name.toLowerCase() === displayName.toLowerCase()
  )
  const selected = who ?? guess?.id ?? (invite.names.length === 0 ? SOMEONE_ELSE : null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    let tripId = ''
    const ok = await run(async () => {
      tripId = await joinTrip(
        code,
        selected === SOMEONE_ELSE ? { name: name.trim() } : { memberId: selected }
      )
      await reload()
    })
    if (ok) navigate(`/trips/${tripId}`, { replace: true })
  }

  return (
    <>
      <PageHeader title={`Join “${invite.title}”`} />
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6"
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-slate-700">Which one are you?</legend>
          {[...invite.names, { id: SOMEONE_ELSE, name: 'I’m not on the list' }].map(
            (option) => (
              <label
                key={option.id}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 border-ink bg-white px-4 font-semibold has-checked:bg-sun"
              >
                <input
                  type="radio"
                  name="who"
                  required
                  checked={selected === option.id}
                  onChange={() => setWho(option.id)}
                  className="h-5 w-5 accent-ink"
                />
                {option.name}
              </label>
            )
          )}
        </fieldset>
        {selected === SOMEONE_ELSE && (
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Your name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={field}
            />
          </label>
        )}
        <ErrorNote message={error} />
        <button type="submit" disabled={busy || !selected} className={primaryButton}>
          {busy ? 'Joining…' : 'Join trip'}
        </button>
      </form>
    </>
  )
}
