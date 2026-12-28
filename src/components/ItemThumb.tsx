import Icon from './Icon'
import SmallPhoto from './SmallPhoto'
import { useLocations } from '../hooks/useLocations'
import { itemIcon, locationOf } from '../lib/trips'
import type { TripItem } from '../lib/types'

/** A small square for something on a trip: its photo, or an icon of what it is. */
export default function ItemThumb({ item }: { item: TripItem }) {
  const { locations } = useLocations()
  const photo = locationOf(item, locations)?.photos[0]
  if (photo) {
    return (
      <SmallPhoto
        url={photo}
        className="h-13 w-13 shrink-0 rounded-md object-cover"
      />
    )
  }
  return (
    <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-md bg-ink text-white">
      <Icon name={itemIcon(item, locations)} size={26} />
    </span>
  )
}
