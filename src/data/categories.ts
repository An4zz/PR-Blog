import type { CategoryId } from '../lib/types'

export interface Category {
  id: CategoryId
  label: string
  emoji: string
  /** Marker / badge color (hex). White text sits on it, so keep contrast at 4.5:1 or more. */
  color: string
}

export const CATEGORIES: Category[] = [
  { id: 'beach', label: 'Beach', emoji: '🏖️', color: '#0369a1' },
  { id: 'restaurant', label: 'Restaurant', emoji: '🍽️', color: '#dc2626' },
  { id: 'bar', label: 'Bar / Nightlife', emoji: '🍹', color: '#a21caf' },
  { id: 'hike', label: 'Hike / Nature', emoji: '🥾', color: '#15803d' },
  { id: 'landmark', label: 'Landmark', emoji: '🏛️', color: '#a16207' },
  { id: 'hotel', label: 'Stay', emoji: '🏨', color: '#7c3aed' },
  { id: 'shop', label: 'Shop', emoji: '🛍️', color: '#db2777' },
  { id: 'activity', label: 'Activity', emoji: '🤿', color: '#b45309' },
  { id: 'other', label: 'Other', emoji: '📍', color: '#64748b' },
]

const CATEGORY_MAP: Record<CategoryId, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, Category>

export function getCategory(id: CategoryId): Category {
  return CATEGORY_MAP[id] ?? CATEGORY_MAP.other
}
