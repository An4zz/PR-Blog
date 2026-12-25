import type { CategoryId } from '../lib/types'

export interface Category {
  id: CategoryId
  label: string
}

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
  return CATEGORY_MAP[id] ?? CATEGORY_MAP.other
}
