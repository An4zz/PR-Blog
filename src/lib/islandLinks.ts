import type { IslandPlace } from '../data/islandPlaces'

/** Its Google Maps page, which has ratings and hours. */
export const islandGoogleUrl = ({ name, address }: IslandPlace): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${address}`)}`

/** The add screen with this place filled in. It's all in the address, to outlast logging in. */
export const islandAddPath = ({ name, lat, lng }: IslandPlace): string =>
  `/add?${new URLSearchParams({ name, at: `${lat},${lng}` })}`
