import { useRef, useState, type FormEvent } from 'react'
import AddMissingPlace from './AddMissingPlace'
import ErrorNote from './ErrorNote'
import Icon from './Icon'
import Modal from './Modal'
import TimeField from './TimeField'
import { dangerButton, field, primaryButton, secondaryButton } from './tripStyles'
import { useAuth } from '../context/AuthContext'
import {
  addReservedItem,
  deleteReservation,
  saveReservation,
  updateItem,
} from '../data/trips'
import { useAction } from '../hooks/useAction'
import { useLocations } from '../hooks/useLocations'
import { useMissingPlace } from '../hooks/useMissingPlace'
import { usePlaceSearch } from '../hooks/usePlaceSearch'
import { useTrips } from '../hooks/useTrips'
import type { IconName } from '../lib/icons'
import { isCalled, plain } from '../lib/names'
import {
  linkFromHtml,
  parseReservation,
  tripDayDates,
  type ParsedReservation,
} from '../lib/reservation'
import { dayLabel } from '../lib/trips'
import { webLink } from '../lib/webLink'
import type {
  LocationWithStats,
  NewTripItem,
  TripItem,
  TripWithDetails,
} from '../lib/types'
import { MAX } from '../lib/limits'

const MAX_CHOICES = 3
const label = 'text-sm font-medium text-slate-700'

interface Props {
  trip: TripWithDetails
  /** Something already on the trip to book, or to change the booking of. */
  item?: TripItem
  onClose: () => void
}

/** Add a booking to a trip, filled in from a pasted confirmation. */
export default function ReservationDialog({ trip, item, onClose }: Props) {
  const { locations } = useLocations()
  const { reload } = useTrips()
  const { displayName } = useAuth()
  const { busy, error, run } = useAction()
  const saved = item?.reservation
  const dates = tripDayDates(trip)
  const itemDay = trip.days.findIndex((d) => d.id === item?.day_id)

  const [name, setName] = useState(item?.name ?? '')
  const [date, setDate] = useState(saved?.date ?? dates[itemDay] ?? '')
  const [time, setTime] = useState(item?.time_of_day ?? null)
  const [size, setSize] = useState(saved?.party_size?.toString() ?? '')
  const [link, setLink] = useState(saved?.url ?? '')
  const [code, setCode] = useState(saved?.code ?? '')
  const [found, setFound] = useState<ParsedReservation | null>(null)
  const [badLink, setBadLink] = useState(false)
  /** The place picked by hand; null leaves it to the best match. */
  const [picked, setPicked] = useState<string | null>(null)
  const pastedLink = useRef<string | null>(null)

  // Which place it is. Only asked for something that isn't on the trip yet.
  const search = usePlaceSearch(item ? '' : name)
  const onBlog = item ? [] : matches(locations, name)
  const choices: { key: string; icon: IconName; name: string; detail: string; item: Partial<NewTripItem> }[] = [
    ...onBlog.map((l) => ({
      key: l.id,
      icon: l.category,
      name: l.name,
      detail: 'On the blog',
      item: { location_id: l.id },
    })),
    ...search.results.slice(0, MAX_CHOICES).map((r) => ({
      key: `${r.lat},${r.lng}`,
      icon: 'other' as const,
      name: r.name,
      detail: r.label,
      item: { category: 'restaurant' as const, latitude: r.lat, longitude: r.lng },
    })),
  ]
  const choice =
    choices.find((c) => c.key === picked) ??
    (picked === null && onBlog.length === 1 ? choices[0] : undefined)

  const dayId = trip.days[dates.indexOf(date)]?.id ?? null
  // The same place may already be an idea, or planned that day.
  const target =
    item ??
    trip.items.find(
      (i) =>
        (choice?.item.location_id
          ? i.location_id === choice.item.location_id
          : name.trim() !== '' && plain(i.name) === plain(name.trim())) &&
        (i.reservation ? i.reservation.date === (date || null) : i.day_id === null || i.day_id === dayId)
    )

  // "Santaella San Juan" is on the blog as Santaella, so ask about that instead.
  const unknown = useMissingPlace(item ? '' : name)
  const missing = onBlog.length === 0 && !target ? unknown : null

  const url = webLink(link)
  const details = {
    date: date || null,
    party_size: size ? Number(size) : null,
    code: code.trim() || null,
    url,
  }

  /** Whether the link can be saved, pointing it out if not. */
  function checkLink(): boolean {
    const bad = link.trim() !== '' && !url
    setBadLink(bad)
    return !bad
  }

  function fill(text: string) {
    const read = parseReservation(text, dates, [
      ...locations.map((l) => l.name),
      ...trip.items.map((i) => i.name),
    ])
    const result = { ...read, url: pastedLink.current ?? read.url }
    setFound(text.trim() ? result : null)
    if (result.name && !item) {
      setName(result.name)
      setPicked(null)
    }
    if (result.date) setDate(result.date)
    if (result.time) setTime(result.time)
    if (result.partySize) setSize(String(result.partySize))
    if (result.code) setCode(result.code)
    if (result.url) {
      setLink(result.url)
      setBadLink(false)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!checkLink()) return
    const ok = await run(async () => {
      if (target) {
        await saveReservation(target, details)
        await updateItem(target.id, {
          time_of_day: time,
          ...(dayId && { day_id: dayId }),
        })
      } else {
        await addReservedItem(
          trip.id,
          { ...choice?.item, name: name.trim(), day_id: dayId, time_of_day: time },
          details,
          displayName
        )
      }
      await reload()
    })
    if (ok) onClose()
  }

  async function remove() {
    if (!item || !confirm(`Remove the reservation details for “${item.name}”? It stays on the trip, and your booking isn’t canceled.`))
      return
    const ok = await run(async () => {
      await deleteReservation(item.id)
      await reload()
    })
    if (ok) onClose()
  }

  const title = saved ? 'Change reservation' : 'Add reservation'

  return (
    <Modal
      label={title}
      onClose={onClose}
      className="items-start overflow-y-auto bg-scrim"
    >
      <form
        onSubmit={submit}
        className="flex w-full max-w-xl flex-col gap-4 rounded-2xl bg-white p-4 md:mt-12 md:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-2xl leading-tight">{title}</h2>
            {item && <p className="break-words font-bold">{item.name}</p>}
          </div>
          <button type="button" onClick={onClose} className={`shrink-0 ${secondaryButton}`}>
            Close
          </button>
        </div>

        <div className="flex flex-col gap-2 rounded-2xl bg-sun p-4">
          <label htmlFor="confirmation" className="text-lg font-extrabold leading-tight">
            Paste your confirmation
          </label>
          <p id="confirmation-help">
            Copy the whole email or text from Resy, OpenTable or anywhere else, and the
            details below fill in. A booking link works too, but usually says less.
          </p>
          <textarea
            id="confirmation"
            data-autofocus={saved ? undefined : true}
            aria-describedby="confirmation-help"
            rows={3}
            onPaste={(e) => {
              pastedLink.current = linkFromHtml(e.clipboardData.getData('text/html'))
            }}
            onChange={(e) => {
              if (!e.target.value.trim()) pastedLink.current = null
              fill(e.target.value)
            }}
            placeholder="Paste it here"
            className={field}
          />
          <div role="status">{found && <Summary found={found} named={!item} />}</div>
        </div>

        {!item && (
          <div className="flex flex-col gap-2">
            <div>
              <label className="flex flex-col gap-1">
                <span className={label}>Restaurant or activity</span>
                <input
                  required
                  value={name}
                  maxLength={MAX.name}
                  onChange={(e) => {
                    setName(e.target.value)
                    setPicked(null)
                  }}
                  autoComplete="off"
                  className={field}
                />
              </label>
              <AddMissingPlace
                name={missing}
                spot={{
                  trip_id: trip.id,
                  day_id: dayId,
                  time_of_day: time,
                  done: false,
                  reservation: details,
                }}
                onClick={(e) => {
                  // The booking goes along, so it has to be right before leaving.
                  const form = e.currentTarget.closest('form')
                  if (!checkLink() || !form?.reportValidity()) e.preventDefault()
                }}
              />
            </div>
            {choices.length > 0 && (
              <fieldset>
                <legend className={`mb-1.5 ${label}`}>Is it one of these?</legend>
                <div className="flex flex-col gap-2">
                  {[
                    ...choices,
                    {
                      key: '',
                      icon: 'ticket' as const,
                      name: 'None of these',
                      detail: 'Saved by name only, so there’s nothing to rate later',
                    },
                  ].map((c) => (
                    <label
                      key={c.key}
                      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border-2 border-slate-200 px-3 py-2 has-checked:border-ink has-checked:bg-mist"
                    >
                      <input
                        type="radio"
                        name="place"
                        checked={(choice?.key ?? '') === c.key}
                        onChange={() => setPicked(c.key)}
                        className="h-5 w-5 shrink-0 accent-ink"
                      />
                      <Icon name={c.icon} />
                      <span className="min-w-0">
                        <span className="block break-words font-bold">{c.name}</span>
                        <span className="block text-sm text-soft">{c.detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {target && (
              <p className="font-semibold">
                Already on this trip, so the reservation goes with it.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label className="flex flex-col gap-1">
            <span className={label}>Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-describedby="reservation-day"
              className={`min-w-0 ${field}`}
            />
          </label>
          <p id="reservation-day" className="text-soft">
            {date && where(trip, dayId, target)}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TimeField label="Time" value={time} onChange={setTime} />
          <label className="flex flex-col gap-1">
            <span className={label}>Party size</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className={field}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={label}>Booking link (optional)</span>
          <input
            inputMode="url"
            value={link}
            onChange={(e) => {
              setLink(e.target.value)
              setBadLink(false)
            }}
            aria-invalid={badLink}
            aria-describedby={badLink ? 'bad-link' : undefined}
            autoComplete="off"
            placeholder="https://"
            className={field}
          />
          {badLink && (
            <span id="bad-link" role="alert" className="text-red-700">
              That doesn’t look like a web link. Copy it again, or leave this empty.
            </span>
          )}
        </label>
        <label className="flex flex-col gap-1">
          <span className={label}>Confirmation code (optional)</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={100}
            autoComplete="off"
            className={field}
          />
        </label>
        <p className="text-sm text-soft">
          Only people on this trip can see the party size, link and code, even after the
          trip is finished. The link may let them change or cancel the booking.
        </p>

        <ErrorNote message={error} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className={primaryButton}>
            {saved ? 'Save' : 'Add to trip'}
          </button>
          {saved && (
            <button type="button" disabled={busy} onClick={remove} className={dangerButton}>
              Remove reservation
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}

/** Blog places that go by this name; just the one if it matches exactly. */
function matches(locations: LocationWithStats[], name: string): LocationWithStats[] {
  const wanted = plain(name.trim())
  if (wanted.length < 3) return []
  const names = (l: LocationWithStats) =>
    [l.name, l.nickname ?? ''].map((n) => plain(n)).filter(Boolean)
  const exact = locations.filter((l) => names(l).includes(wanted))
  if (exact.length > 0) return exact.slice(0, MAX_CHOICES)
  return locations
    .filter(
      (l) =>
        isCalled(l, name) ||
        // "Santaella San Juan" on OpenTable is Santaella on the blog.
        names(l).some((n) => n.length >= 4 && ` ${wanted} `.includes(` ${n} `))
    )
    .slice(0, MAX_CHOICES)
}

/** Where on the trip the chosen date puts it. */
function where(
  trip: TripWithDetails,
  dayId: string | null,
  target: TripItem | undefined
): string {
  if (dayId) return `Goes on ${dayLabel(trip, dayId)}.`
  const why = trip.start_date
    ? 'That’s outside this trip’s dates'
    : 'This trip has no dates yet'
  return target?.day_id
    ? `${why}, so it stays on the day it’s on.`
    : `${why}, so it goes in Ideas.`
}

function Summary({ found, named }: { found: ParsedReservation; named: boolean }) {
  const parts = [
    ...(named ? [['name', found.name] as const] : []),
    ['date', found.date] as const,
    ['time', found.time] as const,
    ['party size', found.partySize] as const,
    ['link', found.url] as const,
    ['code', found.code] as const,
  ]
  const got = parts.filter(([, value]) => value).map(([part]) => part)
  const missing = parts
    .filter(([part, value]) => !value && part !== 'link' && part !== 'code')
    .map(([part]) => part)
  return (
    <>
      {got.length > 0 && (
        <p>
          <strong>Filled in: {got.join(', ')}.</strong> Check them before you add it.
        </p>
      )}
      {missing.length > 0 && <p>Not found, so please add: {missing.join(', ')}.</p>}
    </>
  )
}
