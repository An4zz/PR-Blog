import { useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import PageHeader from '../components/PageHeader'
import TileStrip from '../components/TileStrip'
import {
  dangerButton,
  field,
  primaryButton,
  secondaryButton,
} from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { createTrip, deleteTrip, updateTrip } from '../data/trips'
import { useAction } from '../hooks/useAction'
import { useLocations } from '../hooks/useLocations'
import { usePageTitle } from '../hooks/usePageTitle'
import { useTrips } from '../hooks/useTrips'
import {
  formatDates,
  isMember,
  isOrganizer,
  itemsToCopy,
  tripPhotos,
} from '../lib/trips'
import type { TripWithDetails } from '../lib/types'

const MAX_DAYS = 60

/** Handles creating a trip (/trips/new) and editing one (/trips/:id/edit). */
export default function TripFormPage() {
  const { id } = useParams()
  const { trips, loading } = useTrips()
  const { viewer } = useAuth()
  const existing = trips.find((t) => t.id === id)
  const copyId = useSearchParams()[0].get('copy')
  const source = trips.find((t) => t.id === copyId)

  if (id && !existing) {
    return (
      <>
        <TileStrip />
        <p role="status" className="px-4 py-14 text-center">
          {loading ? 'Loading…' : 'That trip could not be found.'}
        </p>
      </>
    )
  }
  if (existing && !isMember(existing, viewer)) {
    return (
      <>
        <TileStrip />
        <p className="px-4 py-14 text-center">
          Only the people on this trip can edit it.
        </p>
      </>
    )
  }
  if (copyId && !source) {
    return (
      <>
        <TileStrip />
        <p role="status" className="px-4 py-14 text-center">
          {loading ? 'Loading…' : 'The trip to copy could not be found.'}
        </p>
      </>
    )
  }
  return <TripForm key={id ?? copyId ?? 'new'} existing={existing} source={source} />
}

function TripForm({
  existing,
  source,
}: {
  existing?: TripWithDetails
  /** The trip a new one starts as a copy of. */
  source?: TripWithDetails
}) {
  const navigate = useNavigate()
  const { displayName, viewer } = useAuth()
  const { reload } = useTrips()
  const { locations } = useLocations()
  const { busy, error, run } = useAction()
  const isPast = useSearchParams()[0].has('past')
  const heading = existing
    ? 'Edit trip'
    : isPast
      ? 'Log a past trip'
      : 'Plan a new trip'
  usePageTitle(heading)

  const [title, setTitle] = useState(existing?.title ?? '')
  const [summary, setSummary] = useState(existing?.summary ?? '')
  const [startDate, setStartDate] = useState(existing?.start_date ?? '')
  const [dayCount, setDayCount] = useState(String(source?.days.length || 5))
  const [myName, setMyName] = useState(displayName)
  const [others, setOthers] = useState('')
  const [cover, setCover] = useState(existing?.cover_photo_url ?? null)

  const photos = existing ? tripPhotos(existing, locations) : []
  const days = existing
    ? existing.days.length
    : Math.min(MAX_DAYS, Math.max(1, Math.floor(Number(dayCount)) || 1))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const details = {
      title: title.trim(),
      summary: summary.trim() || null,
      start_date: startDate || null,
    }
    let id = existing?.id
    const ok = await run(async () => {
      if (id) {
        await updateTrip(id, { ...details, cover_photo_url: cover })
      } else {
        const names = others
          .split(/[,\n]/)
          .map((n) => n.trim())
          .filter(Boolean)
        id = await createTrip(
          details,
          Array.from({ length: days }, (_, i) => source?.days[i]?.title ?? null),
          myName.trim(),
          [...new Set(names)],
          source && itemsToCopy(source)
        )
      }
      await reload()
    })
    if (ok) navigate(`/trips/${id}`, { replace: true })
  }

  async function handleDelete() {
    if (!existing) return
    if (
      !confirm(
        `Delete “${existing.title}” for everyone? Reviews already posted to the blog stay. This cannot be undone.`
      )
    )
      return
    const ok = await run(async () => {
      await deleteTrip(existing.id)
      await reload()
    })
    if (ok) navigate('/trips', { replace: true })
  }

  return (
    <>
      <PageHeader title={heading} />
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pb-12 pt-6"
      >
        {!existing && (
          <p className="text-slate-600">
            {isPast
              ? 'Start with the basics. Next you’ll add what you did each day, then rate it.'
              : 'Only you can see the plan until you invite people to it.'}
          </p>
        )}
        {source && (
          <p className="rounded-lg bg-sun p-3">
            Starts with the places from “{source.title}”, on the same days. Its people,
            notes and reviews aren’t copied.
          </p>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">Trip name</span>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. West coast week"
            className={field}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">
              First day {!isPast && '(optional)'}
            </span>
            <input
              type="date"
              required={isPast}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={field}
            />
          </label>
          {!existing && (
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">How many days?</span>
              <input
                type="number"
                required
                min={1}
                max={MAX_DAYS}
                value={dayCount}
                onChange={(e) => setDayCount(e.target.value)}
                className={field}
              />
            </label>
          )}
        </div>
        <p aria-live="polite" className="-mt-3 text-sm text-slate-600">
          {startDate
            ? formatDates(startDate, days)
            : 'You can plan first and set the dates later.'}
        </p>

        {!existing && (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">
                Your name on this trip
              </span>
              <input
                required
                value={myName}
                onChange={(e) => setMyName(e.target.value)}
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-slate-700">
                Who else {isPast ? 'went' : 'is going'}? (optional)
              </span>
              <input
                value={others}
                onChange={(e) => setOthers(e.target.value)}
                placeholder="Mom, Dad, Rosa"
                aria-describedby="others-hint"
                className={field}
              />
              <span id="others-hint" className="text-sm text-slate-600">
                Separate names with commas. Names become public if you finish the trip,
                so nicknames are fine, especially for kids.
              </span>
            </label>
          </>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">
            Short summary (optional)
          </span>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="One line about the trip, shown on its card"
            className={field}
          />
        </label>

        {photos.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">
              Cover photo
            </legend>
            <div className="flex flex-wrap gap-2">
              {photos.map((url, i) => (
                <label
                  key={url}
                  className="cursor-pointer rounded-md outline-offset-2 has-checked:outline-3 has-checked:outline-sky-700 has-focus-visible:outline-3 has-focus-visible:outline-slate-900"
                >
                  <input
                    type="radio"
                    name="cover"
                    checked={(cover ?? photos[0]) === url}
                    onChange={() => setCover(url)}
                    aria-label={`Photo ${i + 1} of ${photos.length}`}
                    className="sr-only"
                  />
                  <img src={url} alt="" className="h-20 w-20 rounded-md object-cover" />
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <ErrorNote message={error} />
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'Saving…' : existing ? 'Save changes' : 'Create trip'}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className={secondaryButton}
          >
            Cancel
          </button>
          {existing && isOrganizer(existing, viewer) && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDelete}
              className={`ml-auto ${dangerButton}`}
            >
              Delete trip
            </button>
          )}
        </div>
      </form>
    </>
  )
}
