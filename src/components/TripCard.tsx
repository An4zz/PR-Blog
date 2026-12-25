import { Link } from 'react-router-dom'
import DayStrip from './DayStrip'
import TripCover from './TripCover'
import TripPeople from './TripPeople'
import { card } from './tripStyles'
import { useLocations } from '../hooks/useLocations'
import {
  bestItems,
  daysUntil,
  isOver,
  itemEmoji,
  tripAreas,
  tripDates,
} from '../lib/trips'
import type { TripWithDetails } from '../lib/types'

/** A finished trip in the log. */
export function PastTripCard({ trip }: { trip: TripWithDetails }) {
  const { locations } = useLocations()
  const areas = tripAreas(trip, locations)

  return (
    <article className={`relative overflow-hidden transition-shadow hover:shadow-md ${card}`}>
      <TripCover trip={trip} className="h-36" />
      <div className="flex flex-col gap-3 p-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            <TripLink trip={trip} />
          </h3>
          <p className="text-sm text-slate-600">{tripDates(trip)}</p>
          {areas.length > 0 && (
            <p className="text-sm text-slate-600">{areas.slice(0, 4).join(', ')}</p>
          )}
        </div>
        {trip.summary && <p className="text-slate-700">{trip.summary}</p>}
        <DayStrip trip={trip} />
        <ul className="flex flex-col gap-1 text-sm">
          {bestItems(trip, locations, 2).map(({ item, rating }) => (
            <li key={item.id} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">
                <span aria-hidden>{itemEmoji(item, locations)}</span> {item.name}
              </span>
              <Rating value={rating} />
            </li>
          ))}
        </ul>
        <TripPeople members={trip.members} />
      </div>
    </article>
  )
}

/** A trip still being planned, or waiting to be wrapped up. */
export function UpcomingTripCard({ trip }: { trip: TripWithDetails }) {
  const started = trip.days.filter((d) =>
    trip.items.some((i) => i.day_id === d.id)
  ).length
  const ideas = trip.items.filter((i) => i.day_id === null).length

  return (
    <article
      className={`relative flex flex-col gap-4 p-4 transition-shadow hover:shadow-md md:flex-row md:items-center md:gap-8 md:p-6 ${card} border-sky-300!`}
    >
      <div className="flex items-start justify-between gap-3 md:contents">
        <div className="flex min-w-0 flex-col gap-2 md:flex-1">
          <h3 className="text-lg font-bold text-slate-900 md:text-xl">
            <TripLink trip={trip} />
          </h3>
          <p className="text-sm text-slate-600">{tripDates(trip)}</p>
          <TripPeople members={trip.members} />
        </div>
        <div className="md:order-last md:min-w-24">
          <Countdown trip={trip} />
        </div>
      </div>
      <div className="flex flex-col gap-2 md:flex-[2]">
        <DayStrip trip={trip} />
        <p className="text-sm text-slate-700">
          {started} of {trip.days.length} {trip.days.length === 1 ? 'day' : 'days'}{' '}
          started
          {ideas > 0 &&
            `, ${ideas} ${ideas === 1 ? 'idea' : 'ideas'} waiting for a day`}
        </p>
        <p className="text-sm text-slate-600">
          Only the people on this trip can see it
        </p>
      </div>
    </article>
  )
}

/** The title link, stretched so the whole card can be tapped. */
function TripLink({ trip }: { trip: TripWithDetails }) {
  return (
    <Link to={`/trips/${trip.id}`} className="after:absolute after:inset-0">
      {trip.title}
    </Link>
  )
}

function Countdown({ trip }: { trip: TripWithDetails }) {
  const days = daysUntil(trip)
  if (days === null) return null
  if (days <= 0) {
    return (
      <p className="text-right text-sm font-semibold text-sky-800 md:text-center">
        {isOver(trip) ? 'Ready to wrap up' : 'Happening now'}
      </p>
    )
  }
  return (
    <p className="text-right text-sm text-slate-600 md:text-center">
      <span className="block text-3xl font-bold leading-none text-sky-700">{days}</span>
      {days === 1 ? 'day to go' : 'days to go'}
    </p>
  )
}

export function Rating({ value }: { value: number }) {
  return (
    <span
      role="img"
      aria-label={`Rated ${value} out of 5`}
      className="whitespace-nowrap text-sm font-medium text-amber-700"
    >
      ★ {value}
    </span>
  )
}
