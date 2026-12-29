import { distanceMeters } from '../lib/geo'
import { plain } from '../lib/names'
import { townAt } from '../lib/regions'
import type { CategoryId, LocationWithStats } from '../lib/types'

/** A place in public/island-places.json, which scripts/update-places.py makes. */
export interface IslandPlace {
  name: string
  category: CategoryId
  address: string
  lat: number
  lng: number
  website: string | null
  knownFor: KnownFor | null
  phone: string | null
}

/** What some places to eat are known for. Coffee includes bakeries. */
type KnownFor = 'coffee' | 'breakfast' | 'fast food'

type Row = [
  name: string,
  category: CategoryId,
  street: string,
  town: string,
  lat: number,
  lng: number,
  website: string,
  knownFor?: KnownFor | '',
  phone?: string,
]

/** The list, best-known places first, with names ready to compare. */
export type IslandPlaces = { row: Row; name: string; town: string }[]

const MAX_RESULTS = 6

/** Words for the same thing, so "Crash Boat Beach" finds "Playa Crash Boat". */
const SAME_WORDS = [
  ['beach', 'playa', 'balneario'],
  ['falls', 'waterfall', 'cascada', 'salto'],
  ['cave', 'cueva'],
  ['lighthouse', 'faro'],
  ['river', 'rio'],
  ['airport', 'aeropuerto'],
  ['museum', 'museo'],
]

let loading: Promise<IslandPlaces> | null = null

export function loadIslandPlaces(): Promise<IslandPlaces> {
  loading ??= fetch(`${import.meta.env.BASE_URL}island-places.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`The list of places didn't load (${res.status})`)
      return res.json() as Promise<Row[]>
    })
    .then((rows) =>
      rows.map((row) => ({ row, name: plain(row[0]), town: plain(row[3]) }))
    )
    .catch((error) => {
      // Try again next time.
      loading = null
      throw error
    })
  return loading
}

const wordsOf = (text: string) =>
  text.replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) ?? []
const countWords = (text: string) => wordsOf(text).length

/** A test for text (already `plain`) with a word starting with each typed one. */
export function wordTest(typed: string): (text: string) => boolean {
  const tests = wordsOf(plain(typed)).map((word) => {
    const options = SAME_WORDS.find((same) => same.includes(word)) ?? [word]
    return new RegExp(`(?<![\\p{L}\\p{N}])(${options.join('|')})`, 'u')
  })
  return (text) => {
    const bare = text.replace(/['’]/g, '')
    return tests.length > 0 && tests.every((test) => test.test(bare))
  }
}

/** The places that go by what was typed, which can include the town. */
export function matchPlaces(
  places: IslandPlaces,
  typed: string,
  keep: (place: IslandPlace) => boolean
): IslandPlace[] {
  const needle = plain(typed)
  const matches = wordTest(typed)
  const length = countWords(needle)
  /** The whole name, then its start, then any part, then with the town's name. */
  const groups: IslandPlaces[] = [[], [], [], []]
  for (const place of places) {
    if (matches(place.name)) {
      const isWhole = countWords(place.name) === length
      groups[isWhole ? 0 : place.name.startsWith(needle) ? 1 : 2].push(place)
    } else if (place.town !== needle && matches(`${place.name} ${place.town}`)) {
      groups[3].push(place)
    }
  }
  const results: IslandPlace[] = []
  for (const { row } of groups.flat()) {
    const place = toPlace(row)
    if (keep(place)) results.push(place)
    if (results.length === MAX_RESULTS) break
  }
  return results
}

export function toPlace(row: Row): IslandPlace {
  const [name, category, street, town, lat, lng, website, knownFor, phone] = row
  const inTown = town || townAt(lat, lng)?.name
  const hasTown = !inTown || plain(street).includes(plain(inTown))
  const hasState = hasTown && /\b(pr|puerto rico)$/i.test(street)
  const parts = [street, !hasTown && inTown, !hasState && 'PR']
  return {
    name,
    category,
    address: parts.filter(Boolean).join(', '),
    lat,
    lng,
    website: website || null,
    knownFor: knownFor || null,
    phone: phone || null,
  }
}

/** Whether a place from the island list is one that's on the site already. */
export function isSamePlace(place: LocationWithStats, result: IslandPlace): boolean {
  const [a, b] = [plain(place.name), plain(result.name)]
  return (
    (a.includes(b) || b.includes(a)) &&
    distanceMeters({ lat: place.latitude, lng: place.longitude }, result) < 1000
  )
}
