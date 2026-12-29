import type { CategoryId, FactId } from '../lib/types'

export interface Fact {
  id: FactId
  label: string
  /** The opposite of another fact. It can't be true too, and isn't worth filtering by. */
  not?: FactId
}

interface FactGroup {
  label: string
  facts: Fact[]
  /** The types of place it's asked about; all of them when left out. */
  types?: CategoryId[]
}

/** What kind of restaurant it is. Has its own spot on the form and the Places page. */
export const MEALS: FactGroup = {
  label: 'Meals and coffee',
  types: ['restaurant', 'bar', 'hotel', 'shop'],
  facts: [
    { id: 'breakfast', label: 'Breakfast' },
    { id: 'lunch', label: 'Lunch' },
    { id: 'dinner', label: 'Dinner' },
    { id: 'coffee', label: 'Coffee shop / bakery' },
  ],
}

const OUT_AND_ABOUT: CategoryId[] = ['beach', 'hike', 'landmark', 'shop', 'activity', 'other']

/** Everything worth knowing before setting off, in the order it's shown. */
export const FACT_GROUPS: FactGroup[] = [
  MEALS,
  {
    label: 'Water',
    types: ['beach', 'hike', 'activity', 'other'],
    // Both can be true: some beaches have a calm end and a wavy one.
    facts: [
      { id: 'calm', label: 'Calm water' },
      { id: 'waves', label: 'Waves' },
    ],
  },
  {
    label: 'Bathrooms',
    types: OUT_AND_ABOUT,
    facts: [
      { id: 'bathrooms', label: 'Bathrooms' },
      { id: 'no-bathrooms', label: 'No bathrooms', not: 'bathrooms' },
    ],
  },
  {
    label: 'Parking',
    facts: [
      { id: 'parking', label: 'Parking' },
      { id: 'no-parking', label: 'Tricky parking', not: 'parking' },
    ],
  },
  {
    label: 'Food nearby',
    types: OUT_AND_ABOUT,
    facts: [
      { id: 'food', label: 'Food nearby' },
      { id: 'no-food', label: 'No food nearby', not: 'food' },
    ],
  },
  {
    label: 'Best time to go',
    facts: [
      { id: 'early', label: 'Best early' },
      { id: 'sunset', label: 'Best at sunset' },
      { id: 'night', label: 'Best at night' },
      { id: 'weekday', label: 'Best on weekdays' },
    ],
  },
]

export const FACTS: Fact[] = FACT_GROUPS.flatMap((g) => g.facts)

/** The known facts among these ids, in the usual order. */
export function factsFrom(ids: readonly string[] | null | undefined): Fact[] {
  return FACTS.filter((f) => ids?.includes(f.id))
}

/** Turns a fact on or off. Turning one on turns off its opposite. */
export function toggleFact(ids: FactId[], fact: Fact): FactId[] {
  if (ids.includes(fact.id)) return ids.filter((id) => id !== fact.id)
  const opposites = FACTS.filter((f) => f.not === fact.id || f.id === fact.not)
  return [...ids.filter((id) => !opposites.some((o) => o.id === id)), fact.id]
}

/** What to ask about a place of these types, plus anything already answered. */
export function factGroupsFor(types: CategoryId[], ids: FactId[]): FactGroup[] {
  return FACT_GROUPS.filter(
    (g) =>
      !g.types ||
      g.types.some((t) => types.includes(t)) ||
      g.facts.some((f) => ids.includes(f.id))
  )
}
