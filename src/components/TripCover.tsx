import Icon from './Icon'
import SmallPhoto from './SmallPhoto'
import { useLocations } from '../hooks/useLocations'
import { coverPhoto, dayHighlights } from '../lib/trips'
import type { TripWithDetails } from '../lib/types'

/** The trip's cover photo, or its day icons until there is one. */
export default function TripCover({
  trip,
  big = false,
  className,
}: {
  trip: TripWithDetails
  /** It fills the width of the page, so it needs the full photo. */
  big?: boolean
  className: string
}) {
  const { locations } = useLocations()
  const photo = coverPhoto(trip, locations)
  if (photo) {
    const look = `w-full object-cover ${className}`
    return big ? (
      <img src={photo} alt="" className={look} />
    ) : (
      <SmallPhoto url={photo} className={look} />
    )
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
