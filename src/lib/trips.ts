import { areaFor } from './areas'
import type { IconName } from './icons'
import type {
  CategoryId,
  LocationWithStats,
  NewTripItem,
  Post,
  TripItem,
  TripWithDetails,
} from './types'
import type { Viewer } from './permissions'

/** The organizer: can invite, finish and delete the trip. */
export function isOrganizer(trip: TripWithDetails, viewer: Viewer): boolean {
  return viewer.userId !== null && trip.owner_id === viewer.userId
}

/** On the trip, and so allowed to edit it. */
export function isMember(trip: TripWithDetails, viewer: Viewer): boolean {
  return (
    isOrganizer(trip, viewer) ||
    (viewer.userId !== null && trip.members.some((m) => m.user_id === viewer.userId))
  )
}

// Dates -----------------------------------------------------------------------
// Trip dates are plain calendar days, so they are always handled in local time.

/** The date `offset` days after a YYYY-MM-DD date. */
export function addDays(date: string, offset: number): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d + offset)
}

function startOfToday(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** Whole days from today to the given date; negative once it has passed. */
export function daysFromToday(date: Date): number {
  // Rounded because days are 23 or 25 hours long when the clocks change.
  return Math.round((date.getTime() - startOfToday().getTime()) / 86_400_000)
}

/** "Mar 13 to 18, 2027", spelling out the month and year only when they change. */
export function formatDates(startDate: string | null, dayCount: number): string {
  if (!startDate) return 'Dates not set'
  const start = addDays(startDate, 0)
  const end = addDays(startDate, Math.max(0, dayCount - 1))
  const monthDay = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const sameYear = start.getFullYear() === end.getFullYear()
  if (start.getTime() === end.getTime()) {
    return `${monthDay(start)}, ${start.getFullYear()}`
  }
  const from = sameYear ? monthDay(start) : `${monthDay(start)}, ${start.getFullYear()}`
  const to =
    sameYear && start.getMonth() === end.getMonth() ? end.getDate() : monthDay(end)
  return `${from} to ${to}, ${end.getFullYear()}`
}

export function tripDates(trip: TripWithDetails): string {
  return formatDates(trip.start_date, trip.days.length)
}

/** "Sat, Mar 13" for a day of the trip, or null when the dates aren't set. */
export function dayDate(trip: TripWithDetails, index: number): string | null {
  if (!trip.start_date) return null
  return shortDate(addDays(trip.start_date, index))
}

/** "Sat, Mar 13" */
export function shortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

/** "Day 2, Sun, Mar 14: Rincón beaches", or null for something without a day. */
export function dayLabel(trip: TripWithDetails, dayId: string | null): string | null {
  const index = trip.days.findIndex((d) => d.id === dayId)
  if (index === -1) return null
  const when = [`Day ${index + 1}`, dayDate(trip, index)].filter(Boolean).join(', ')
  const { title } = trip.days[index]
  return title ? `${when}: ${title}` : when
}

/** Days until the trip starts, or null when the dates aren't set. */
export function daysUntil(trip: TripWithDetails): number | null {
  return trip.start_date ? daysFromToday(addDays(trip.start_date, 0)) : null
}

/** Whether the last day has passed. */
export function isOver(trip: TripWithDetails): boolean {
  return (
    trip.start_date !== null &&
    daysFromToday(addDays(trip.start_date, trip.days.length)) <= 0
  )
}

// Items -----------------------------------------------------------------------

/** A place (on the blog or new) rather than a plain note, so it can be rated. */
export function isPlace(item: TripItem): boolean {
  return item.location_id !== null || item.latitude !== null
}

export function locationOf(
  item: TripItem,
  locations: LocationWithStats[]
): LocationWithStats | undefined {
  return item.location_id === null
    ? undefined
    : locations.find((l) => l.id === item.location_id)
}

function categoryOf(item: TripItem, locations: LocationWithStats[]): CategoryId | null {
  return locationOf(item, locations)?.category ?? item.category
}

export function itemIcon(item: TripItem, locations: LocationWithStats[]): IconName {
  if (!isPlace(item)) return item.reservation ? 'ticket' : 'note'
  return categoryOf(item, locations) ?? 'other'
}

/** Reviews written for this item, one per person. */
export function itemReviews(item: TripItem, locations: LocationWithStats[]): Post[] {
  return (
    locationOf(item, locations)?.posts.filter((p) => p.trip_item_id === item.id) ?? []
  )
}

/** The group's average rating for this item, or null when nobody rated it. */
export function itemRating(
  item: TripItem,
  locations: LocationWithStats[]
): number | null {
  const reviews = itemReviews(item, locations)
  if (reviews.length === 0) return null
  const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
  return Math.round(avg * 10) / 10
}

/** What a finished trip did, or everything placed on a day while planning. */
function shownItems(trip: TripWithDetails): TripItem[] {
  return trip.items.filter((i) =>
    trip.status === 'finished' ? i.done : i.day_id !== null
  )
}

export interface TripPlace {
  item: TripItem
  category: CategoryId
  latitude: number
  longitude: number
}

/** Everything to pin on the trip's map: what was done, or the whole plan. */
export function tripPlaces(
  trip: TripWithDetails,
  locations: LocationWithStats[]
): TripPlace[] {
  return trip.items.flatMap((item) => {
    const { latitude, longitude } = locationOf(item, locations) ?? item
    if (latitude === null || longitude === null) return []
    if (trip.status === 'finished' && !item.done) return []
    const category = categoryOf(item, locations) ?? 'other'
    return [{ item, category, latitude, longitude }]
  })
}

/**
 * The places of a trip, ready to plan again. What was done (or planned) keeps its
 * day; anything missed becomes an idea. Notes belong to the old trip, so they stay.
 */
export function itemsToCopy(
  trip: TripWithDetails
): { dayIndex: number; item: NewTripItem }[] {
  return trip.items.filter(isPlace).map((i) => ({
    dayIndex:
      trip.status === 'finished' && !i.done
        ? -1
        : trip.days.findIndex((d) => d.id === i.day_id),
    item: {
      name: i.name,
      ...(i.time_of_day && { time_of_day: i.time_of_day }),
      location_id: i.location_id,
      category: i.category,
      ...(i.other_types && { other_types: i.other_types }),
      latitude: i.latitude,
      longitude: i.longitude,
    },
  }))
}

/** The towns a trip visits, in day order. */
export function tripAreas(
  trip: TripWithDetails,
  locations: LocationWithStats[]
): string[] {
  const dayOrder = new Map(trip.days.map((d, i) => [d.id, i]))
  const areas = shownItems(trip)
    .sort(
      (a, b) =>
        (dayOrder.get(a.day_id ?? '') ?? Infinity) -
          (dayOrder.get(b.day_id ?? '') ?? Infinity) || 0
    )
    .map((item) => {
      const place = locationOf(item, locations) ?? item
      return place.latitude !== null && place.longitude !== null
        ? areaFor(place.latitude, place.longitude)
        : null
    })
  return [...new Set(areas.filter((a) => a !== null))]
}

/** One entry per day: the icon and name of its first place, or null if empty. */
export function dayHighlights(
  trip: TripWithDetails,
  locations: LocationWithStats[]
): ({ icon: IconName; name: string } | null)[] {
  const items = shownItems(trip)
  return trip.days.map((day) => {
    const today = items.filter((i) => i.day_id === day.id)
    const main = today.find(isPlace) ?? today[0]
    return main ? { icon: itemIcon(main, locations), name: main.name } : null
  })
}

/** The best-rated items of a trip, highest first. */
export function bestItems(
  trip: TripWithDetails,
  locations: LocationWithStats[],
  limit: number
): { item: TripItem; rating: number }[] {
  return trip.items
    .flatMap((item) => {
      const rating = itemRating(item, locations)
      return rating === null ? [] : [{ item, rating }]
    })
    .sort((a, b) => b.rating - a.rating)
    .slice(0, limit)
}

/** Every photo from the trip's reviews, best-rated places first. */
export function tripPhotos(
  trip: TripWithDetails,
  locations: LocationWithStats[]
): string[] {
  return bestItems(trip, locations, Infinity).flatMap(({ item }) =>
    itemReviews(item, locations).flatMap((r) => r.photo_urls)
  )
}

/** The chosen cover, or a photo from the best-rated place. */
export function coverPhoto(
  trip: TripWithDetails,
  locations: LocationWithStats[]
): string | null {
  return trip.cover_photo_url ?? tripPhotos(trip, locations)[0] ?? null
}
