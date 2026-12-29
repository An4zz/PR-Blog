import { PICKS, type Pick } from '../data/picks'
import { plain } from './names'
import { getTown, getTownMap, hoodAt, townAt, TOWNS, unproject } from './regions'

export interface Point {
  lat: number
  lng: number
}

/** A town, or a part of San Juan, to look in. */
export interface Area {
  name: string
  center: Point
  isHood: boolean
}

const areaOf = (at: { name: string; x: number; y: number }, isHood: boolean): Area => {
  const [lat, lng] = unproject([at.x, at.y])
  return { name: at.name, center: { lat, lng }, isHood }
}

export const HOODS: Area[] = getTownMap('San Juan')!.hoods.map((h) => areaOf(h, true))
export const TOWN_AREAS: Area[] = TOWNS.map((t) => areaOf(t, false)).sort((a, b) =>
  a.name.localeCompare(b.name)
)
const AREAS = [...HOODS, ...TOWN_AREAS]

export const getArea = (name: string | null) => AREAS.find((a) => a.name === name)

export function isIn({ name, isHood }: Area, lat: number, lng: number): boolean {
  const town = townAt(lat, lng)
  if (!isHood) return town?.name === name
  return town === getTown('San Juan') && hoodAt(town, lat, lng)?.name === name
}

/** The page of places like this, in an area or near the viewer. */
export function findPath(pick: Pick | null, area: Area | null): string {
  const params = new URLSearchParams()
  if (pick) params.set('what', pick.id)
  if (area) params.set('in', area.name)
  return params.size > 0 ? `/find?${params}` : '/find'
}

export const findLabel = (pick: Pick, area: Area | null) =>
  area ? `${pick.label} in ${area.name}` : `${pick.label} near me`

const FILLER = new Set(
  'a an any at best by close cerca de en for good here in me my near nearby new now open some the to around'.split(' ')
)
const OTHER_NAMES: Record<string, string> = { 'viejo san juan': 'old san juan' }

function areaCalled(typed: string): Area | undefined {
  const name = OTHER_NAMES[typed] ?? typed
  return (
    AREAS.find((a) => plain(a.name) === name) ??
    // Part way through typing it.
    (name.length >= 3 ? AREAS.find((a) => plain(a.name).startsWith(name)) : undefined)
  )
}

/** Reads a search such as "coffee in Rincón" or "Condado beaches"; null for any other. */
export function readSearch(typed: string): { pick: Pick; area: Area | null } | null {
  const words = plain(typed).match(/[\p{L}\p{N}]+/gu) ?? []
  // The longest run of words first, so that "coffee shop" isn't left with "shop".
  for (let length = Math.min(2, words.length); length > 0; length--) {
    for (let i = 0; i + length <= words.length; i++) {
      const phrase = words.slice(i, i + length).join(' ')
      const pick = PICKS.find((p) => p.words.test(phrase))
      if (!pick) continue
      const rest = [...words.slice(0, i), ...words.slice(i + length)]
        .filter((w) => !FILLER.has(w))
        .join(' ')
      const area = rest ? areaCalled(rest) : null
      if (area !== undefined) return { pick, area }
    }
  }
  return null
}
