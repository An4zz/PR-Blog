import { Link } from 'react-router-dom'
import DayStrip from './DayStrip'
import Icon from './Icon'
import TripCover from './TripCover'
import TripPeople from './TripPeople'
import { card } from './tripStyles'
import { useLocations } from '../hooks/useLocations'
import {
  bestItems,
  daysUntil,
  isOver,
  itemIcon,
  tripAreas,
  tripDates,
} from '../lib/trips'
import type { TripWithDetails } from '../lib/types'

/** A finished trip in the log. */
export function PastTripCard({ trip }: { trip: TripWithDetails }) {
  const { locations } = useLocations()
  const areas = tripAreas(trip, locations)

  return (
    <article
      className={`relative overflow-hidden transition-colors hover:bg-mist ${card}`}
    >
      <TripCover trip={trip} className="h-36" />
      <div className="flex flex-col gap-3 p-4">
        <div>
          <h3 className="font-display text-2xl leading-tight">
            <TripLink trip={trip} />
          </h3>
          <p className="font-semibold">{tripDates(trip)}</p>
          {areas.length > 0 && (
            <p className="text-soft">{areas.slice(0, 4).join(', ')}</p>
          )}
        </div>
        {trip.summary && <p>{trip.summary}</p>}
        <DayStrip trip={trip} />
        <ul className="flex flex-col gap-1">
          {bestItems(trip, locations, 2).map(({ item, rating }) => (
            <li key={item.id} className="flex justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <Icon name={itemIcon(item, locations)} size={18} />
                <span className="truncate">{item.name}</span>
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
      className={`relative flex flex-col gap-4 p-4 transition-colors hover:bg-mist md:flex-row md:items-center md:gap-8 md:p-6 ${card}`}
    >
      <div className="flex items-start justify-between gap-3 md:contents">
        <div className="flex min-w-0 flex-col gap-2 md:flex-1">
          <h3 className="font-display text-2xl leading-tight md:text-3xl">
            <TripLink trip={trip} />
          </h3>
          <p className="font-semibold">{tripDates(trip)}</p>
          <TripPeople members={trip.members} />
        </div>
        <div className="md:order-last md:min-w-24">
          <Countdown trip={trip} />
        </div>
      </div>
      <div className="flex flex-col gap-2 md:flex-[2]">
        <DayStrip trip={trip} />
        <p className="font-semibold">
          {started} of {trip.days.length} {trip.days.length === 1 ? 'day' : 'days'}{' '}
          started
          {ideas > 0 &&
            `, ${ideas} ${ideas === 1 ? 'idea' : 'ideas'} waiting for a day`}
        </p>
        <p className="text-soft">Only the people on this trip can see it</p>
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
      <p className="rounded-full bg-sun px-4 py-2 text-center font-bold">
        {isOver(trip) ? 'Ready to wrap up' : 'Happening now'}
      </p>
    )
  }
  return <SunCount days={days} className="h-24 w-24 text-sm [&>span]:text-4xl" />
}

/** The days left, on a sun. */
export function SunCount({ days, className }: { days: number; className: string }) {
  return (
    <p
      className={`flex shrink-0 flex-col items-center justify-center rounded-full bg-sun font-bold leading-none ${className}`}
    >
      <span className="font-display leading-none">{days}</span>
      {days === 1 ? 'day to go' : 'days to go'}
    </p>
  )
}

export function Rating({ value }: { value: number }) {
  return (
    <span
      role="img"
      aria-label={`Rated ${value} out of 5`}
      className="whitespace-nowrap font-bold"
    >
      ★ {value}
    </span>
  )
}
