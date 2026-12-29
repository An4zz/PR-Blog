import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AddMissingPlace from '../components/AddMissingPlace'
import ErrorNote from '../components/ErrorNote'
import FactToggle from '../components/FactToggle'
import Icon from '../components/Icon'
import IslandMap from '../components/IslandMap'
import PlaceCard from '../components/PlaceCard'
import QuickPicks, { SearchShortcut } from '../components/QuickPicks'
import StreetMap from '../components/StreetMap'
import TileStrip from '../components/TileStrip'
import { primaryButton, secondaryButton, textButton } from '../components/tripStyles'
import { CATEGORIES } from '../data/categories'
import { FACTS, MEALS, toggleFact } from '../data/facts'
import { applyFilters, useFilters } from '../hooks/useFilters'
import { addPlacePath, useMissingPlace } from '../hooks/useMissingPlace'
import { useLocations } from '../hooks/useLocations'
import { useSavedPlaces } from '../hooks/useSavedPlaces'
import { usePageTitle } from '../hooks/usePageTitle'
import { findPath, readSearch } from '../lib/find'
import { count, withTown, type MappedPlace } from '../lib/places'
import {
  getRegion,
  getTown,
  getTownMap,
  hoodOutline,
  regionCorners,
  REGIONS,
  type RegionId,
} from '../lib/regions'
import type { CategoryId, SortKey } from '../lib/types'

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'region', label: 'Region' },
  { value: 'rating_desc', label: 'Highest rated' },
  { value: 'rating_asc', label: 'Lowest rated' },
  { value: 'price_asc', label: 'Lowest price' },
  { value: 'price_desc', label: 'Highest price' },
  { value: 'name', label: 'A to Z' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
]

/** The home page: the island on top, and the places on it below. */
export default function Places() {
  const navigate = useNavigate()
  usePageTitle('Places')
  const { locations, loading: placesLoading, error } = useLocations()
  const saved = useSavedPlaces()
  const { isSaved } = saved
  const { filters, update } = useFilters()
  // A link to the list opens all places for someone who doesn't have one.
  const want = filters.want && saved.ready
  const loading = placesLoading || (filters.want && saved.loading)
  const [hover, setHover] = useState<MappedPlace | null>(null)
  const mapButton = useRef<HTMLButtonElement>(null)
  const regionBar = useRef<HTMLDivElement>(null)
  const map = useRef<HTMLElement>(null)
  // Counts taps on "Show on map", so that repeating one opens the place again.
  const [visits, setVisits] = useState(0)

  // On a phone the region buttons scroll sideways, so keep the chosen one in view.
  useEffect(() => {
    const bar = regionBar.current
    const chosen = bar?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (bar && filters.region === null) bar.scrollLeft = 0
    else if (bar && chosen)
      bar.scrollLeft = chosen.offsetLeft - (bar.clientWidth - chosen.offsetWidth) / 2
  }, [filters.region])

  useEffect(() => {
    if (visits === 0) return
    map.current?.focus({ preventScroll: true })
    map.current?.scrollIntoView({ behavior: scrollBehavior() })
  }, [visits])

  const { category, facts, minRating, maxPrice, sort, q, street } = filters
  const region = getRegion(filters.region)
  const town = getTown(filters.town)
  const hoods = getTownMap(town?.name)?.hoods
  const hood = hoods?.find((h) => h.name === filters.hood)

  const mapped = useMemo(() => locations.map(withTown), [locations])
  const matching = useMemo(
    () =>
      applyFilters(want ? mapped.filter((p) => isSaved(p.id)) : mapped, {
        category,
        facts,
        minRating,
        maxPrice,
        sort,
        q,
      }),
    [mapped, want, isSaved, category, facts, minRating, maxPrice, sort, q]
  )
  const shown = matching.filter(
    (p) =>
      (!region || p.town?.region === region.id) &&
      (!town || p.town?.name === town.name) &&
      (!hood || p.hood?.name === hood.name)
  )

  // Offer to add what was searched for when no place goes by that name.
  const unknown = useMissingPlace(q)
  const search = readSearch(q)
  const missing = search ? null : unknown

  const picked = street ? shown.find((p) => p.id === filters.place) : undefined

  // Every town with a place, so the menu doesn't shift as filters change.
  const towns = [
    ...new Set([
      ...mapped.flatMap((p) => p.town?.name ?? []),
      ...(town ? [town.name] : []),
    ]),
  ].sort((a, b) => a.localeCompare(b))

  // Only facts that would find something, wherever it is.
  const askable = FACTS.filter(
    (f) => facts.includes(f.id) || (!f.not && mapped.some((p) => p.facts?.includes(f.id)))
  )

  const factRows = [
    { id: 'meals', label: MEALS.label, facts: askable.filter((f) => MEALS.facts.includes(f)) },
    { id: 'must-have', label: 'Must have', facts: askable.filter((f) => !MEALS.facts.includes(f)) },
  ].filter((row) => row.facts.length > 0)

  const area = hood?.name ?? town?.name ?? region?.name
  const groups: { name: string | null; places: MappedPlace[] }[] =
    sort !== 'region' || region
      ? [{ name: null, places: shown }]
      : [
          ...REGIONS.map((r) => ({
            name: r.name,
            places: shown.filter((p) => p.town?.region === r.id),
          })),
          { name: 'Elsewhere', places: shown.filter((p) => !p.town) },
        ].filter((g) => g.places.length > 0)

  // Leaves the list as it is, so going back to it finds the same places.
  function showOnMap(place: MappedPlace) {
    update({ street: true, place: place.id })
    setVisits((n) => n + 1)
  }

  function backToList(id: string) {
    const card = document.getElementById(`place-${id}`)
    card?.querySelector('a')?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'center', behavior: scrollBehavior() })
  }

  const pickRegion = (id: RegionId | null) =>
    update({ region: id, town: null, street: false })

  function pickTown(name: string) {
    // A second tap on the same town goes in closer.
    if (name === town?.name && !street) {
      update({ street: true })
      mapButton.current?.focus({ preventScroll: true })
    } else update({ region: null, town: name, street: street && !getTownMap(name) })
  }

  // Straight in to the streets, since there's no closer drawing.
  function pickHood(name: string) {
    update({ hood: name, street: true })
    mapButton.current?.focus({ preventScroll: true })
  }

  const hint = picked
    ? [picked.name, (picked.hood ?? picked.town)?.name].filter(Boolean).join(', ')
    : hood
      ? `${hood.name}, ${town?.name}`
      : town
        ? hoods && !street
          ? `Pick a neighborhood in ${town.name}`
          : hoods
            ? town.name
            : `${town.name}, ${region?.name} region`
        : region
          ? shown.length > 0
            ? `Pick a yellow town in the ${region.name} region`
            : `No places in ${region.name} yet`
          : 'Pick a region to zoom in'

  return (
    <>
      <div className="overflow-hidden bg-guava">
        <div className="mx-auto w-full max-w-[77.5rem] px-4 pb-5 pt-1 md:px-6 md:pb-6">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start md:gap-10">
            <h1 className="animate-rise font-sans text-xl font-extrabold md:font-display md:text-[3.25rem]">
              Where should we go?
            </h1>
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault()
                if (search) navigate(findPath(search.pick, search.area))
                // With reviews that mention it to read, stay on the list.
                else if (missing && shown.length === 0) navigate(addPlacePath(missing))
              }}
              className="md:mt-0.5 md:w-[26rem] md:shrink-0"
            >
              <label className="flex min-h-13 items-center gap-2.5 rounded-lg border-2 border-ink bg-white px-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink">
                <Icon name="search" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => update({ q: e.target.value })}
                  placeholder="Try “coffee in Rincón”"
                  aria-label="Search by name, or by what and where"
                  className="min-h-11 min-w-0 flex-1 bg-transparent shadow-none! outline-none!"
                />
              </label>
              <SearchShortcut typed={q} />
              <AddMissingPlace name={missing} />
            </form>
          </div>

          <QuickPicks />

          <div
            ref={regionBar}
            role="group"
            aria-label="Region"
            className="no-scrollbar relative z-10 -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:mt-3 md:gap-1.5 md:flex-wrap md:overflow-visible md:px-0"
          >
            <Link
              to={findPath(null, null)}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 font-bold md:px-3"
            >
              <Icon name="go" size={18} />
              Near me
            </Link>
            {[{ id: null, name: 'Whole island' }, ...REGIONS].map(({ id, name }) => (
              <button
                key={name}
                type="button"
                aria-pressed={filters.region === id}
                onClick={() => pickRegion(id)}
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 font-bold md:px-3 aria-pressed:bg-ink aria-pressed:text-white"
              >
                {name}
                <span className="font-semibold">
                  {id === null
                    ? matching.length
                    : matching.filter((p) => p.town?.region === id).length}
                </span>
              </button>
            ))}
          </div>

          <section
            ref={map}
            aria-label="Map"
            tabIndex={-1}
            className="scroll-mt-3 -mx-4 mt-2.5 md:mx-0 md:mt-5"
          >
            {street ? (
              <div className="h-[22rem] overflow-hidden border-y-2 border-ink md:h-[32rem] md:rounded-2xl md:border-2">
                <StreetMap
                  key={picked && `${picked.id} ${visits}`}
                  places={matching}
                  selected={picked?.id}
                  focus={
                    picked
                      ? [[picked.latitude, picked.longitude]]
                      : shown.length === 0 && region
                        ? hood
                          ? hoodOutline(hood).flat()
                          : regionCorners(region)
                        : (shown.length > 0 ? shown : mapped).map((p) => [
                            p.latitude,
                            p.longitude,
                          ])
                  }
                  town={(picked?.town ?? town)?.name ?? null}
                  hood={picked ? null : hood}
                />
              </div>
            ) : (
              <IslandMap
                places={matching}
                region={filters.region}
                town={filters.town}
                hover={hover}
                onRegion={pickRegion}
                onTown={pickTown}
                onHood={pickHood}
              />
            )}
          </section>

          <div className="relative mt-3 flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span role="status" className="font-bold">
              {hint}
            </span>
            <div className="flex flex-wrap gap-2">
              {picked && (
                <button
                  type="button"
                  onClick={() => backToList(picked.id)}
                  className={secondaryButton}
                >
                  Back to list
                </button>
              )}
              {hoods && !street && (
                <button
                  type="button"
                  onClick={() => pickRegion(null)}
                  className={secondaryButton}
                >
                  <Icon name="back" size={19} />
                  Island
                </button>
              )}
              <button
                ref={mapButton}
                type="button"
                // Leaving a neighborhood's streets goes back to the whole town.
                onClick={() => update({ street: !street, hood: null })}
                className={primaryButton}
              >
                <Icon name={street ? 'back' : 'map'} size={19} />
                {street
                  ? hoods && town
                    ? `${town.name} map`
                    : 'Island map'
                  : town
                    ? `Street map of ${town.name}`
                    : 'Street map'}
              </button>
            </div>
          </div>
        </div>
      </div>
      <TileStrip />

      <div className="mx-auto w-full max-w-[77.5rem] px-4 pb-10 pt-4 md:px-6 md:pb-16 md:pt-7">
        <div
          className={`grid grid-cols-2 gap-x-3 gap-y-2.5 ${
            hoods
              ? '*:first:col-span-2 md:grid-cols-5 md:*:first:col-span-1'
              : 'md:grid-cols-4'
          }`}
        >
          <Menu
            label="Town"
            value={town?.name ?? ''}
            onChange={(name) =>
              name
                ? pickTown(name)
                : // San Juan is a region too, so leaving the town means leaving both.
                  update({ region: hoods ? null : filters.region, town: null })
            }
          >
            <option value="">All towns</option>
            {towns.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Menu>
          {hoods && (
            <Menu
              label="Neighborhood"
              value={hood?.name ?? ''}
              onChange={(name) =>
                name ? pickHood(name) : update({ hood: null, street: false })
              }
            >
              <option value="">All parts</option>
              {hoods.map((h) => (
                <option key={h.name}>{h.name}</option>
              ))}
            </Menu>
          )}
          <Menu
            label="Type"
            value={category ?? ''}
            onChange={(v) => update({ category: (v || null) as CategoryId | null })}
          >
            <option value="">All types</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Menu>
          <Menu
            label="Rating"
            value={String(minRating)}
            onChange={(v) => update({ minRating: Number(v) })}
          >
            <option value="0">Any rating</option>
            <option value="3">3 and up</option>
            <option value="4">4 and up</option>
            <option value="5">5 only</option>
          </Menu>
          <Menu
            label="Price"
            value={String(maxPrice)}
            onChange={(v) => update({ maxPrice: Number(v) })}
          >
            <option value="0">Any price</option>
            <option value="1">$ only</option>
            <option value="2">$$ or less</option>
            <option value="3">$$$ or less</option>
            <option value="4">$$$$ or less</option>
          </Menu>
        </div>

        {factRows.map((row) => (
          <div key={row.id} role="group" aria-labelledby={row.id} className="mt-3 md:mt-4">
            <span id={row.id} className="text-sm font-bold">
              {row.label}
            </span>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
              {row.facts.map((fact) => (
                <FactToggle
                  key={fact.id}
                  fact={fact}
                  on={facts.includes(fact.id)}
                  onToggle={() => update({ facts: toggleFact(facts, fact) })}
                />
              ))}
            </div>
          </div>
        ))}

        <ErrorNote message={error ?? (filters.want ? saved.error : null)} />
        {loading ? (
          <p role="status" className="py-10 text-soft">
            Loading…
          </p>
        ) : (
          <>
            <div className="mt-4 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2 md:mt-7">
              <h2 className="font-display text-[1.65rem] leading-tight md:text-4xl">
                {count(shown.length, 'place')}
                {want && ' you want to go'}
                {area && ` in ${area}`}
              </h2>
              {saved.ready && (
                <button
                  type="button"
                  aria-pressed={want}
                  onClick={() => update({ want: !want, place: null })}
                  className="flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 font-bold hover:bg-mist aria-pressed:bg-sun"
                >
                  <Icon name="bookmark" size={19} filled={want} />
                  Want to go
                  <span className="font-semibold">{saved.savedPlaces.length}</span>
                </button>
              )}
              {(area ||
                want ||
                category ||
                facts.length > 0 ||
                minRating > 0 ||
                maxPrice > 0 ||
                q.trim()) && (
                <button
                  type="button"
                  onClick={() =>
                    update({
                      region: null,
                      town: null,
                      street: false,
                      category: null,
                      facts: [],
                      minRating: 0,
                      maxPrice: 0,
                      q: '',
                      want: false,
                    })
                  }
                  className={textButton}
                >
                  Show all
                </button>
              )}
              {shown.length > 1 && (
                <label className="ml-auto flex items-center gap-2.5">
                  <span className="text-sm font-bold">Sort by</span>
                  <select
                    value={sort}
                    onChange={(e) => update({ sort: e.target.value as SortKey })}
                    className="min-h-11 rounded-md border-2 border-ink bg-white px-2.5 font-semibold"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {want && saved.savedPlaces.length === 0 && (
              <p className="py-6 text-lg">
                Your list is empty. Tap the bookmark on any place to save it here. Only
                you can see your list.
              </p>
            )}
            {shown.length === 0 && !error && !want && (
              <div className="flex flex-col items-start gap-3 py-6">
                <p className="text-lg">Nothing here yet. Know a good one?</p>
                <Link to={missing ? addPlacePath(missing) : '/add'} className={primaryButton}>
                  Add a place
                </Link>
              </div>
            )}

            {groups.map((g) => (
              <section key={g.name} className="mt-4 md:mt-6">
                {g.name && (
                  <div className="flex items-baseline gap-3 border-b-2 border-ink pb-2">
                    <h3 className="font-display text-[1.4rem] leading-tight md:text-[1.75rem]">
                      {g.name}
                    </h3>
                    <span className="font-semibold">
                      {count(g.places.length, 'place')}
                    </span>
                  </div>
                )}
                <ul className="sm:mt-5 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] sm:gap-x-5 sm:gap-y-8">
                  {g.places.map((p) => (
                    <li key={p.id} id={`place-${p.id}`}>
                      <PlaceCard
                        place={p}
                        onPoint={setHover}
                        onShowOnMap={() => showOnMap(p)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </>
  )
}

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

function Menu({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="flex min-w-0 flex-col gap-0.5">
      <span className="text-sm font-bold">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-12 w-full rounded-md border-2 border-ink bg-white px-2.5 font-semibold"
      >
        {children}
      </select>
    </label>
  )
}
