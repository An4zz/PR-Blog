import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getRegion, getTown, getTownMap, mainTown, type RegionId } from '../lib/regions'
import { typesOf } from '../data/categories'
import { factsFrom } from '../data/facts'
import { isCalled } from '../lib/names'
import type { CategoryId, FactId, LocationWithStats, SortKey } from '../lib/types'

const DEFAULT_SORT: SortKey = 'region'

export interface Filters {
  category: CategoryId | null
  /** Everything a place must have. */
  facts: FactId[]
  minRating: number
  /** The highest price to show, from 1 to 5; 0 for any. */
  maxPrice: number
  sort: SortKey
  q: string
  /** Only the viewer's "Want to go" list. */
  want: boolean
  /** The part of the island being looked at, if any. */
  region: RegionId | null
  town: string | null
  /** The part of town, in towns that have a map of their own. */
  hood: string | null
  /** Whether the street map is showing instead of the island. */
  street: boolean
  /** The place picked out on the street map, by id. */
  place: string | null
}

/**
 * What the Places page is showing, kept in the URL so that it can be shared and
 * survives going to a place and back.
 * Example: ?region=north&town=Manatí&cat=beach&sort=rating_desc
 */
export function useFilters() {
  const [params, setParams] = useSearchParams()

  const filters = useMemo<Filters>(() => {
    const region = getRegion(params.get('region'))
    const town = getTown(params.get('town')) ?? mainTown(region)
    return {
      category: (params.get('cat')?.split(',')[0] || null) as CategoryId | null,
      facts: factsFrom(params.get('facts')?.split(',')).map((f) => f.id),
      minRating: Number(params.get('minRating') ?? '0'),
      maxPrice: Number(params.get('maxPrice') ?? '0'),
      sort: (params.get('sort') as SortKey) ?? DEFAULT_SORT,
      q: params.get('q') ?? '',
      want: params.has('want'),
      region: town?.region ?? region?.id ?? null,
      town: town?.name ?? null,
      hood: getTownMap(town?.name) ? params.get('hood') : null,
      street: params.has('street'),
      place: params.get('place'),
    }
  }, [params])

  const update = useCallback(
    (next: Partial<Filters>) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          const put = (key: string, value: string | null | undefined) =>
            value ? p.set(key, value) : p.delete(key)
          if ('category' in next) put('cat', next.category)
          if (next.facts) put('facts', next.facts.join(','))
          if (next.minRating !== undefined)
            put('minRating', next.minRating > 0 ? String(next.minRating) : null)
          if (next.maxPrice !== undefined)
            put('maxPrice', next.maxPrice > 0 ? String(next.maxPrice) : null)
          if (next.sort !== undefined)
            put('sort', next.sort === DEFAULT_SORT ? null : next.sort)
          if (next.q !== undefined) put('q', next.q.trim() ? next.q : null)
          if ('want' in next) put('want', next.want ? '1' : null)
          if ('region' in next) put('region', next.region)
          if ('town' in next) put('town', next.town)
          // A new region or town leaves the old part of town behind.
          if (['region', 'town', 'hood'].some((key) => key in next))
            put('hood', next.hood)
          if ('street' in next) put('street', next.street ? '1' : null)
          // Anything else that moves the map lets go of the place.
          if (['region', 'town', 'street', 'place'].some((key) => key in next))
            put('place', next.place)
          return p
        },
        { replace: true }
      )
    },
    [setParams]
  )

  return { filters, update }
}

/** The places that match the type, facts, rating, price and search, in the chosen order.
 *  Search covers names and the text of reviews; rating uses the average. */
export function applyFilters<T extends LocationWithStats>(
  locations: T[],
  {
    category,
    facts,
    minRating,
    maxPrice,
    sort,
    q,
  }: Pick<Filters, 'category' | 'facts' | 'minRating' | 'maxPrice' | 'sort' | 'q'>
): T[] {
  const needle = q.trim().toLowerCase()
  const matching = locations.filter(
    (l) =>
      (!category || typesOf(l).includes(category)) &&
      facts.every((f) => l.facts?.includes(f)) &&
      l.avgRating >= minRating &&
      (!maxPrice || (l.price !== null && l.price <= maxPrice)) &&
      (!needle ||
        isCalled(l, needle) ||
        l.posts.some((p) => (p.notes ?? '').toLowerCase().includes(needle)))
  )

  switch (sort) {
    // Places without a review have no rating, so they go last.
    case 'rating_asc':
      return matching.sort((a, b) => (a.avgRating || 6) - (b.avgRating || 6))
    // Places without a price go last, and the best come first within a price.
    case 'price_asc':
      return matching.sort(
        (a, b) => (a.price ?? 6) - (b.price ?? 6) || b.avgRating - a.avgRating
      )
    case 'price_desc':
      return matching.sort(
        (a, b) => (b.price ?? 0) - (a.price ?? 0) || b.avgRating - a.avgRating
      )
    case 'newest':
      return matching.sort((a, b) => b.created_at.localeCompare(a.created_at))
    case 'oldest':
      return matching.sort((a, b) => a.created_at.localeCompare(b.created_at))
    case 'name':
      return matching.sort((a, b) => a.name.localeCompare(b.name))
    // Best first within each region too.
    default:
      return matching.sort((a, b) => b.avgRating - a.avgRating)
  }
}
