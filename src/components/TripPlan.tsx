import { useEffect, useRef, useState, type Ref } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ErrorNote from './ErrorNote'
import TimeField from './TimeField'
import TripItemPicker from './TripItemPicker'
import TripMap from './TripMap'
import TripPeople from './TripPeople'
import TripPeopleDialog from './TripPeopleDialog'
import { card, dangerButton, field, primaryButton, secondaryButton } from './tripStyles'
import { useAuth } from '../context/AuthContext'
import {
  addDay,
  deleteDay,
  deleteItem,
  removeMember,
  setLike,
  swapDays,
  updateDay,
  updateItem,
} from '../data/trips'
import { useAction } from '../hooks/useAction'
import { useLocations } from '../hooks/useLocations'
import { useTrips } from '../hooks/useTrips'
import {
  dayDate,
  daysUntil,
  isOrganizer,
  isOver,
  itemEmoji,
  locationOf,
  isPlace,
  tripDates,
} from '../lib/trips'
import { formatTime } from '../lib/times'
import type { LocationWithStats, TripDay, TripItem, TripWithDetails } from '../lib/types'

/** Runs a change to the trip, then refreshes it. */
type Save = (change: () => Promise<void>) => Promise<boolean>

/** A trip being planned: a shared ideas list and a card for each day. */
export default function TripPlan({ trip }: { trip: TripWithDetails }) {
  const navigate = useNavigate()
  const { viewer } = useAuth()
  const { reload } = useTrips()
  const { busy, error, run } = useAction()
  const [picker, setPicker] = useState<{ dayId: string | null; title: string } | null>(
    null
  )
  const [showPeople, setShowPeople] = useState(false)

  const save: Save = (change) =>
    run(async () => {
      await change()
      await reload()
    })

  const organizer = isOrganizer(trip, viewer)
  const me = trip.members.find((m) => m.user_id === viewer.userId)
  const until = daysUntil(trip)
  const started = until !== null && until <= 0
  const todayIndex = started && !isOver(trip) ? -until : null
  const ideas = trip.items
    .filter((i) => i.day_id === null)
    .sort((a, b) => b.likes.length - a.likes.length)

  // During the trip, open on today.
  const todayRef = useRef<HTMLElement>(null)
  useEffect(() => {
    todayRef.current?.scrollIntoView({ block: 'start' })
  }, [])

  async function leave() {
    if (!me || !confirm('Leave this trip? You won’t be able to see the plan any more.'))
      return
    if (await save(() => removeMember(me))) navigate('/trips')
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 md:py-7">
      <Link to="/trips" className="self-start py-1 text-sm text-sky-700 underline">
        Back to trips
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{trip.title}</h1>
          <p className="text-slate-600">
            {tripDates(trip)}
            {until !== null &&
              until > 0 &&
              `. ${until} ${until === 1 ? 'day' : 'days'} to go.`}
          </p>
          <TripPeople members={trip.members} />
          {trip.summary && <p className="text-slate-700">{trip.summary}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {organizer ? (
            <button
              type="button"
              onClick={() => setShowPeople(true)}
              className={secondaryButton}
            >
              Invite people
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={leave} className={secondaryButton}>
              Leave trip
            </button>
          )}
          <TripMap trip={trip} />
          <Link to={`/trips/${trip.id}/edit`} className={secondaryButton}>
            Edit
          </Link>
          <Link
            to={`/trips/${trip.id}/wrap-up`}
            className={started ? primaryButton : secondaryButton}
          >
            Wrap up
          </Link>
        </div>
      </div>

      <ErrorNote message={error} />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <section
          aria-labelledby="ideas"
          className="flex flex-col gap-3 rounded-xl bg-sky-100 p-3 lg:w-[22rem] lg:shrink-0"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="ideas" className="text-lg font-bold text-slate-900">
              Ideas
            </h2>
            <button
              type="button"
              onClick={() => setPicker({ dayId: null, title: 'Add an idea' })}
              className={secondaryButton}
            >
              Add idea
            </button>
          </div>
          {ideas.length === 0 ? (
            <p className="text-sm text-slate-700">
              {trip.items.length === 0
                ? 'Add places and plans here, then move them to a day.'
                : 'Every idea has a day.'}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {ideas.map((item) => (
                <Item key={item.id} item={item} trip={trip} save={save} busy={busy} />
              ))}
            </ul>
          )}
        </section>

        <div className="grid min-w-0 flex-1 grid-cols-1 items-start gap-4 md:grid-cols-2">
          {trip.days.map((day, i) => (
            <Day
              key={day.id}
              ref={i === todayIndex ? todayRef : undefined}
              day={day}
              index={i}
              trip={trip}
              isToday={i === todayIndex}
              canTick={started}
              save={save}
              busy={busy}
              onAdd={() =>
                setPicker({ dayId: day.id, title: `Add to day ${i + 1}` })
              }
            />
          ))}
          <button
            type="button"
            disabled={busy}
            onClick={() => save(() => addDay(trip))}
            className={`border-dashed border-slate-400 ${secondaryButton}`}
          >
            Add a day
          </button>
        </div>
      </div>

      {picker && (
        <TripItemPicker trip={trip} {...picker} onClose={() => setPicker(null)} />
      )}
      {showPeople && (
        <TripPeopleDialog trip={trip} onClose={() => setShowPeople(false)} />
      )}
    </div>
  )
}

function Day({
  ref,
  day,
  index,
  trip,
  isToday,
  canTick,
  save,
  busy,
  onAdd,
}: {
  ref?: Ref<HTMLElement>
  day: TripDay
  index: number
  trip: TripWithDetails
  isToday: boolean
  canTick: boolean
  save: Save
  busy: boolean
  onAdd: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const items = trip.items.filter((i) => i.day_id === day.id)
  const number = index + 1
  const previous = trip.days[index - 1]
  const next = trip.days[index + 1]

  return (
    <section
      ref={ref}
      aria-labelledby={`day-${day.id}`}
      className={`flex flex-col gap-3 p-3 ${card} ${isToday ? 'border-sky-700!' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id={`day-${day.id}`} className="font-bold text-slate-900">
            Day {number}
            {day.title && `: ${day.title}`}
          </h2>
          <p className="text-sm text-slate-600">
            {dayDate(trip, index)}
            {isToday && <strong className="text-sky-800"> Today</strong>}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            aria-expanded={editing}
            aria-label={`Edit day ${number}`}
            onClick={() => {
              setTitle(day.title ?? '')
              setEditing((e) => !e)
            }}
            className={secondaryButton}
          >
            Edit
          </button>
          <button
            type="button"
            aria-label={`Add to day ${number}`}
            onClick={onAdd}
            className={secondaryButton}
          >
            Add
          </button>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (await save(() => updateDay(day.id, { title: title.trim() || null })))
              setEditing(false)
          }}
          className="flex flex-col gap-3 rounded-lg bg-slate-100 p-3"
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Name for this day</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Rincón beaches"
              className={field}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={primaryButton}>
              Save
            </button>
            {previous && (
              <button
                type="button"
                disabled={busy}
                onClick={() => save(() => swapDays(day, previous))}
                className={secondaryButton}
              >
                Move earlier
              </button>
            )}
            {next && (
              <button
                type="button"
                disabled={busy}
                onClick={() => save(() => swapDays(day, next))}
                className={secondaryButton}
              >
                Move later
              </button>
            )}
            {trip.days.length > 1 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    items.length === 0 ||
                    confirm(`Remove day ${number}? What’s on it goes back to Ideas.`)
                  )
                    void save(() => deleteDay(day.id))
                }}
                className={dangerButton}
              >
                Remove day
              </button>
            )}
          </div>
        </form>
      )}

      {items.length > 0 && (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <Item
              key={item.id}
              item={item}
              trip={trip}
              save={save}
              busy={busy}
              canTick={canTick}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function Item({
  item,
  trip,
  save,
  busy,
  canTick = false,
}: {
  item: TripItem
  trip: TripWithDetails
  save: Save
  busy: boolean
  canTick?: boolean
}) {
  const { locations } = useLocations()
  const { viewer } = useAuth()
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const [time, setTime] = useState<string | null>(null)
  const place = locationOf(item, locations)
  const liked = viewer.userId !== null && item.likes.includes(viewer.userId)

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-start gap-2">
        {canTick && (
          <label className="flex h-11 w-8 shrink-0 cursor-pointer items-center">
            <input
              type="checkbox"
              checked={item.done}
              disabled={busy}
              onChange={(e) => save(() => updateItem(item.id, { done: e.target.checked }))}
              aria-label={`Did ${item.name}`}
              className="h-5 w-5 accent-sky-700"
            />
          </label>
        )}
        <div className="min-w-0 flex-1">
          {item.time_of_day && (
            <p className="text-sm font-semibold text-sky-800">
              {formatTime(item.time_of_day)}
            </p>
          )}
          <p className="break-words font-semibold text-slate-900">
            <span aria-hidden>{itemEmoji(item, locations)}</span>{' '}
            {place ? (
              <Link to={`/location/${place.id}`} className="hover:underline">
                {item.name}
              </Link>
            ) : (
              item.name
            )}
          </p>
          <p className="text-sm text-slate-600">{describe(item, place)}</p>
          {item.note && (
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">
              {item.note}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-pressed={liked}
          aria-label={`Like ${item.name}, ${item.likes.length} so far`}
          disabled={busy}
          onClick={() => save(() => setLike(item, !liked))}
          className={`min-h-11 min-w-13 shrink-0 rounded-full border text-sm font-semibold ${
            liked
              ? 'border-rose-700 bg-rose-100 text-rose-800'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          {liked ? '♥' : '♡'} {item.likes.length}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <select
          aria-label={`Move ${item.name}`}
          value={item.day_id ?? ''}
          disabled={busy}
          onChange={(e) =>
            save(() => updateItem(item.id, { day_id: e.target.value || null }))
          }
          className="min-h-11 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-700"
        >
          <option value="">{item.day_id ? 'Back to ideas' : 'Move to a day…'}</option>
          {trip.days.map((d, i) => (
            <option key={d.id} value={d.id}>
              Day {i + 1}
              {trip.start_date && `, ${dayDate(trip, i)}`}
              {d.title && `: ${d.title}`}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-expanded={editing}
          aria-label={`Edit ${item.name}: time, note or remove`}
          onClick={() => {
            setNote(item.note ?? '')
            setTime(item.time_of_day)
            setEditing((e) => !e)
          }}
          className={secondaryButton}
        >
          Edit
        </button>
      </div>

      {editing && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const changes = {
              note: note.trim() || null,
              ...(time !== item.time_of_day && { time_of_day: time }),
            }
            if (await save(() => updateItem(item.id, changes))) setEditing(false)
          }}
          className="flex flex-col gap-2"
        >
          <TimeField value={time} onChange={setTime} />
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Note</span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Booking number, what to bring…"
              className={field}
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={primaryButton}>
              Save
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (confirm(`Remove “${item.name}” from the trip?`))
                  void save(() => deleteItem(item.id))
              }}
              className={dangerButton}
            >
              Remove
            </button>
          </div>
        </form>
      )}
    </li>
  )
}

function describe(item: TripItem, place: LocationWithStats | undefined): string {
  if (place) {
    return place.postCount > 0
      ? `On the blog, ★ ${place.avgRating} from ${place.postCount} ${place.postCount === 1 ? 'review' : 'reviews'}`
      : 'On the blog, no reviews yet'
  }
  return `${isPlace(item) ? 'New place' : 'Note'}, added by ${item.author_name}`
}
