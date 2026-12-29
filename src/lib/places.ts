import { typeLabel } from '../data/categories'
import { distanceMeters } from './geo'
import { mapsLink } from './mapsLink'
import { hoodAt, townAt, type Hood, type Town } from './regions'
import type { LocationWithStats } from './types'
import { webLink } from './webLink'

/** About half an hour's drive. */
const MAX_NEARBY_MILES = 15

/** A place along with the town it's in; null when it's off the map. */
export interface MappedPlace extends LocationWithStats {
  town: Town | null
  /** The part of town, in towns that have a map of their own. */
  hood: Hood | null
}

export function withTown(location: LocationWithStats): MappedPlace {
  const { latitude, longitude } = location
  const town = townAt(latitude, longitude)
  return { ...location, town, hood: hoodAt(town, latitude, longitude) }
}

/** "1 review", "2 reviews". */
export function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}

/** "Beach in Manatí", or "Stay and Restaurant in Condado" in towns with a map. */
export function placeKind(place: MappedPlace): string {
  const label = typeLabel(place)
  const area = place.hood ?? place.town
  return area ? `${label} in ${area.name}` : label
}

export function directionsUrl(place: LocationWithStats): string {
  return webLink(place.gmaps_url ?? '') ?? mapsLink(place)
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
