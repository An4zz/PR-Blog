import { useEffect, useState, type FormEvent } from 'react'
import Avatar from './Avatar'
import ErrorNote from './ErrorNote'
import Modal from './Modal'
import { field, primaryButton, secondaryButton } from './tripStyles'
import { useAuth } from '../context/AuthContext'
import {
  addMember,
  createInvite,
  deleteInvite,
  fetchInviteCode,
  removeMember,
} from '../data/trips'
import { useAction } from '../hooks/useAction'
import { useTrips } from '../hooks/useTrips'
import type { TripMember, TripWithDetails } from '../lib/types'
import { MAX } from '../lib/limits'

/** For the organizer: who's on the trip, and the link that lets people join. */
export default function TripPeopleDialog({
  trip,
  onClose,
}: {
  trip: TripWithDetails
  onClose: () => void
}) {
  const { viewer } = useAuth()
  const { reload } = useTrips()
  const { busy, error, run } = useAction()
  // undefined while loading, null when the link is off.
  const [code, setCode] = useState<string | null>()
  const [copied, setCopied] = useState(false)
  const [name, setName] = useState('')

  useEffect(() => {
    let active = true
    fetchInviteCode(trip.id)
      .then((c) => active && setCode(c))
      .catch(() => active && setCode(null))
    return () => {
      active = false
    }
  }, [trip.id])

  const link =
    code && `${window.location.origin}${window.location.pathname}#/trips/join/${code}`

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    void run(async () => {
      await addMember(trip.id, name.trim())
      setName('')
      await reload()
    })
  }

  function handleRemove(member: TripMember) {
    const joined = member.user_id !== null
    if (
      !confirm(
        `Take ${member.name} off this trip?` +
          (joined ? ' The invite link will be turned off so they can’t rejoin.' : '')
      )
    )
      return
    void run(async () => {
      // Turn the link off first: if the second step fails, nobody can rejoin.
      if (joined && code) {
        await deleteInvite(trip.id)
        setCode(null)
      }
      await removeMember(member)
      await reload()
    })
  }

  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      // Clipboard blocked: the link is in a field they can copy from.
    }
  }

  return (
    <Modal
      label="People on this trip"
      onClose={onClose}
      className="items-start overflow-y-auto bg-scrim"
    >
      <div className="flex w-full max-w-lg flex-col gap-5 rounded-2xl bg-white p-4 md:mt-12">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl leading-tight">People on this trip</h2>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Close
          </button>
        </div>
        <ErrorNote message={error} />

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-900">Invite link</h3>
          <p className="text-sm text-slate-600">
            Anyone with this link can log in, join the trip and edit the plan, so send
            it only to people who are going.
          </p>
          {link ? (
            <>
              <input
                readOnly
                aria-label="Invite link"
                value={link}
                onFocus={(e) => e.target.select()}
                className={field}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={copy} className={primaryButton}>
                  {copied ? 'Copied' : 'Copy link'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await deleteInvite(trip.id)
                      setCode(null)
                      setCopied(false)
                    })
                  }
                  className={secondaryButton}
                >
                  Turn off link
                </button>
              </div>
              <span role="status" className="sr-only">
                {copied && 'Link copied'}
              </span>
            </>
          ) : (
            <button
              type="button"
              disabled={busy || code === undefined}
              onClick={() => run(async () => setCode(await createInvite(trip.id)))}
              className={`self-start ${primaryButton}`}
            >
              Create invite link
            </button>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-900">Who’s going</h3>
          <ul className="divide-y-2 divide-mist">
            {trip.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                <Avatar userId={m.user_id} name={m.name} className="h-10 w-10" />
                <span className="flex-1">
                  <span className="block font-medium text-slate-900">{m.name}</span>
                  <span className="block text-sm text-slate-600">
                    {m.user_id === trip.owner_id
                      ? 'Organizer'
                      : m.user_id
                        ? 'Joined'
                        : 'Hasn’t joined'}
                  </span>
                </span>
                {m.user_id !== viewer.userId && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRemove(m)}
                    aria-label={`Remove ${m.name}`}
                    className={secondaryButton}
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              required
              aria-label="Add a name"
              placeholder="Add a name"
              value={name}
              maxLength={MAX.person}
              onChange={(e) => setName(e.target.value)}
              className={field}
            />
            <button type="submit" disabled={busy} className={secondaryButton}>
              Add
            </button>
          </form>
          <p className="text-sm text-slate-600">
            People without an account, such as kids, can just be on the list.
          </p>
        </section>
      </div>
    </Modal>
  )
}
