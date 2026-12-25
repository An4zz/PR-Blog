/** What a Google Maps or Google Search link says about a place. */
export interface GoogleLink {
  name: string | null
  /** Street and town, when the link carries them. Phone share links do. */
  address: string | null
  /** The place's own pin. Desktop links have one, phone share links don't. */
  pin: { lat: number; lng: number } | null
  /**
   * Whether you can book a stay there: Google adds a number of guests to those
   * links. Null for links too short to say.
   */
  isStay: boolean | null
}

const COORDS = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/
const SHORT_LINK =
  /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|share\.google|g\.co\/kgs)\/[\w-]+/i

/** The first web address in pasted text; sharing can add the name around it. */
export function findUrl(text: string): string | null {
  const url = text.match(/https?:\/\/[^\s<>"]+/i)?.[0]
  if (url) return url.replace(/^http:/i, 'https:')
  const bare = text.trim()
  return /^(maps\.app\.goo\.gl|goo\.gl\/maps|share\.google|g\.co\/kgs|(www\.|maps\.)?google\.[a-z.]+)\/\S+$/i.test(bare)
    ? `https://${bare}`
    : null
}

/** Short links say nothing until they are opened, which a browser can't do. */
export function isShortLink(url: string): boolean {
  return SHORT_LINK.test(url)
}

function decode(part: string): string {
  const spaced = part.replace(/\+/g, ' ')
  try {
    return decodeURIComponent(spaced)
  } catch {
    return spaced
  }
}

/** Read a full Google link, or return null if it isn't a link to one place. */
export function parseGoogleLink(link: string): GoogleLink | null {
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return null
  }
  if (!/(^|\.)google\.(com?\.)?[a-z]{2,3}$/i.test(url.hostname)) return null

  // Google can put a cookie notice in front of the real page.
  const next = url.searchParams.get('continue')
  if (url.hostname.startsWith('consent.') && next) return parseGoogleLink(next)

  const path = url.pathname
  if (path.startsWith('/maps/dir')) return null
  const onMaps = path.startsWith('/maps') || url.hostname.startsWith('maps.')
  if (!onMaps && path !== '/search') return null

  const inPath = path.match(/^\/maps\/(?:place|search)\/([^/@][^/]*)/)?.[1]
  const text = (
    inPath
      ? decode(inPath)
      : (url.searchParams.get('q') ?? url.searchParams.get('query') ?? '')
  ).trim()

  const marked = link.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
  const typed = text.match(COORDS)
  const at = marked ?? typed
  const pin = at ? { lat: Number(at[1]), lng: Number(at[2]) } : null

  const isStay = marked && /!5m\d+!4m\d+!1i\d/.test(link)

  // A dropped pin has coordinates, such as 18°28'01.9"N 66°07'02.7"W, for a name.
  const hasName = text && !typed && !/^\d+°/.test(text) && !text.startsWith('place_id:')
  if (!hasName) return pin && { name: null, address: null, pin, isStay }

  const comma = text.indexOf(',')
  return {
    name: (comma < 0 ? text : text.slice(0, comma)).trim(),
    address: comma < 0 ? null : text.slice(comma + 1).trim() || null,
    pin,
    isStay,
  }
}
