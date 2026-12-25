import { getCategory } from '../data/categories'
import { distanceMeters } from './geo'
import { townAt, type Town } from './regions'
import type { LocationWithStats } from './types'

/** About half an hour's drive. */
const MAX_NEARBY_MILES = 15

/** A place along with the town it's in; null when it's off the map. */
export interface MappedPlace extends LocationWithStats {
  town: Town | null
}

export function withTown(location: LocationWithStats): MappedPlace {
  return { ...location, town: townAt(location.latitude, location.longitude) }
}

/** "1 review", "2 reviews". */
export function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}

/** "Beach in Manatí". */
export function placeKind(place: MappedPlace): string {
  const { label } = getCategory(place.category)
  return place.town ? `${label} in ${place.town.name}` : label
}

export function directionsUrl(place: LocationWithStats): string {
  return (
    place.gmaps_url ||
    `https://www.google.com/maps?q=${place.latitude},${place.longitude}`
  )
}

/** The closest other places, nearest first, with the distance in miles. */
export function nearby(
  place: MappedPlace,
  places: MappedPlace[],
  limit: number
): { place: MappedPlace; miles: number }[] {
  const from = { lat: place.latitude, lng: place.longitude }
  return places
    .filter((p) => p.id !== place.id)
    .map((p) => ({
      place: p,
      miles: distanceMeters(from, { lat: p.latitude, lng: p.longitude }) / 1609.344,
    }))
    .filter((n) => n.miles < MAX_NEARBY_MILES)
    .sort((a, b) => a.miles - b.miles)
    .slice(0, limit)
}
