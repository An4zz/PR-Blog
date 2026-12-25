import { isCalled } from './names'
import type { LocationWithStats } from './types'

/** Great-circle distance between two lat/lng points, in meters. */
export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000 // earth radius in meters
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Distance under which a new place is treated as a possible duplicate. */
const DUPLICATE_RADIUS_M = 200

/** Places already on the blog that a new one might be: nearby or name-match. */
export function findDuplicates(
  locations: LocationWithStats[],
  /** Everything the new place is called. */
  names: string[],
  coords: { lat: number; lng: number } | null
): LocationWithStats[] {
  const needles = names.filter((n) => n.trim().length >= 3)
  return locations
    .filter((l) => {
      const near =
        coords &&
        distanceMeters(coords, { lat: l.latitude, lng: l.longitude }) <
          DUPLICATE_RADIUS_M
      const nameMatch = needles.some((n) => isCalled(l, n))
      return near || nameMatch
    })
    .slice(0, 5)
}
