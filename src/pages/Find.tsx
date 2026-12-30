import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ErrorNote from '../components/ErrorNote'
import Icon from '../components/Icon'
import { PlacePhoto } from '../components/PlaceCard'
import Price from '../components/Price'
import { SearchShortcut } from '../components/QuickPicks'
import Score from '../components/Score'
import StreetMap from '../components/StreetMap'
import TileStrip from '../components/TileStrip'
import { secondaryButton, textButton } from '../components/tripStyles'
import { useAuth } from '../context/AuthContext'
import { isSamePlace, toPlace, type IslandPlace } from '../data/islandPlaces'
import { getPick } from '../data/picks'
import { useIslandPlaces } from '../hooks/useIslandPlaces'
import { useLocations } from '../hooks/useLocations'
import { useMyPosition } from '../hooks/useMyPosition'
import { usePageTitle } from '../hooks/usePageTitle'
import {
  findPath,
  getArea,
  HOODS,
  isIn,
  readSearch,
  TOWN_AREAS,
  type Area,
  type Point,
} from '../lib/find'
import { distanceMeters } from '../lib/geo'
import { openStatus, readHours } from '../lib/hours'
import { islandAddPath, islandGoogleUrl } from '../lib/islandLinks'
import { plain } from '../lib/names'
import { withTown, type MappedPlace } from '../lib/places'
import { hoodAt, townAt } from '../lib/regions'
import { webLink } from '../lib/webLink'

/** About half an hour's drive, and enough to take in the biggest town. */
const MAX_MILES = 15
const PAGE = 8
/** How many of the next closest to show when an area has none. */
const FALLBACK = 2

const milesBetween = (a: Point, b: Point) => distanceMeters(a, b) / 1609.344
const pointOf = (p: MappedPlace): Point => ({ lat: p.latitude, lng: p.longitude })
const isOpen = (p: MappedPlace) => {
  const hours = readHours(p.hours)
  return Boolean(hours && openStatus(hours, new Date())?.open)
}

/** The closest coffee, beaches and so on: the family's first, then ones that are new. */
export default function Find() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const pick = getPick(params.get('what')) ?? null
  const area = getArea(params.get('in')) ?? null
  const openNow = params.has('open')
  const newToMe = params.has('new')
  const showMap = params.has('map')

  const { locations, loading, error } = useLocations()
  const { viewer } = useAuth()
  const { places: island, failed } = useIslandPlaces(pick !== null)
  const me = useMyPosition(area === null)
  const center = area?.center ?? me.point
  const from = area ? null : me.point

  const what = pick?.label ?? 'Places'
  const where = area ? `in ${area.name}` : 'near you'
  usePageTitle(`${what} ${where}`)

  const mapped = useMemo(() => locations.map(withTown), [locations])
  const ours = mapped
    .filter(
      (p) =>
        (!pick || pick.has(p)) &&
        (!openNow || isOpen(p)) &&
        (!newToMe || !p.posts.some((post) => post.user_id === viewer.userId))
    )
    .map((place) => ({
      place,
      miles: center ? milesBetween(center, pointOf(place)) : null,
    }))
  const byDistance = [...ours].sort((a, b) => (a.miles ?? 0) - (b.miles ?? 0))
  const byRating = [...ours].sort((a, b) => b.place.avgRating - a.place.avgRating)
  const inReach = area
    ? byRating.filter(({ place }) => isIn(area, place.latitude, place.longitude))
    : from
      ? byDistance.filter(({ miles }) => miles! < MAX_MILES)
      : byRating
  // Any further, and they'd only push the new ones down the page.
  const nextClosest = byDistance.filter(({ miles }) => miles !== null && miles < MAX_MILES)
  const isFurther = inReach.length === 0 && nextClosest.length > 0
  const family = isFurther ? nextClosest.slice(0, FALLBACK) : inReach

  const fresh = useMemo(
    () => (pick && island && center ? findNew() : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pick, island, area, me.point, mapped]
  )

  /** Places that aren't on the blog, closest first, or likeliest first in an area. */
  function findNew(): { place: IslandPlace; miles: number }[] {
    const found: { place: IslandPlace; miles: number }[] = []
    const nearby = island!.flatMap(({ row }) => {
      const [name, category, , , lat, lng, website, known] = row
      const knownFor = known || null
      if (!pick!.hasIsland({ name, category, lat, lng, website, knownFor })) return []
      const miles = milesBetween(center!, { lat, lng })
      return miles < MAX_MILES ? [{ row, miles }] : []
    })
    if (!area) nearby.sort((a, b) => a.miles - b.miles)
    for (const { row, miles } of nearby) {
      if (area && !isIn(area, row[4], row[5])) continue
      const place = toPlace(row)
      if (mapped.some((p) => isSamePlace(p, place))) continue
      if (found.some((f) => isRepeat(f.place, place))) continue
      found.push({ place, miles })
      // Nobody scrolls through hundreds.
      if (found.length === 80) break
    }
    return found
  }

  const search = `${pick?.id} ${area?.name}`
  const [more, setMore] = useState({ search, count: PAGE })
  const count = more.search === search ? more.count : PAGE
  const freshShown = fresh?.slice(0, count) ?? []

  function toggle(key: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (next.has(key)) next.delete(key)
        else next.set(key, '1')
        return next
      },
      { replace: true }
    )
  }

  function goTo(next: Area | null) {
    if (!next && !area) me.locate()
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (next) p.set('in', next.name)
        else p.delete('in')
        return p
      },
      { replace: true }
    )
  }

  const trouble = area
    ? null
    : {
        finding: 'Finding where you are…',
        found: null,
        away: 'You’re not in Puerto Rico right now, so pick an area above.',
        denied:
          'Your browser isn’t sharing your location. Pick an area above, or allow it in your browser’s settings.',
        failed: 'We couldn’t tell where you are. Pick an area above, or tap Near me to try again.',
      }[me.status]

  return (
    <>
      <div className="overflow-hidden bg-guava">
        <div className="mx-auto w-full max-w-[77.5rem] px-4 pb-3 pt-1 md:px-6 md:pb-5">
          <h1 className="sr-only">
            {what} {where}
          </h1>
          <SearchBox
            key={search}
            start={pick ? (area ? `${pick.label} in ${area.name}` : pick.label) : ''}
            onSearch={(typed) => {
              const read = readSearch(typed)
              if (read) navigate(findPath(read.pick, read.area), { replace: true })
              else navigate(`/?q=${encodeURIComponent(typed)}`)
            }}
          />
          <AreaBar
            area={area}
            me={from}
            towns={[...new Set(mapped.flatMap((p) => p.town?.name ?? []))]}
            onPick={goTo}
          />
        </div>
      </div>
      <TileStrip />

      <div className="mx-auto w-full max-w-[77.5rem] px-4 pb-10 pt-3 md:px-6 md:pb-16 md:pt-6">
        <div
          role="group"
          aria-label="Show"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0"
        >
          <Toggle on={openNow} onToggle={() => toggle('open')}>
            Open now
          </Toggle>
          {viewer.userId && (
            <Toggle on={newToMe} onToggle={() => toggle('new')}>
              New to me
            </Toggle>
          )}
          <Toggle on={showMap} onToggle={() => toggle('map')}>
            <Icon name="map" size={19} />
            Map
          </Toggle>
        </div>

        <p role="status" className="pt-3 font-bold empty:hidden">
          {trouble}
        </p>
        <ErrorNote message={error} />

        {showMap && !loading && (
          <div className="-mx-4 mt-3 h-[22rem] overflow-hidden border-y-2 border-ink md:mx-0 md:h-[28rem] md:rounded-2xl md:border-2">
            <StreetMap
              places={family.map((f) => f.place)}
              extras={freshShown.map((f) => f.place)}
              me={from}
              focus={[
                ...(from ? [from] : []),
                ...(isFurther ? [] : family.map((f) => pointOf(f.place))),
                ...freshShown.map((f) => f.place),
              ].map((p) => [p.lat, p.lng])}
              town={area && !area.isHood ? area.name : null}
            />
          </div>
        )}

        <div className="gap-x-12 lg:grid lg:grid-cols-2 lg:items-start">
          <section className="mt-4">
            <Heading note={loading ? null : String(isFurther ? 0 : family.length)}>
              Family picks
            </Heading>
            {loading ? (
              <p role="status" className="py-4 text-soft">
                Loading…
              </p>
            ) : (
              <>
                {(isFurther || family.length === 0) && (
                  <p className="pt-3">
                    {isFurther
                      ? `None of ours ${where}${openNow || newToMe ? ' that fit' : ' yet'}. These are the closest:`
                      : openNow
                        ? `None of ours ${where} are open now that we know of. Some don’t have their hours on the site.`
                        : newToMe
                          ? `None of ours ${where} that you haven’t reviewed.`
                          : `None of ours ${where} yet.`}
                  </p>
                )}
                <ul>
                  {family.map(({ place, miles }) => (
                    <li key={place.id}>
                      <FamilyRow
                        place={place}
                        miles={from || isFurther ? miles : null}
                      />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {pick && (
            <section className="mt-6 lg:mt-4">
              <Heading note={from ? 'nearest first' : null}>New to all of us</Heading>
              <p className="pt-3 text-soft">
                {failed
                  ? 'The list of places around the island didn’t load. Check your connection and try again.'
                  : !center
                    ? 'Pick an area to see places that aren’t on the site yet.'
                    : !fresh
                      ? 'Loading…'
                      : fresh.length === 0
                        ? 'We don’t know of any others here.'
                        : 'We don’t have ratings or hours for these, and some may have closed, so check Google first.'}
              </p>
              <ul>
                {freshShown.map(({ place, miles }) => (
                  <li key={`${place.name} ${place.lat} ${place.lng}`}>
                    <NewRow place={place} miles={from ? miles : null} />
                  </li>
                ))}
              </ul>
              {fresh && fresh.length > count && (
                <button
                  type="button"
                  onClick={() => setMore({ search, count: count + PAGE })}
                  className={`mt-4 ${secondaryButton}`}
                >
                  Show more
                </button>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  )
}

/** Whether two places from the island list look like one listed twice. */
function isRepeat(a: IslandPlace, b: IslandPlace): boolean {
  if (distanceMeters(a, b) > 300) return false
  const [x, y] = [a, b].map((p) => plain(p.name).replace(/[^\p{L}\p{N}]/gu, ''))
  return x.startsWith(y) || y.startsWith(x)
}

function SearchBox({
  start,
  onSearch,
}: {
  start: string
  onSearch: (typed: string) => void
}) {
  const [typed, setTyped] = useState(start)
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        if (typed.trim()) onSearch(typed.trim())
      }}
      className="md:max-w-[34rem]"
    >
      <div className="flex min-h-13 items-center gap-2.5 rounded-lg border-2 border-ink bg-white pl-4 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-ink">
        <Icon name="search" />
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onFocus={(e) => e.target.select()}
          enterKeyHint="search"
          autoComplete="off"
          placeholder="Try “coffee in Rincón”"
          aria-label="What and where"
          className="min-h-11 min-w-0 flex-1 bg-transparent font-bold shadow-none! outline-none! placeholder:font-normal"
        />
        <Link
          to="/"
          aria-label="Back to all places"
          className="flex h-12 w-12 items-center justify-center"
        >
          <Icon name="close" size={20} />
        </Link>
      </div>
      {typed !== start && <SearchShortcut typed={typed} replace />}
    </form>
  )
}

const PILL =
  'flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 font-bold hover:bg-mist aria-pressed:bg-ink aria-pressed:text-white'

/** Near me, then the parts of San Juan and the towns the family goes to. */
function AreaBar({
  area,
  me,
  towns,
  onPick,
}: {
  area: Area | null
  me: Point | null
  /** The towns with a place on the blog. */
  towns: string[]
  onPick: (area: Area | null) => void
}) {
  const bar = useRef<HTMLDivElement>(null)
  const usual = [
    ...HOODS,
    ...TOWN_AREAS.filter((t) => t.name !== 'San Juan' && towns.includes(t.name)),
  ]
  if (me)
    usual.sort((a, b) => milesBetween(me, a.center) - milesBetween(me, b.center))
  const shown = area && !usual.includes(area) ? [area, ...usual] : usual
  const rest = TOWN_AREAS.filter((t) => !shown.includes(t))

  // The row scrolls sideways on a phone, so keep the chosen one in view.
  useEffect(() => {
    const row = bar.current
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && chosen)
      row.scrollLeft = chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2
  }, [area, me])

  return (
    <div
      ref={bar}
      role="group"
      aria-label="Area"
      className="no-scrollbar relative -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:mt-3 md:flex-wrap md:overflow-visible md:px-0"
    >
      <button
        type="button"
        aria-pressed={area === null}
        onClick={() => onPick(null)}
        className={PILL}
      >
        <Icon name="go" size={18} />
        Near me
      </button>
      {shown.map((a) => (
        <button
          key={a.name}
          type="button"
          aria-pressed={a === area}
          onClick={() => onPick(a)}
          className={PILL}
        >
          {a.name}
        </button>
      ))}
      <select
        aria-label="Another town"
        value=""
        onChange={(e) => onPick(getArea(e.target.value) ?? null)}
        className={PILL}
      >
        <option value="">Another town</option>
        {rest.map((t) => (
          <option key={t.name}>{t.name}</option>
        ))}
      </select>
    </div>
  )
}

function Toggle({
  on,
  onToggle,
  children,
}: {
  on: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <button type="button" aria-pressed={on} onClick={onToggle} className={PILL}>
      {children}
    </button>
  )
}

function Heading({ note, children }: { note: string | null; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 border-b-2 border-ink pb-2">
      <h2 className="font-display text-[1.4rem] leading-tight md:text-[1.75rem]">
        {children}
      </h2>
      <span className="font-semibold">{note}</span>
    </div>
  )
}

const Miles = ({ miles }: { miles: number | null }) =>
  miles !== null && (
    <span className="shrink-0 font-bold">
      {miles < 0.1 ? 'Right here' : `${miles.toFixed(miles < 10 ? 1 : 0)} mi`}
    </span>
  )

function FamilyRow({ place, miles }: { place: MappedPlace; miles: number | null }) {
  const hours = readHours(place.hours)
  const status = hours && openStatus(hours, new Date())
  const area = place.hood ?? place.town
  return (
    <article className="group relative flex gap-3.5 border-b-2 border-mist py-3">
      <PlacePhoto place={place} className="h-20 w-20" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-[0.95rem]">
        <span className="flex items-baseline justify-between gap-3">
          <Link
            to={`/location/${place.id}`}
            className="min-w-0 break-words text-lg font-extrabold leading-tight after:absolute after:inset-0 group-hover:underline"
          >
            {place.name}
          </Link>
          <Miles miles={miles} />
        </span>
        <span className="flex flex-wrap gap-x-3">
          <Score average={place.avgRating} reviews={place.postCount} />
          <Price place={place} />
          {area && <span className="text-soft">{area.name}</span>}
        </span>
        {status && (
          <span className={status.open ? 'font-bold' : 'text-soft'}>{status.text}</span>
        )}
      </div>
    </article>
  )
}

function NewRow({ place, miles }: { place: IslandPlace; miles: number | null }) {
  const town = townAt(place.lat, place.lng)
  const area = hoodAt(town, place.lat, place.lng) ?? town
  const street = place.address.split(',')[0]
  const website = webLink(place.website ?? '')
  return (
    <article className="border-b-2 border-mist pt-3">
      <span className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 break-words text-lg font-extrabold leading-tight">
          {place.name}
        </h3>
        <Miles miles={miles} />
      </span>
      <p className="text-[0.95rem] text-soft">
        {[...new Set([street, area?.name])].filter((s) => s && s !== 'PR').join(', ')}
      </p>
      <p className="flex flex-wrap gap-x-5 text-lagoon">
        {place.phone && (
          <a href={`tel:${place.phone}`} className={textButton}>
            <span className="sr-only">Call {place.name}: </span>
            {place.phone}
          </a>
        )}
        {website && (
          <a
            href={website}
            target="_blank"
            rel="noopener noreferrer"
            className={textButton}
          >
            Website<span className="sr-only">: {place.name}</span>
          </a>
        )}
        <a
          href={islandGoogleUrl(place)}
          target="_blank"
          rel="noopener noreferrer"
          className={textButton}
        >
          See on Google<span className="sr-only">: {place.name}</span>
        </a>
        <Link to={islandAddPath(place)} className={textButton}>
          Add to the site<span className="sr-only">: {place.name}</span>
        </Link>
      </p>
    </article>
  )
}
