import { WEEK } from './hours'
import type { OpenTimes, PlaceHours } from './types'

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const DAY = `(?:${DAYS.join('|')}|PH)`
const SPAN = `${DAY}(?:\\s*-\\s*${DAY})?`
const TIMES = '\\d{1,2}:\\d\\d\\s*-\\s*\\d{1,2}:\\d\\d'
/** Days, if any, then their times: "Mo-Fr,Su 08:00-12:00,13:00-17:00" or "Su off". */
const RULE = new RegExp(
  `\\s*(?:(${SPAN}(?:\\s*,\\s*${SPAN})*)\\s*:?\\s*)?(${TIMES}(?:\\s*,\\s*${TIMES})*|off|closed)\\s*([;,]|$)`,
  'y'
)

/** The days in "Mo-We,Fr". Public holidays aren't kept, so they're left out. */
function daysIn(text: string | undefined): number[] {
  if (!text) return WEEK
  return text.split(',').flatMap((span) => {
    const [from, to = from] = span.split('-').map((d) => DAYS.indexOf(d.trim()))
    if (from < 0 || to < 0) return []
    return Array.from({ length: ((to - from + 7) % 7) + 1 }, (_, i) => (from + i) % 7)
  })
}

/** "8:00" as "08:00", with 24:00 and later as times the next day. Null if it isn't a time. */
function timeOf(text: string): string | null {
  const [hour, minute] = text.trim().split(':').map(Number)
  if (hour > 30 || minute > 59) return null
  return [hour % 24, minute].map((n) => String(n).padStart(2, '0')).join(':')
}

/**
 * Reads OpenStreetMap's opening_hours, such as "Tu-Fr 11:30-23:30; Sa 18:00-23:30".
 * Null when any of it is something the site can't show, such as seasons, since half
 * of a place's hours would be wrong.
 */
export function readOsmHours(text: string | null | undefined): PlaceHours | null {
  const source = text?.trim().replace(/^24\/7$/, '00:00-24:00').replace(/;\s*$/, '')
  if (!source) return null
  /** Each day's times, such as "08:00-17:00". */
  const week = new Map<number, string[]>()
  let adds = false
  RULE.lastIndex = 0
  while (RULE.lastIndex < source.length) {
    const rule = RULE.exec(source)
    if (!rule) return null
    const [, dayText, timeText, separator] = rule
    const spans: string[] = []
    if (/\d/.test(timeText)) {
      for (const span of timeText.split(',')) {
        const [open, close] = span.split('-').map(timeOf)
        if (!open || !close) return null
        spans.push(`${open}-${close}`)
      }
    }
    for (const day of daysIn(dayText)) {
      // After a semicolon a day starts over, and after a comma it gets more times.
      week.set(day, [...(adds ? (week.get(day) ?? []) : []), ...spans])
    }
    adds = separator === ','
  }

  const sets = new Map<string, OpenTimes>()
  for (const day of WEEK) {
    for (const span of new Set(week.get(day))) {
      const [open, close] = span.split('-')
      const set = sets.get(span) ?? { days: [], open, close }
      set.days.push(day)
      sets.set(span, set)
    }
  }
  return sets.size > 0 ? { times: [...sets.values()], note: null, checked: null } : null
}

/** "+1 787 555 0100" as "787-555-0100"; null for anything else. */
export function readPhone(text: string | null | undefined): string | null {
  const digits = text?.split(';')[0].replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')
  return digits?.length === 10
    ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
    : null
}
