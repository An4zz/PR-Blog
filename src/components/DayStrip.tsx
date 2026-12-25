import Icon from './Icon'
import { useLocations } from '../hooks/useLocations'
import { addDays, dayHighlights } from '../lib/trips'
import type { TripWithDetails } from '../lib/types'

/** A small calendar: one box per day with an icon for what it holds. */
export default function DayStrip({ trip }: { trip: TripWithDetails }) {
  const { locations } = useLocations()
  if (trip.days.length === 0) return null

  return (
    <ol
      aria-label="Day by day"
      className="grid gap-1"
      style={{
        gridTemplateColumns: `repeat(${Math.min(trip.days.length, 7)}, minmax(0, 1fr))`,
      }}
    >
      {dayHighlights(trip, locations).map((day, i) => (
        <li
          key={trip.days[i].id}
          className={`flex min-h-12 flex-col items-center rounded-lg border-2 py-1 ${
            day ? 'border-sun bg-sun' : 'border-dashed border-slate-300 bg-white'
          }`}
        >
          <span className="text-xs font-semibold">
            {trip.start_date
              ? addDays(trip.start_date, i).toLocaleDateString('en-US', {
                  weekday: 'short',
                })
              : `Day ${i + 1}`}
          </span>
          {day && (
            <span className="mt-0.5">
              <Icon name={day.icon} size={20} />
            </span>
          )}
          <span className="sr-only">{day ? day.name : 'nothing planned'}</span>
        </li>
      ))}
    </ol>
  )
}
