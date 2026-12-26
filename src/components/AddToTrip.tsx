import { useState } from 'react'
import { Link } from 'react-router-dom'
import ErrorNote from './ErrorNote'
import Icon from './Icon'
import Modal from './Modal'
import { secondaryButton } from './tripStyles'
import { useAuth } from '../context/AuthContext'
import { addItem } from '../data/trips'
import { useAction } from '../hooks/useAction'
import { useTrips } from '../hooks/useTrips'
import { isMember, tripDates } from '../lib/trips'
import type { NewTripItem } from '../lib/types'

/** Adds something to the ideas list of a trip the viewer is planning. */
export default function AddToTrip({ item }: { item: NewTripItem }) {
  const { session, viewer, displayName } = useAuth()
  const { trips, reload } = useTrips()
  const { busy, error, run } = useAction()
  const [open, setOpen] = useState(false)
  const [addedTo, setAddedTo] = useState<{ id: string; title: string } | null>(null)

  if (!session) return null
  const plans = trips.filter((t) => t.status === 'planning' && isMember(t, viewer))

  return (
    <>
      <button
        type="button"
        aria-label={`Add to a trip: ${item.name}`}
        onClick={() => setOpen(true)}
        className={secondaryButton}
      >
        <Icon name="plus" size={20} />
        Add to a trip
      </button>
      {addedTo && (
        <p role="status" className="self-center whitespace-normal! font-semibold">
          Added to{' '}
          <Link to={`/trips/${addedTo.id}`} className="text-sky-700 underline">
            {addedTo.title}
          </Link>
        </p>
      )}
      {open && (
        <Modal
          label="Add to a trip"
          onClose={() => setOpen(false)}
          className="items-center bg-ink/60"
        >
          <div className="flex max-h-full w-full max-w-sm flex-col gap-3 overflow-y-auto rounded-xl bg-white p-5">
            <h2 className="font-display text-2xl leading-tight">Add to which trip?</h2>
            <ErrorNote message={error} />
            {plans.map((trip) => {
              const already =
                item.location_id != null &&
                trip.items.some((i) => i.location_id === item.location_id)
              return (
                <button
                  key={trip.id}
                  type="button"
                  disabled={busy || already}
                  onClick={async () => {
                    const ok = await run(async () => {
                      await addItem(trip.id, item, displayName)
                      await reload()
                    })
                    if (ok) {
                      setAddedTo(trip)
                      setOpen(false)
                    }
                  }}
                  className="rounded-lg border-2 border-ink px-4 py-3 text-left hover:bg-slate-50 disabled:opacity-60"
                >
                  <span className="block font-semibold text-slate-900">
                    {trip.title}
                  </span>
                  <span className="block text-sm text-slate-600">
                    {already ? 'Already on this trip' : tripDates(trip)}
                  </span>
                </button>
              )
            })}
            {plans.length === 0 && (
              <p className="text-slate-600">You’re not planning any trips yet.</p>
            )}
            <div className="flex gap-2">
              <Link to="/trips/new" className={secondaryButton}>
                Start a new trip
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={secondaryButton}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
