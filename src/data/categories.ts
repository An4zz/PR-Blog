import type { CategoryId, Location } from '../lib/types'

export interface Category {
  id: CategoryId
  label: string
}

/** A new one also has to be added to the lists in supabase/setup.sql. */
export const CATEGORIES: Category[] = [
  { id: 'beach', label: 'Beach' },
  { id: 'restaurant', label: 'Restaurant' },
  { id: 'bar', label: 'Bar / Nightlife' },
  { id: 'hike', label: 'Hike / Nature' },
  { id: 'landmark', label: 'Landmark' },
  { id: 'hotel', label: 'Stay' },
  { id: 'shop', label: 'Shop' },
  { id: 'activity', label: 'Activity' },
  { id: 'other', label: 'Other' },
]

const CATEGORY_MAP: Record<CategoryId, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, Category>

export function getCategory(id: CategoryId): Category {
  return Object.hasOwn(CATEGORY_MAP, id) ? CATEGORY_MAP[id] : CATEGORY_MAP.other
}

/** Everything a place is, main type first. */
export function typesOf(place: Pick<Location, 'category' | 'other_types'>): CategoryId[] {
  return [...new Set([place.category, ...(place.other_types ?? [])])]
}

const list = new Intl.ListFormat('en-GB') // No comma before "and".

/** "Stay and Restaurant". */
export function typeLabel(place: Pick<Location, 'category' | 'other_types'>): string {
  return list.format(typesOf(place).map((id) => getCategory(id).label))
}
