import { addDays } from './trips'
import { plain } from './names'
import type { TripWithDetails } from './types'

/** What could be read from a pasted confirmation. Null means not found. */
export interface ParsedReservation {
  name: string | null
  /** YYYY-MM-DD */
  date: string | null
  /** HH:MM */
  time: string | null
  partySize: number | null
  code: string | null
  url: string | null
}

/** YYYY-MM-DD for a local date. */
export function isoDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** The date of each day of a trip, or nothing when the dates aren't set. */
export function tripDayDates(trip: TripWithDetails): string[] {
  const { start_date, days } = trip
  return start_date ? days.map((_, i) => isoDate(addDays(start_date, i))) : []
}

// Dates -----------------------------------------------------------------------

const MONTHS =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?' +
  '|enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre'
/** By first three letters, English and Spanish. */
const MONTH_NUMBERS: Record<string, number> = {
  jan: 1, ene: 1, feb: 2, mar: 3, apr: 4, abr: 4, may: 5, jun: 6, jul: 7,
  aug: 8, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dec: 12, dic: 12,
}
const YEAR = String.raw`(?:,?\s+(?:de\s+|del\s+)?(20\d\d)\b)?`
const MONTH_FIRST = new RegExp(
  String.raw`\b(${MONTHS})\b\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?!:)${YEAR}`, 'gi')
const DAY_FIRST = new RegExp(
  String.raw`\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:de\s+|of\s+)?(${MONTHS})\b\.?${YEAR}`, 'gi')
const ISO = /\b(20\d\d)-(\d\d)-(\d\d)(?!\d)/g
/** Month first, as in the US and on both Resy and OpenTable there. */
const SLASHES = /\b(\d{1,2})\/(\d{1,2})\/(20\d\d|\d\d)\b/g

interface FoundDate {
  date: string
  start: number
  end: number
}

/** The date as YYYY-MM-DD, or null for one that doesn't exist, like Feb 30. */
function toDate(year: number, month: number, day: number): string | null {
  const date = new Date(year, month - 1, day)
  return date.getMonth() === month - 1 && date.getDate() === day ? isoDate(date) : null
}

/** Without a year, it's the one that lands on the trip, or else the next one. */
function guessDate(month: number, day: number, onTrip: string[]): string | null {
  const now = new Date()
  const years = [
    ...onTrip.map((d) => Number(d.slice(0, 4))),
    now.getFullYear(),
    now.getFullYear() + 1,
  ]
  const dates = years.map((y) => toDate(y, month, day)).filter((d) => d !== null)
  return (
    dates.find((d) => onTrip.includes(d)) ??
    dates.find((d) => d >= isoDate(now)) ??
    null
  )
}

function findDates(text: string, onTrip: string[]): FoundDate[] {
  const found: FoundDate[] = []
  const add = (m: RegExpExecArray, year: string | undefined, month: number, day: string) => {
    const date = year
      ? toDate(Number(year) % 100 + 2000, month, Number(day))
      : guessDate(month, Number(day), onTrip)
    if (date) found.push({ date, start: m.index, end: m.index + m[0].length })
  }
  const monthNumber = (name: string) => MONTH_NUMBERS[name.slice(0, 3).toLowerCase()]
  for (const m of text.matchAll(MONTH_FIRST)) add(m, m[3], monthNumber(m[1]), m[2])
  for (const m of text.matchAll(DAY_FIRST)) add(m, m[3], monthNumber(m[2]), m[1])
  for (const m of text.matchAll(ISO)) add(m, m[1], Number(m[2]), m[3])
  for (const m of text.matchAll(SLASHES)) add(m, m[3], Number(m[1]), m[2])
  return found.sort((a, b) => a.start - b.start)
}

/**
 * The date of the booking itself. Emails mention others too, such as when the
 * email was sent or the last day to cancel.
 */
function bestDate(text: string, onTrip: string[]): FoundDate | null {
  let best: { score: number; found: FoundDate } | null = null
  for (const found of findDates(text, onTrip)) {
    const lineStart = text.lastIndexOf('\n', found.start - 1) + 1
    const lineEnd = (text.indexOf('\n', found.end) + 1 || text.length + 1) - 1
    const before = text.slice(lineStart, found.start).split(/[.!?]\s/).at(-1) ?? ''
    const after = text.slice(found.end, lineEnd)
    let score = 0
    if (onTrip.includes(found.date)) score += 4
    if (findTimes(text.slice(found.end, found.end + 40)).length > 0) score += 2
    if (/^\W*(date|sent|fecha|enviado)\s*:/i.test(before)) score -= 1
    if (/cancel|before|until|deadline|antes|hasta/i.test(before)) score -= 3
    if (/\bwrote:|escribió:/i.test(after)) score -= 3
    if (!best || score > best.score) best = { score, found }
  }
  return best?.found ?? null
}

// Times -----------------------------------------------------------------------

const TIME_12 = /\b(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*([ap])\.?\s?m\b/gi
const TIME_24 = /(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g

function findTimes(text: string): { time: string; at: number }[] {
  const twelve = [...text.matchAll(TIME_12)].map((m) => {
    const hour = (Number(m[1]) % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)
    return { time: `${String(hour).padStart(2, '0')}:${m[2] ?? '00'}`, at: m.index }
  })
  if (twelve.length > 0) return twelve
  return [...text.matchAll(TIME_24)].map((m) => ({
    time: `${m[1].padStart(2, '0')}:${m[2]}`,
    at: m.index,
  }))
}

/** The time written right after the date, or else the closest one to it. */
function timeFor(text: string, date: FoundDate | null): string | null {
  const times = findTimes(text)
  if (!date) return times[0]?.time ?? null
  const distance = (at: number) =>
    at >= date.end ? at - date.end : (date.start - at) * 2
  return times.sort((a, b) => distance(a.at) - distance(b.at))[0]?.time ?? null
}

// Party size and code ---------------------------------------------------------

const NUMBER_WORDS = [
  'one|uno|una', 'two|dos', 'three|tres', 'four|cuatro', 'five|cinco',
  'six|seis', 'seven|siete', 'eight|ocho', 'nine|nueve', 'ten|diez',
]
const COUNT = String.raw`(\d{1,2}|${NUMBER_WORDS.join('|')})\b(?![:/]\d)`
const PARTY = [
  new RegExp(String.raw`\b(?:party(?:\s+size)?|table|mesa|grupo)\s*(?:of|for|para|de|:)\s*${COUNT}(?!\s*[ap]\.?m)`, 'i'),
  new RegExp(String.raw`\b${COUNT}\s+(?:people|persons?|guests?|diners?|adults?|personas?|comensales)\b`, 'i'),
  new RegExp(String.raw`\b(?:guests|people|personas|party size)\s*:?\s+${COUNT}(?!\s*[ap]\.?m)`, 'i'),
]

function findPartySize(text: string): number | null {
  for (const pattern of PARTY) {
    const word = text.match(pattern)?.[1].toLowerCase()
    if (!word) continue
    const size =
      Number(word) || NUMBER_WORDS.findIndex((w) => w.split('|').includes(word)) + 1
    if (size > 0) return size
  }
  return null
}

const CODE =
  /\b(?:confirmation|confirmación|reservation|reservación|reserva|booking|reference)(?:\s+(?:is|es))?\s*(#|:|(?:number|no\.|code|id|número|código)\b\s*(?:is\b|es\b)?)\s*[:#]*\s*([a-z0-9][a-z0-9-]{3,24})\b(?![/:@.]\w)/gi

function findCode(text: string): string | null {
  for (const [, , code] of text.matchAll(CODE)) {
    const isDate = /^20\d\d-\d\d-\d\d$/.test(code)
    if (/\d/.test(code) && !isDate) return code
  }
  return null
}

// Links -----------------------------------------------------------------------

const BOOKING_SITE =
  /(^|\.)(resy\.com|opentable\.[a-z.]+|exploretock\.com|sevenrooms\.com|yelp\.com|tablein\.com)$/i

/** A web address that is safe to open, or null. */
export function webLink(text: string): string | null {
  const typed = text.trim()
  if (!typed || /\s/.test(typed)) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`)
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

function findLink(text: string): string | null {
  const links = (text.match(/https?:\/\/[^\s<>"]+/gi) ?? [])
    .map((l) => webLink(l.replace(/[.,;:!?)\]]+$/, '')))
    .filter((l) => l !== null)
    .filter((l) => !/unsubscribe|privacy|terms|maps\.|cancel/i.test(l))
  const booking = links.filter((l) => BOOKING_SITE.test(new URL(l).hostname))
  return (
    booking.find((l) => /reserv|booking|confirm|manage|view/i.test(new URL(l).pathname)) ??
    booking.find((l) => new URL(l).pathname.length > 1) ??
    // A lone link is the booking, wherever it goes.
    (links.length === 1 ? links[0] : null)
  )
}

/**
 * The booking link inside copied email content. Its buttons, such as "View
 * reservation", lose their links in the plain text.
 */
export function linkFromHtml(html: string): string | null {
  const anchors = [
    ...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('a[href]'),
  ].flatMap((a) => {
    const url = webLink(a.getAttribute('href') ?? '')
    return url ? [{ url, label: a.textContent.trim() }] : []
  })
  return (
    anchors.find(
      ({ label }) =>
        label.length < 60 &&
        /\b(view|manage|modify|change|edit|see|ver|modificar)\b/i.test(label) &&
        /reserv|booking|detail/i.test(label)
    ) ??
    anchors.find(({ label }) => /^(manage|modify|change|edit|modificar)$/i.test(label))
  )?.url ?? null
}

/** Pages on Resy and OpenTable carry the restaurant, and often the date and size. */
function readLink(link: string): Partial<ParsedReservation> {
  const url = new URL(link)
  if (!BOOKING_SITE.test(url.hostname)) return {}
  const query = (...names: string[]) =>
    names.map((n) => url.searchParams.get(n)).find((v) => v) ?? ''
  const when = query('dateTime', 'datetime', 'date')
  const size = Number(query('seats', 'covers', 'partySize', 'party_size'))
  const slug = url.pathname.match(/\/(?:venues|r)\/([a-z][a-z\d-]+)/i)?.[1]
  return {
    name:
      slug?.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') ??
      null,
    date: when.match(/^20\d\d-\d\d-\d\d/)?.[0] ?? null,
    time: when.match(/T(\d\d:\d\d)/)?.[1] ?? null,
    partySize: Number.isInteger(size) && size > 0 && size < 100 ? size : null,
  }
}

// Name ------------------------------------------------------------------------

const NAME_AFTER = [
  /\b(?:restaurant|restaurante)[ \t]*:[ \t]*(\S[^\n]*)/i,
  /\b(?:reservation|booking|booked|table|reservación|reserva|mesa)\b[^\n]{0,60}?\s(?:at|en)\s+(?!\d{1,2}(?:[:.]\d\d)?\s*[ap]\.?\s?m)(?!\d{1,2}:\d\d)([^\n]+)/i,
]
/** Where the name ends when the sentence carries on. */
const NAME_END =
  /\s+(?:is|has|was|are|on|for|at|from|with|está|ha|para|el|a las)\s|\s+(?:is|está)$|[!|,;(]|\.(?:\s|$)|\s[-–—•·]\s/
/** Lines around the details that are never the restaurant. */
const NOT_NAME =
  /reserv|confirm|booking|booked|party|table|mesa|guest|thank|gracias|hello|^hi\b|^hola\b|you.?re|https?:|@|people|personas|^(?:from|to|date|sent|subject|time|when|details)\b|opentable|^resy$/i

function findName(text: string, date: FoundDate | null): string | null {
  for (const pattern of NAME_AFTER) {
    const name = text.match(pattern)?.[1].split(NAME_END)[0].trim()
    if (name && name.length <= 80 && !/^(us|our|the restaurant|your|this)\b/i.test(name))
      return name
  }
  // Often the name is on its own line just above the date.
  const above = text.slice(0, date?.start ?? 0).split('\n').slice(0, -1)
  return (
    above
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(-3)
      .reverse()
      .find(
        (l) =>
          /\p{L}{2}/u.test(l) &&
          l.length <= 50 &&
          !NOT_NAME.test(l) &&
          findTimes(l).length === 0
      ) ?? null
  )
}

/** The longest of the known names that is written in the text. */
function findKnown(text: string, known: string[]): string | null {
  const words = (s: string) => ` ${plain(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
  const haystack = words(text)
  return (
    known
      .filter((name) => name.length >= 4 && haystack.includes(words(name)))
      .sort((a, b) => b.length - a.length)[0] ?? null
  )
}

/**
 * Read a confirmation email, text message or booking link. `onTrip` are the
 * trip's dates, and `known` the names of places it could be for.
 */
export function parseReservation(
  pasted: string,
  onTrip: string[],
  known: string[]
): ParsedReservation {
  const text = pasted
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    // Invisible characters that emails use as padding.
    .replace(/\p{Cf}|\u034f/gu, '')
    .replace(/\r\n?/g, '\n')
  const url = findLink(text)
  const linked = url ? readLink(url) : {}
  // Numbers inside links aren't times, dates or codes.
  const words = text.replace(/https?:\/\/\S+/gi, ' ')
  const date = bestDate(words, onTrip)
  return {
    name:
      findName(words, date) ?? findKnown(words, known) ?? linked.name ?? null,
    date: date?.date ?? linked.date ?? null,
    time: timeFor(words, date) ?? linked.time ?? null,
    partySize: findPartySize(words) ?? linked.partySize ?? null,
    code: findCode(words),
    url,
  }
}
