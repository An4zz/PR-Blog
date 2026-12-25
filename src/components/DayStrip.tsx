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
          className={`flex min-h-12 flex-col items-center rounded-lg border py-1 ${
            day
              ? 'border-slate-100 bg-slate-100'
              : 'border-dashed border-slate-400 bg-white'
          }`}
        >
          <span className="text-xs text-slate-600">
            {trip.start_date
              ? addDays(trip.start_date, i).toLocaleDateString('en-US', {
                  weekday: 'short',
                })
              : `Day ${i + 1}`}
          </span>
          {day && (
            <span aria-hidden className="text-lg leading-tight">
              {day.emoji}
            </span>
          )}
          <span className="sr-only">{day ? day.name : 'nothing planned'}</span>
        </li>
      ))}
    </ol>
  )
}
