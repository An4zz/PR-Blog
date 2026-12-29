import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import AddMissingPlace from './AddMissingPlace'
import ErrorNote from './ErrorNote'
import Icon from './Icon'
import Modal from './Modal'
import TimeField from './TimeField'
import TypePicker from './TypePicker'
import { field, primaryButton, secondaryButton } from './tripStyles'
import { useAuth } from '../context/AuthContext'
import { addItems } from '../data/trips'
import { useAction } from '../hooks/useAction'
import { useLocations } from '../hooks/useLocations'
import { addPlacePath, useMissingPlace } from '../hooks/useMissingPlace'
import { usePlaceSearch, type PlaceResult } from '../hooks/usePlaceSearch'
import { useSavedPlaces } from '../hooks/useSavedPlaces'
import { useTrips } from '../hooks/useTrips'
import { isMember, itemIcon } from '../lib/trips'
import type { IconName } from '../lib/icons'
import { isCalled } from '../lib/names'
import type {
  CategoryId,
  LocationWithStats,
  NewTripItem,
  TripSpot,
  TripWithDetails,
} from '../lib/types'
import { MAX } from '../lib/limits'

const MAX_PLACES = 6

interface Props {
  trip: TripWithDetails
  /** The day to add to, or null for the ideas list. */
  dayId: string | null
  title: string
  /** Tick it off straight away, for things that already happened. */
  done?: boolean
  onClose: () => void
}

/** Add to a trip from the viewer's list, the blog, a past trip's leftovers, the map, or a note. */
export default function TripItemPicker({
  trip,
  dayId,
  title,
  done = false,
  onClose,
}: Props) {
  const navigate = useNavigate()
  const { locations } = useLocations()
  const { trips, reload } = useTrips()
  const { savedPlaces } = useSavedPlaces()
  const { viewer, displayName } = useAuth()
  const { busy, error, run } = useAction()
  const [query, setQuery] = useState('')
  const [time, setTime] = useState<string | null>(null)
  const [newPlace, setNewPlace] = useState<PlaceResult | null>(null)
  const search = usePlaceSearch(query)
  const missing = useMissingPlace(query)
  const spot: TripSpot = { trip_id: trip.id, day_id: dayId, time_of_day: time, done }
  const needle = query.trim().toLowerCase()

  const onTrip = useMemo(
    () => new Set(trip.items.map((i) => i.location_id ?? i.name.toLowerCase())),
    [trip.items]
  )

  const wanted = savedPlaces.filter((l) => !onTrip.has(l.id) && isCalled(l, needle))
  const places = locations
    .filter((l) => isCalled(l, needle) && !wanted.includes(l))
    .sort((a, b) => b.avgRating - a.avgRating)
    .slice(0, MAX_PLACES)

  const leftovers = trips
    .filter((t) => t.status === 'finished' && isMember(t, viewer))
    .flatMap((t) =>
      t.items.filter((i) => !i.done).map((item) => ({ item, from: t.title }))
    )
    .filter(
      ({ item }) =>
        item.name.toLowerCase().includes(needle) &&
        !onTrip.has(item.location_id ?? item.name.toLowerCase())
    )
    .slice(0, MAX_PLACES)

  async function add(...items: NewTripItem[]) {
    const ok = await run(async () => {
      await addItems(
        trip.id,
        items.map((item) => ({
          ...item,
          day_id: dayId,
          done,
          ...(time && { time_of_day: time }),
        })),
        displayName
      )
      await reload()
    })
    if (ok) onClose()
  }

  const placeDetail = (l: LocationWithStats) =>
    (l.nickname ? `“${l.nickname}”, ` : '') +
    (l.postCount > 0
      ? `★ ${l.avgRating} from ${l.postCount} ${l.postCount === 1 ? 'review' : 'reviews'}`
      : 'No reviews yet') +
    (onTrip.has(l.id) ? ', already on this trip' : '')

  return (
    <Modal
      label={title}
      onClose={onClose}
      className="items-start overflow-y-auto bg-scrim"
    >
      <div className="flex w-full max-w-xl flex-col gap-3 rounded-2xl bg-white p-4 md:mt-12">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl leading-tight">{title}</h2>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Close
          </button>
        </div>
        <ErrorNote message={error} />

        {dayId && <TimeField value={time} onChange={setTime} />}
        {newPlace ? (
          <NewPlaceForm
            place={newPlace}
            busy={busy}
            onBack={() => setNewPlace(null)}
            onAdd={add}
          />
        ) : (
          <>
            <div>
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium text-slate-700">
                  Search places or type a note
                </span>
                <input
                  data-autofocus
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    // With something left over from another trip to pick, stay here.
                    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                    if (missing && leftovers.length === 0)
                      navigate(addPlacePath(missing), { state: { spot } })
                  }}
                  placeholder="Beach, restaurant, check in at 3…"
                  className={field}
                />
              </label>
              <AddMissingPlace name={missing} spot={spot} />
            </div>

            {wanted.length > 0 && (
              <Group title="You want to go">
                {wanted.map((l) => (
                  <Choice
                    key={l.id}
                    disabled={busy}
                    onClick={() => add({ name: l.name, location_id: l.id })}
                    icon={l.category}
                    name={l.name}
                    detail={placeDetail(l)}
                  />
                ))}
                {/* A whole list only makes sense as ideas, to sort into days later. */}
                {dayId === null && !done && wanted.length > 1 && (
                  <li>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        add(...wanted.map((l) => ({ name: l.name, location_id: l.id })))
                      }
                      className={secondaryButton}
                    >
                      <Icon name="plus" size={20} />
                      Add all {wanted.length}
                    </button>
                  </li>
                )}
              </Group>
            )}

            {places.length > 0 && (
              <Group title="On the blog">
                {places.map((l) => (
                  <Choice
                    key={l.id}
                    disabled={busy}
                    onClick={() => add({ name: l.name, location_id: l.id })}
                    icon={l.category}
                    name={l.name}
                    detail={placeDetail(l)}
                  />
                ))}
              </Group>
            )}

            {leftovers.length > 0 && (
              <Group title="Didn’t get to last time">
                {leftovers.map(({ item, from }) => (
                  <Choice
                    key={item.id}
                    disabled={busy}
                    onClick={() =>
                      add({
                        name: item.name,
                        note: item.note,
                        location_id: item.location_id,
                        category: item.category,
                        ...(item.other_types && { other_types: item.other_types }),
                        latitude: item.latitude,
                        longitude: item.longitude,
                      })
                    }
                    icon={itemIcon(item, locations)}
                    name={item.name}
                    detail={`From ${from}`}
                  />
                ))}
              </Group>
            )}

            {needle.length >= 3 && (
              <Group title="Not on the blog yet">
                {search.results.map((r) => (
                  <Choice
                    key={`${r.lat},${r.lng},${r.label}`}
                    disabled={busy}
                    onClick={() => setNewPlace(r)}
                    icon="other"
                    name={r.name}
                    detail={r.label}
                  />
                ))}
                <li className="text-sm text-slate-600">
                  <span role="status">
                    {search.searching && 'Searching the map…'}
                    {search.searched &&
                      search.results.length === 0 &&
                      'Nothing found on the map.'}
                  </span>
                </li>
              </Group>
            )}

            {needle && (
              <Group title="Just a note">
                <Choice
                  disabled={busy}
                  onClick={() => add({ name: query.trim() })}
                  icon="note"
                  name={query.trim()}
                  detail="No place attached, so nothing to rate later"
                />
              </Group>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-sm font-semibold text-slate-700">{title}</h3>
      <ul className="flex flex-col gap-2">{children}</ul>
    </section>
  )
}

function Choice({
  icon,
  name,
  detail,
  disabled,
  onClick,
}: {
  icon: IconName
  name: string
  detail: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-lg border-2 border-slate-200 px-3 py-2 text-left hover:border-ink hover:bg-mist disabled:opacity-60"
      >
        <Icon name={icon} />
        <span className="min-w-0">
          <span className="block break-words font-bold">{name}</span>
          <span className="block text-sm text-soft">{detail}</span>
        </span>
      </button>
    </li>
  )
}

/** A new place needs a type, so it has the right icon and can join the blog. */
function NewPlaceForm({
  place,
  busy,
  onBack,
  onAdd,
}: {
  place: PlaceResult
  busy: boolean
  onBack: () => void
  onAdd: (item: NewTripItem) => void
}) {
  const [name, setName] = useState(place.name)
  const [types, setTypes] = useState<CategoryId[]>([])

  function submit(e: FormEvent) {
    e.preventDefault()
    const [category, ...others] = types
    onAdd({
      name: name.trim(),
      category,
      // Left out when there are none, so saving works before the column exists.
      ...(others.length > 0 && { other_types: others }),
      latitude: place.lat,
      longitude: place.lng,
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-sm text-slate-600">
        {place.label}. It joins the blog once someone rates it.
      </p>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-slate-700">Name</span>
        <input
          required
          value={name}
          maxLength={MAX.name}
          onChange={(e) => setName(e.target.value)}
          className={field}
        />
      </label>
      <TypePicker autoFocus value={types} onChange={setTypes} />
      <div className="flex gap-2">
        <button type="submit" disabled={busy || types.length === 0} className={primaryButton}>
          Add to trip
        </button>
        <button type="button" onClick={onBack} className={secondaryButton}>
          Back
        </button>
      </div>
    </form>
  )
}
