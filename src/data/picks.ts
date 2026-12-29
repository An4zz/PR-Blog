import type { IconName } from '../lib/icons'
import type { FactId, LocationWithStats } from '../lib/types'
import { typesOf } from './categories'
import type { IslandPlace } from './islandPlaces'

/** Something to look for with one tap on the Places page. */
export interface Pick {
  id: string
  label: string
  icon: IconName
  /** What people type for it, in lower case without accents. */
  words: RegExp
  /** Whether a place on the blog is one. */
  has: (place: LocationWithStats) => boolean
  /** Whether a place from the island list is one. */
  hasIsland: (place: Omit<IslandPlace, 'address' | 'phone'>) => boolean
}

const hasFact = (fact: FactId) => (place: LocationWithStats) =>
  Boolean(place.facts?.includes(fact))

const isSitDown: Pick['hasIsland'] = (p) => p.category === 'restaurant' && !p.knownFor

export const PICKS: Pick[] = [
  {
    id: 'coffee',
    label: 'Coffee',
    icon: 'coffee',
    words: /^(coffees?|coffee (shops?|places?)|cafes?|baker(y|ies)|panaderias?|espresso)$/,
    has: hasFact('coffee'),
    hasIsland: (p) => p.knownFor === 'coffee',
  },
  {
    id: 'breakfast',
    label: 'Breakfast',
    icon: 'egg',
    words: /^(breakfasts?|brunch|desayunos?)$/,
    has: hasFact('breakfast'),
    hasIsland: (p) => p.knownFor === 'breakfast',
  },
  {
    id: 'lunch',
    label: 'Lunch',
    icon: 'restaurant',
    words: /^(lunch|almuerzos?|restaurants?|restaurantes?|food)$/,
    has: hasFact('lunch'),
    hasIsland: isSitDown,
  },
  {
    id: 'beach',
    label: 'Beach',
    icon: 'beach',
    words: /^(beach|beaches|playas?)$/,
    has: (p) => typesOf(p).includes('beach'),
    hasIsland: (p) => p.category === 'beach',
  },
  {
    id: 'dinner',
    label: 'Dinner',
    icon: 'moon',
    words: /^(dinners?|cenas?)$/,
    has: hasFact('dinner'),
    hasIsland: isSitDown,
  },
  {
    id: 'drinks',
    label: 'Drinks',
    icon: 'bar',
    words: /^(drinks?|bars?|cocktails?|nightlife|tragos)$/,
    has: (p) => typesOf(p).includes('bar'),
    hasIsland: (p) => p.category === 'bar',
  },
  {
    id: 'hike',
    label: 'Hike',
    icon: 'hike',
    words: /^(hikes?|hiking|trails?|waterfalls?|nature)$/,
    has: (p) => typesOf(p).includes('hike'),
    hasIsland: (p) => p.category === 'hike',
  },
]

export const getPick = (id: string | null) => PICKS.find((p) => p.id === id)
