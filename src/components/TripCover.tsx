import Icon from './Icon'
import { useLocations } from '../hooks/useLocations'
import { coverPhoto, dayHighlights } from '../lib/trips'
import type { TripWithDetails } from '../lib/types'

/** The trip's cover photo, or its day icons until there is one. */
export default function TripCover({
  trip,
  className,
}: {
  trip: TripWithDetails
  className: string
}) {
  const { locations } = useLocations()
  const photo = coverPhoto(trip, locations)
  if (photo) {
    return <img src={photo} alt="" className={`w-full object-cover ${className}`} />
  }

  const icons = [
    ...new Set(dayHighlights(trip, locations).flatMap((d) => (d ? [d.icon] : []))),
  ]
  return (
    <div
      aria-hidden
      className={`flex w-full items-center justify-center gap-4 bg-sun text-ink ${className}`}
    >
      {(icons.length > 0 ? icons.slice(0, 4) : (['trip'] as const)).map((icon) => (
        <Icon key={icon} name={icon} size={44} />
      ))}
    </div>
  )
}
