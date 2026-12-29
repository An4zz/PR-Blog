import { distanceMeters } from '../lib/geo'
import { findUrl, isShortLink, parseGoogleLink } from '../lib/googleLink'
import { guessType } from '../lib/placeType'
import { plain } from '../lib/names'
import { readOsmHours, readPhone } from '../lib/osmHours'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import type { CategoryId, PlaceHours } from '../lib/types'

/** What could be worked out about a place from its Google link or a suggestion. */
export interface GooglePlace {
  /** The link itself, without anything that was pasted around it. Empty for a suggestion. */
  url: string
  name: string | null
  category: CategoryId | null
  address: string | null
  coords: { lat: number; lng: number } | null
  /** The pin is a best guess, so it needs a look. */
  approximate: boolean
  website: string | null
  hours: PlaceHours | null
  phone: string | null
  /** OpenStreetMap couldn't be reached, so trying again may find more. */
  incomplete: boolean
}

export interface Point {
  lat: number
  lng: number
}

/** A search result from Nominatim, OpenStreetMap's place lookup. */
export interface OsmPlace {
  lat: string
  lon: string
  name: string
  category: string
  type: string
  place_rank: number
  address?: Record<string, string>
  extratags?: Record<string, string> | null
}

/** From this rank on, a Nominatim result is a street or something on one. */
const STREET_RANK = 26
/** Left, top, right, bottom of Puerto Rico with its islands. */
export const PUERTO_RICO = '-68,18.7,-65.1,17.8'

/** Nominatim allows one request a second. */
const GAP_MS = 1100
let nextRequestAt = 0

export async function searchOsm(params: Record<string, string>): Promise<OsmPlace[]> {
  const wait = nextRequestAt - Date.now()
  nextRequestAt = Math.max(Date.now(), nextRequestAt) + GAP_MS
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))

  const query = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    extratags: '1',
    limit: '10',
    ...params,
  })
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${query}`, {
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Place lookup failed (${res.status})`)
  return res.json()
}

export const pointOf = (p: OsmPlace): Point => ({ lat: Number(p.lat), lng: Number(p.lon) })

/** Words too common to tell two places apart. */
const COMMON_WORDS = new Set(
  'the a and la el los las de del y at in restaurant restaurante bar grill cafe beach playa balneario hotel puerto rico pr'.split(' ')
)

/** Words that say what a place is, not which one it is. */
const KIND_WORDS = new Set(
  'inn resort hostel guest house villa villas tavern pub lounge bakery coffee shop pizza pizzeria kitchen cocina company co tours surf spa'.split(' ')
)

const allWords = (text: string): string[] => plain(text).match(/[a-z0-9]+/g) ?? []

function keyWords(name: string): string[] {
  const words = allWords(name)
  const telling = words.filter((w) => !COMMON_WORDS.has(w))
  return telling.length ? telling : words
}

/** Whether one list of words is all in the other. */
function overlaps(a: string[], b: string[]): boolean {
  const [short, long] = a.length < b.length ? [a, b] : [b, a]
  return short.length > 0 && short.every((w) => long.includes(w))
}

/** The name's telling words, without the town that Google names often end with. */
function withoutTown(name: string, place: OsmPlace): string[] {
  const { city, town, village, municipality, county } = place.address ?? {}
  const townWords = allWords([city, town, village, municipality, county].join(' '))
  return keyWords(name).filter((w) => !townWords.includes(w))
}

/** Whether a search result goes by the name in the link. */
function isNamed(place: OsmPlace, name: string): boolean {
  const words = keyWords(place.name)
  if (overlaps(keyWords(name), words)) return true
  // "Tamboo Rincon" is Tamboo, but "Rincon Inn" isn't just any inn in Rincón.
  const rest = withoutTown(name, place)
  return rest.some((w) => !KIND_WORDS.has(w)) && overlaps(rest, words)
}

const isLodging = (p: OsmPlace) => guessType([`${p.category}=${p.type}`], '') === 'hotel'

/** Find an address on the map, dropping its first parts until one is known. */
async function locateAddress(
  address: string
): Promise<{ point: Point; exact: boolean } | null> {
  const parts = address.split(',').map((p) => p.trim())
  // The last two parts are only a postcode or country.
  const tries = [address, parts.slice(1).join(', ')].filter(
    (q, i) => i === 0 || parts.length > 2 && q
  )
  for (const q of tries) {
    const [hit] = await searchOsm({ q, limit: '1' })
    if (hit) {
      return {
        point: pointOf(hit),
        exact: q === address && hit.place_rank >= STREET_RANK,
      }
    }
  }
  return null
}

/** The place called `name`, closest to `near` when that is known. */
async function findByName(
  name: string,
  near: Point | null,
  radius: number,
  stay: boolean | null
): Promise<OsmPlace | null> {
  const deg = radius / 100_000
  const viewbox = near
    ? [near.lng - deg, near.lat + deg, near.lng + deg, near.lat - deg].join(',')
    : PUERTO_RICO
  // Google names can carry extras: "Marmalade Restaurant & Wine Bar | San Juan".
  const shorter = keyWords(name.split(/ [-–|&(]|\(/)[0]).join(' ')
  const queries = [name, ...(shorter && shorter !== plain(name) ? [shorter] : [])]

  for (const q of queries) {
    const found = (await searchOsm({ q, viewbox, bounded: '1' })).filter(
      (p) =>
        isNamed(p, name) &&
        !(p.category === 'highway' && !/^(path|footway|track|steps)$/.test(p.type)) &&
        !/^(parking|bus_stop)$/.test(p.type)
    )
    if (!found.length) continue
    // A hotel and its bar can share a name and a spot. Unless the link rules it
    // out, take the hotel: the bar usually has a longer name of its own.
    const stays = stay === false ? [] : found.filter(isLodging)
    const likely = stays.length ? stays : found
    if (near) {
      const distance = (p: OsmPlace) => distanceMeters(near, pointOf(p))
      return likely.sort((a, b) => distance(a) - distance(b))[0]
    }
    // Nothing says which one is meant if the matches are in different areas.
    const first = pointOf(found[0])
    return found.every((p) => distanceMeters(first, pointOf(p)) < 2000)
      ? likely[0]
      : null
  }
  return null
}

function websiteOf(place: OsmPlace | null): string | null {
  const site = place?.extratags?.website ?? place?.extratags?.['contact:website']
  return site && /^https?:\/\//i.test(site) ? site : null
}

function contactOf(place: OsmPlace | null): Pick<GooglePlace, 'hours' | 'phone'> {
  const tags = place?.extratags
  return {
    hours: readOsmHours(tags?.opening_hours),
    phone: readPhone(tags?.phone ?? tags?.['contact:phone']),
  }
}

/** The hours and phone number OpenStreetMap has for a place, if it has any. */
export async function lookUpContact(
  name: string,
  at: Point
): Promise<Pick<GooglePlace, 'hours' | 'phone'>> {
  return contactOf(await findByName(name, at, 500, null))
}

function addressOf(place: OsmPlace | null): string | null {
  const a = place?.address
  if (!a) return null
  const street = [a.house_number, a.road].filter(Boolean).join(' ')
  const town = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county
  return [street, town, a.state].filter(Boolean).join(', ') || null
}

/** Open a short link. Only the database can: Google blocks it in the browser. */
async function expand(url: string): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error('Short Google links need the database, which isn’t set up here.')
  }
  const { data, error } = await supabase.rpc('expand_google_link', { link: url })
  if (error) throw error
  return data as string
}

/**
 * Work out a place's details from a pasted Google link. The link gives the name
 * and either the address or the pin; OpenStreetMap fills in the rest for free.
 * `knownAs` is what the person calls it, tried when Google's name finds nothing.
 */
export async function lookUpGooglePlace(
  pasted: string,
  knownAs = ''
): Promise<GooglePlace> {
  const url = findUrl(pasted)
  if (!url) throw new Error('That doesn’t look like a link. Copy it from Share in Google.')

  const link = parseGoogleLink(isShortLink(url) ? await expand(url) : url)
  if (!link) {
    throw new Error('That link isn’t for a single place. Open the place in Google, tap Share and copy the link.')
  }

  const { name, pin } = link
  let match: OsmPlace | null = null
  let street: Point | null = null
  let guessed = false
  let incomplete = false
  try {
    const area = !pin && link.address ? await locateAddress(link.address) : null
    // Without a house number it could be anywhere along a long road.
    if (area?.exact && /^\d/.test(link.address ?? '')) street = area.point
    const near = pin ?? area?.point ?? null
    const radius = pin ? 1000 : area?.exact ? 2000 : 15_000
    if (name) {
      match = await findByName(name, near, radius, link.isStay)
      // Rural addresses are vague, so settle for the only one on the island.
      if (!match && area && !street) {
        match = await findByName(name, null, 0, link.isStay)
        guessed = match !== null
      }
    }
    // Only close by: a family name could be the real name of somewhere else.
    if (!match && near && knownAs && plain(knownAs) !== plain(name ?? '')) {
      match = await findByName(knownAs, near, Math.min(radius, 2000), link.isStay)
    }
  } catch {
    // The lookup is a bonus: keep what the link itself said.
    incomplete = true
  }

  const tags = match
    ? [
        `${match.category}=${match.type}`,
        ...Object.entries(match.extratags ?? {}).map(([k, v]) => `${k}=${v}`),
      ]
    : []
  return {
    url,
    name,
    category: link.isStay
      ? 'hotel'
      : guessType(tags.slice(0, 1), '') ?? guessType(tags, name ?? ''),
    address: link.address ?? addressOf(match),
    coords: pin ?? (match ? pointOf(match) : street),
    approximate: !pin && (match ? guessed : street !== null),
    website: websiteOf(match),
    ...contactOf(match),
    incomplete,
  }
}
