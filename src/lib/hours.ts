import { formatTime } from './times'
import type { OpenTimes, PlaceHours } from './types'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/** The days in the order they're shown, as numbers from Sunday's 0. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0]
export const dayName = (day: number): string => DAYS[day]

const DAY = 24 * 60
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
/** How long it stays open. The same time twice means all day. */
const lengthOf = ({ open, close }: OpenTimes) =>
  (minutesOf(close) - minutesOf(open) + DAY) % DAY || DAY

const isTimes = (t: Partial<OpenTimes> | null): t is OpenTimes =>
  Array.isArray(t?.days) &&
  t.days.length > 0 &&
  t.days.every((d) => WEEK.includes(d)) &&
  [t.open, t.close].every((time) => typeof time === 'string' && TIME.test(time))

/** The hours as saved, without anything that doesn't make sense. */
export function readHours(saved: PlaceHours | null | undefined): PlaceHours | null {
  const times = Array.isArray(saved?.times) ? saved.times.filter(isTimes) : []
  const note = typeof saved?.note === 'string' ? saved.note : null
  const checked = /^\d{4}-\d\d-\d\d$/.test(saved?.checked ?? '') ? saved!.checked : null
  return times.length > 0 || note ? { times, note, checked } : null
}

/** What's wrong with hours that are being typed in, if anything. */
export function hoursProblem(times: OpenTimes[]): string | null {
  if (times.some((t) => t.days.length === 0)) return 'Pick the days for each set of hours.'
  if (!times.every(isTimes)) return 'Add an opening and a closing time to each set of hours.'
  return null
}

function timesText(times: OpenTimes[]): string {
  if (times.length === 0) return 'Closed'
  return times
    .map((t) =>
      lengthOf(t) === DAY
        ? 'Open 24 hours'
        : `${clock(t.open)} to ${clock(t.close)}`
    )
    .join(', ')
}

const clock = (time: string) => (time === '00:00' ? 'midnight' : formatTime(time))

/** The week from Monday, with days in a row that have the same hours together. */
export function weekRows({ times }: PlaceHours): { days: string; hours: string }[] {
  const rows: { days: number[]; hours: string }[] = []
  for (const day of WEEK) {
    const hours = timesText(
      times
        .filter((t) => t.days.includes(day))
        .sort((a, b) => a.open.localeCompare(b.open))
    )
    const last = rows.at(-1)
    if (last?.hours === hours) last.days.push(day)
    else rows.push({ days: [day], hours })
  }
  return rows.map(({ days, hours }) => ({
    days:
      days.length === 7
        ? 'Every day'
        : days.length === 1
          ? dayName(days[0])
          : `${dayName(days[0])} ${days.length === 2 ? 'and' : 'to'} ${dayName(days.at(-1)!)}`,
    hours,
  }))
}

const islandClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Puerto_Rico',
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Whether it's open, going by the clock in Puerto Rico wherever the reader is. */
export function openStatus(
  { times }: PlaceHours,
  now: Date
): { open: boolean; text: string } | null {
  if (times.length === 0) return null
  const part = Object.fromEntries(
    islandClock.formatToParts(now).map((p) => [p.type, p.value])
  )
  const today = DAYS.indexOf(part.weekday)
  const minute = Number(part.hour) * 60 + Number(part.minute)
  /** Every set of hours last week, this week and next, in minutes from now. */
  const spans = times.flatMap((t) =>
    t.days.flatMap((day) => {
      const start = ((day - today + 7) % 7) * DAY + minutesOf(t.open) - minute
      return [start - 7 * DAY, start, start + 7 * DAY].map((from) => ({
        from,
        to: from + lengthOf(t),
        time: t,
        day,
      }))
    })
  )

  let last = spans.find((s) => s.from <= 0 && s.to > 0)
  if (last) {
    // Hours that carry straight on, such as past midnight, count as one stretch.
    for (let after: typeof last | undefined = last; after && last.to < 7 * DAY; ) {
      last = after
      const to: number = last.to
      after = spans.find((s) => s.from <= to && s.to > to)
    }
    if (last.to >= 7 * DAY) return { open: true, text: 'Open 24 hours' }
    const daysOn = Math.floor((minute + last.to) / DAY)
    const day = last.to > DAY ? ` ${dayName((today + daysOn) % 7)}` : ''
    return { open: true, text: `Open until${day} ${clock(last.time.close)}` }
  }

  const next = spans.filter((s) => s.from > 0).sort((a, b) => a.from - b.from)[0]
  const daysAway = Math.floor((minute + next.from) / DAY)
  const day = daysAway === 0 ? '' : daysAway === 1 ? ' tomorrow' : ` ${dayName(next.day)}`
  return { open: false, text: `Closed now, opens${day} at ${clock(next.time.open)}` }
}

/** Today in Puerto Rico as YYYY-MM-DD. */
export const islandToday = (): string =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'America/Puerto_Rico' })
