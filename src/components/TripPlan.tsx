import { useEffect, useRef, useState, type Ref, type TouchEventHandler } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { Link, useNavigate } from 'react-router-dom'
import ErrorNote from './ErrorNote'
import Icon from './Icon'
import ItemThumb from './ItemThumb'
import PageHeader from './PageHeader'
import ReservationDialog from './ReservationDialog'
import ReservationStub from './ReservationStub'
import TimeField from './TimeField'
import { SunCount } from './TripCard'
import { DragArea, DropSection } from './TripDrag'
import TripItemPicker from './TripItemPicker'
import TripMap from './TripMap'
import TripPeople from './TripPeople'
import TripPeopleDialog from './TripPeopleDialog'
import {
  card,
  dangerButton,
  field,
  primaryButton,
  secondaryButton,
  sectionTitle,
  textButton,
} from './tripStyles'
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
  locationOf,
  isPlace,
  tripDates,
} from '../lib/trips'
import { tripDayDates } from '../lib/reservation'
import { formatTime } from '../lib/times'
import type {
  LocationWithStats,
  TripDay,
  TripItem,
  TripWithDetails,
} from '../lib/types'

/** Runs a change to the trip, then refreshes it. */
type Save = (change: () => Promise<void>) => Promise<boolean>

/** A trip being planned: a shared ideas list and a card for each day. */
export default function TripPlan({ trip: saved }: { trip: TripWithDetails }) {
  const navigate = useNavigate()
  const { viewer } = useAuth()
  const { reload } = useTrips()
  const { busy, error, run } = useAction()
  const [picker, setPicker] = useState<{ dayId: string | null; title: string } | null>(
    null
  )
  const [showPeople, setShowPeople] = useState(false)
  // An item just dropped on a day stays there while the move is saved.
  const [moving, setMoving] = useState<{ id: string; day_id: string | null } | null>(
    null
  )
  const trip = moving
    ? {
        ...saved,
        items: saved.items.map((i) => (i.id === moving.id ? { ...i, ...moving } : i)),
      }
    : saved
  const [reserving, setReserving] = useState(false)

  const save: Save = (change) =>
    run(async () => {
      await change()
      await reload()
    })

  async function moveItem(item: TripItem, day_id: string | null) {
    setMoving({ id: item.id, day_id })
    await save(() => updateItem(item.id, { day_id }))
    setMoving(null)
  }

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
    <>
      <PageHeader
        title={trip.title}
        above={
          <div className="flex w-full items-start justify-between gap-4">
            <Link to="/trips" className={`${textButton} hover:text-ink!`}>
              <Icon name="back" size={20} />
              All trips
            </Link>
            {until !== null && until > 0 && (
              <SunCount
                days={until}
                className="h-28 w-28 text-sm md:h-36 md:w-36 [&>span]:text-5xl md:[&>span]:text-6xl"
              />
            )}
          </div>
        }
        below={
          <>
            <p className="font-semibold md:text-lg">{tripDates(trip)}</p>
            <TripPeople members={trip.members} />
            {trip.summary && <p className="max-w-prose">{trip.summary}</p>}
          </>
        }
      >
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
            <button
              type="button"
              disabled={busy}
              onClick={leave}
              className={secondaryButton}
            >
              Leave trip
            </button>
          )}
          <button
            type="button"
            onClick={() => setReserving(true)}
            className={secondaryButton}
          >
            Add reservation
          </button>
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
      </PageHeader>
      <div className="mx-auto flex w-full max-w-[77.5rem] flex-col gap-4 px-4 pb-10 pt-5 md:px-6 md:pb-16 md:pt-8">
        <ErrorNote message={error} />

        <DragArea items={trip.items} onMove={moveItem}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <DropSection
              dayId={null}
              labelledBy="ideas"
              className="flex flex-col gap-3 rounded-2xl bg-sun p-3.5 lg:w-[22rem] lg:shrink-0"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id="ideas" className={sectionTitle}>
                  Ideas
                </h2>
                <button
                  type="button"
                  onClick={() => setPicker({ dayId: null, title: 'Add an idea' })}
                  className={primaryButton}
                >
                  Add idea
                </button>
              </div>
              {ideas.length === 0 ? (
                <p>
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
            </DropSection>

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
                  onAdd={() => setPicker({ dayId: day.id, title: `Add to day ${i + 1}` })}
                />
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => save(() => addDay(trip))}
                className={`border-dashed ${secondaryButton}`}
              >
                <Icon name="plus" size={20} />
                Add a day
              </button>
            </div>
          </div>
        </DragArea>

        {picker && (
          <TripItemPicker trip={trip} {...picker} onClose={() => setPicker(null)} />
        )}
        {reserving && (
          <ReservationDialog trip={trip} onClose={() => setReserving(false)} />
        )}
        {showPeople && (
          <TripPeopleDialog trip={trip} onClose={() => setShowPeople(false)} />
        )}
      </div>
    </>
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
    <DropSection
      ref={ref}
      dayId={day.id}
      labelledBy={`day-${day.id}`}
      className={`flex flex-col gap-3 p-3.5 ${card} ${
        isToday ? 'bg-sun!' : items.length === 0 ? 'border-slate-200!' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id={`day-${day.id}`} className="text-xl font-extrabold leading-tight">
            Day {number}
            {day.title && `: ${day.title}`}
          </h2>
          <p className={isToday ? '' : 'text-soft'}>
            {dayDate(trip, index)}
            {isToday && <strong> Today</strong>}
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
            className={primaryButton}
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
          className="flex flex-col gap-3 rounded-lg bg-mist p-3"
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">
              Name for this day
            </span>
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
    </DropSection>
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
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: item.id,
    disabled: busy,
  })
  const [reserving, setReserving] = useState(false)
  const place = locationOf(item, locations)
  const liked = viewer.userId !== null && item.likes.includes(viewer.userId)

  return (
    <li
      ref={setNodeRef}
      // A mouse can drag the whole card; a finger needs the grip, so that swiping
      // over a card still scrolls the page.
      onMouseDown={(e) => {
        const control = 'a, button, input, select, textarea, label, dialog'
        if (!(e.target as Element).closest(control)) listeners?.onMouseDown?.(e)
      }}
      className={`flex flex-col gap-2.5 rounded-lg p-3 pointer-fine:cursor-grab ${
        item.day_id ? 'bg-mist' : 'bg-white'
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="flex items-start gap-3">
        {canTick && (
          <label className="flex h-11 w-8 shrink-0 cursor-pointer items-center">
            <input
              type="checkbox"
              checked={item.done}
              disabled={busy}
              onChange={(e) =>
                save(() => updateItem(item.id, { done: e.target.checked }))
              }
              aria-label={`Did ${item.name}`}
              className="h-5 w-5 accent-ink"
            />
          </label>
        )}
        <ItemThumb item={item} />
        <div className="min-w-0 flex-1">
          {item.time_of_day && (
            <p className="font-extrabold leading-snug text-lagoon">
              {formatTime(item.time_of_day)}
            </p>
          )}
          <p className="break-words text-lg font-extrabold leading-tight">
            {place ? (
              <Link to={`/location/${place.id}`} className="hover:underline">
                {item.name}
              </Link>
            ) : (
              item.name
            )}
          </p>
          <p className="text-sm text-soft">{describe(item, place)}</p>
          {item.note && (
            <p className="mt-1 whitespace-pre-wrap break-words text-[0.95rem]">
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
          className={`inline-flex min-h-11 min-w-14 shrink-0 items-center justify-center gap-1.5 rounded-full font-extrabold text-red-700 ${
            item.day_id ? 'bg-white' : 'bg-mist'
          }`}
        >
          <Icon name="heart" size={20} filled={liked} />
          {item.likes.length}
        </button>
      </div>

      {item.reservation && (
        <ReservationStub
          name={item.name}
          reservation={item.reservation}
          dayDate={
            tripDayDates(trip)[trip.days.findIndex((d) => d.id === item.day_id)] ?? null
          }
          onChange={() => setReserving(true)}
        />
      )}
      {reserving && (
        <ReservationDialog
          trip={trip}
          item={item}
          onClose={() => setReserving(false)}
        />
      )}

      <div className="flex items-center gap-2">
        <span
          title="Drag to another day"
          onTouchStart={listeners?.onTouchStart as TouchEventHandler}
          className="-ml-2 flex h-11 w-9 shrink-0 cursor-grab touch-none select-none items-center justify-center [&_svg]:stroke-[3.5]"
        >
          <Icon name="grip" size={24} />
        </span>
        <select
          aria-label={`Move ${item.name}`}
          value={item.day_id ?? ''}
          disabled={busy}
          onChange={(e) =>
            save(() => updateItem(item.id, { day_id: e.target.value || null }))
          }
          className="min-h-11 min-w-0 flex-1 rounded-md border border-soft bg-white px-2.5"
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
              placeholder="What to bring, where to park…"
              className={field}
            />
          </label>
          <div className="flex flex-wrap gap-2">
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
            {!item.reservation && (
              <button
                type="button"
                onClick={() => setReserving(true)}
                className={secondaryButton}
              >
                Add reservation
              </button>
            )}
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
  const kind = isPlace(item) ? 'New place' : item.reservation ? 'Booking' : 'Note'
  return `${kind}, added by ${item.author_name}`
}
