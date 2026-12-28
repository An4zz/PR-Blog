import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { count, type MappedPlace } from '../lib/places'
import {
  getRegion,
  getTown,
  getTownMap,
  ISLAND,
  project,
  REGIONS,
  TOWNS,
  type Hood,
  type Region,
  type RegionId,
  type Town,
  type TownMap,
} from '../lib/regions'

/** The part of the drawn map on show: left, top, width. */
type View = [x: number, y: number, width: number]

const PHONE_WIDTH = 640
const PHONE_RATIO = 0.56
const DESKTOP_RATIO = 0.365

function homeView(phone: boolean): View {
  return phone ? [-45, 170 - (1040 * PHONE_RATIO) / 2, 1040] : [-60, -26, 1080]
}

function viewOf(
  region: Region | undefined,
  townMap: TownMap | undefined,
  phone: boolean
): View {
  if (townMap) {
    const { x, y, ...widths } = townMap.view
    const width = phone ? widths.phone : widths.desktop
    return [x - width / 2, y, width]
  }
  const home = homeView(phone)
  if (!region) return home
  const ratio = phone ? PHONE_RATIO : DESKTOP_RATIO
  const [left, top, right, bottom] = region.box
  // Never closer than 400, so the small islands keep some coast around them.
  const width = Math.min(
    home[2],
    Math.max(400, right - left + 110, (bottom - top + 100) / ratio)
  )
  const height = width * ratio
  const x = (left + right - width) / 2
  const y = (top + bottom - height) / 2 - 12
  return [
    Math.max(home[0], Math.min(home[0] + home[2] + 70 - width, x)),
    Math.max(Math.min(home[1], -40), Math.min(home[1] + home[2] * ratio - height, y)),
    width,
  ]
}

/** Glides from the current view to the next one. */
function useGlide(target: View): View {
  const [view, setView] = useState(target)
  const current = useRef(target)
  const [x, y, width] = target

  useEffect(() => {
    const from = current.current
    const to: View = [x, y, width]
    const start = performance.now()
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = requestAnimationFrame(function step(now) {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / 450))
      const eased = 1 - (1 - t) ** 3
      const next = from.map((v, i) => v + (to[i] - v) * eased) as View
      current.current = next
      setView(next)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [x, y, width])

  return view
}

/** Closer than this, the simplified island gives way to the town's own map. */
const TOWN_MAP_WIDTH = 110

interface Pin {
  area: Town | Hood
  x: number
  y: number
  n: number
  /** More than one when their pins would overlap. */
  names: string[]
}

/** One pin per town, or part of town, in the middle of its places. */
function areaPins(
  places: MappedPlace[],
  areaOf: (p: MappedPlace) => Pin['area'] | null
) {
  const pins = new Map<string, Pin>()
  for (const place of places) {
    const area = areaOf(place)
    if (!area) continue
    const [x, y] = project(place.latitude, place.longitude)
    const pin = pins.get(area.name)
    if (!pin) pins.set(area.name, { area, x, y, n: 1, names: [area.name] })
    else {
      pin.x += (x - pin.x) / (pin.n + 1)
      pin.y += (y - pin.y) / (pin.n + 1)
      pin.n += 1
    }
  }
  return [...pins.values()].sort((a, b) => b.n - a.n)
}

/** Folds pins into a bigger neighbor closer than `gap`. */
function mergePins(pins: Pin[], gap: number): Pin[] {
  const kept: Pin[] = []
  for (const pin of pins) {
    const near = kept.find((k) => Math.hypot(k.x - pin.x, k.y - pin.y) < gap)
    if (near) {
      near.n += pin.n
      near.names.push(...pin.names)
    } else kept.push({ ...pin, names: [...pin.names] })
  }
  return kept
}

type Box = [left: number, top: number, right: number, bottom: number]

/** Tracks what's been drawn, so that labels never sit on top of each other. */
function makeSpace() {
  const taken: Box[] = []
  return {
    take: (box: Box) => void taken.push(box),
    /** Claims the space if it's empty. */
    claim(x: number, y: number, width: number, height: number): boolean {
      const b: Box = [x - width / 2, y - height / 2, x + width / 2, y + height / 2]
      if (taken.some((t) => b[0] < t[2] && t[0] < b[2] && b[1] < t[3] && t[1] < b[3]))
        return false
      taken.push(b)
      return true
    },
  }
}

interface Props {
  places: MappedPlace[]
  region: RegionId | null
  town: string | null
  /** A place pointed at in the list, to light up where it is. */
  hover: MappedPlace | null
  onRegion: (id: RegionId) => void
  onTown: (name: string) => void
  onHood: (name: string) => void
}

/** The drawn island: pick a region to zoom in, then a town. The biggest towns
 *  open up into their neighborhoods. */
export default function IslandMap({
  places,
  region: regionId,
  town: townName,
  hover,
  onRegion,
  onTown,
  onHood,
}: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(() => Math.min(window.innerWidth, 1192))
  const [pointedAt, setPointedAt] = useState<{
    region?: RegionId
    town?: string
    hood?: string
  }>({})

  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const measure = () => setSize(element.clientWidth || 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const phone = size < PHONE_WIDTH
  const ratio = phone ? PHONE_RATIO : DESKTOP_RATIO
  const region = getRegion(regionId)
  const townMap = getTownMap(townName)
  const [vx, vy, vw] = useGlide(viewOf(region, townMap, phone))
  const scale = size / vw
  const vh = vw * ratio

  const allPins = useMemo(
    () =>
      townMap
        ? areaPins(
            places.filter((p) => p.town?.name === townName),
            (p) => p.hood
          )
        : areaPins(places, (p) => p.town),
    [places, townMap, townName]
  )
  const busy = new Set(allPins.map((p) => p.area.name))
  const pins = townMap
    ? // Places far down in the hills sit on the bottom edge.
      allPins.map((p) => ({ ...p, y: Math.min(p.y, vy + vh - 24 / scale) }))
    : (region ? allPins : mergePins(allPins, 32 / scale)).filter(
        (p) => p.x > vx && p.x < vx + vw && p.y > vy && p.y < vy + vh
      )

  const hotTown = getTown(
    hover?.town?.name ?? pointedAt.town ?? (pointedAt.region ? null : townName)
  )
  const hotRegion = getRegion(hotTown?.region ?? pointedAt.region ?? regionId)

  const at = (x: number, y: number) => ({
    left: `${((x - vx) / vw) * 100}%`,
    top: `${((y - vy) / vh) * 100}%`,
  })

  const space = makeSpace()
  for (const p of pins) {
    const x = (p.x - vx) * scale
    const y = (p.y - vy) * scale
    space.take([x - 18, y - 18, x + 18, y + 18])
  }
  /** Which side of its pin a name fits on. */
  const nameSide = (p: Pin, name: string): 'above' | 'below' | null => {
    if (phone && !region) return null
    // San Juan's name is already on the map as a region.
    if (!region && REGIONS.some((r) => r.name === name)) return null
    const x = (p.x - vx) * scale
    const y = (p.y - vy) * scale
    const width = name.length * (phone ? 7 : 8) + 14
    const above = () => space.claim(x, y - 31, width, 26)
    const below = () => space.claim(x, y + 31, width, 26)
    if (!townMap && p.y > 240) return below() ? 'below' : above() ? 'above' : null
    return above() ? 'above' : below() ? 'below' : null
  }
  const shownPins = pins.map((p) => {
    const name =
      p.names.length > 1 ? `${p.area.name} +${p.names.length - 1}` : p.area.name
    return { ...p, name, side: nameSide(p, name) }
  })

  return (
    <div
      ref={box}
      className="relative"
      style={{ aspectRatio: `1 / ${ratio}` }}
      onMouseLeave={() => setPointedAt({})}
    >
      {/* Hidden from screen readers: the region buttons, the town menu and the
          pins below do everything that clicking a shape does. */}
      <svg
        aria-hidden
        viewBox={`${vx} ${vy} ${vw} ${vh}`}
        className="block h-full w-full overflow-visible"
        // Zoomed in, the coast fills the page's width but not its height.
        style={{ clipPath: region ? 'inset(-10px -100vw)' : undefined }}
      >
        {townMap && vw < TOWN_MAP_WIDTH ? (
          <Hoods
            map={townMap}
            busy={busy}
            hot={hover ? hover.hood?.name : pointedAt.hood}
            width={vw}
            onPick={onHood}
            onPoint={(name) => setPointedAt({ hood: name })}
          />
        ) : (
          <>
            {!region && <SunOrMoon />}
            <g className="pointer-events-none" strokeLinejoin="round">
              <path
                d={ISLAND.land}
                fill="none"
                className="stroke-shoal"
                strokeWidth="46"
              />
              <path
                d={ISLAND.land}
                className="fill-coast stroke-coast"
                strokeWidth="2"
                transform="translate(3 6)"
              />
            </g>
            {REGIONS.map((r) => (
              <path
                key={r.id}
                d={r.d}
                fill={
                  r.id === hotRegion?.id
                    ? 'var(--color-land-hot)'
                    : region
                      ? 'var(--color-land-near)'
                      : 'var(--color-land)'
                }
                className="cursor-pointer transition-[fill]"
                onClick={() => onRegion(r.id)}
                onMouseEnter={() => setPointedAt({ region: r.id })}
              />
            ))}
            {TOWNS.filter((t) => busy.has(t.name)).map((t) => (
              <path
                key={t.name}
                d={t.d}
                className={`cursor-pointer transition-[fill] ${
                  t === hotTown ? 'fill-flame' : 'fill-sun'
                }`}
                onClick={() => onTown(t.name)}
                onMouseEnter={() => setPointedAt({ town: t.name })}
              />
            ))}
            <g
              className="pointer-events-none stroke-ink"
              fill="none"
              strokeLinejoin="round"
              strokeWidth="2"
            >
              <path
                d={ISLAND.townLines}
                className="stroke-town-line"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={ISLAND.regionLines}
                className="stroke-ink"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={ISLAND.land}
                className="stroke-ink"
                vectorEffect="non-scaling-stroke"
              />
              {hotRegion && (
                <path
                  d={(hotTown ?? hotRegion).d}
                  className="stroke-ink"
                  strokeWidth="4"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </g>
          </>
        )}
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0">
        {region
          ? (townMap ? townMap.hoods : TOWNS.filter((t) => t.region === region.id))
              .filter((t) => !busy.has(t.name))
              .map((t) => {
                const { text, x, y } = labelOf(t)
                const width = text.length * (phone ? 6.6 : 7.6) + 4
                if (!space.claim((x - vx) * scale, (y - vy) * scale, width, 18))
                  return null
                return (
                  <span
                    key={t.name}
                    className="absolute -translate-1/2 whitespace-nowrap text-[13px] font-semibold leading-none sm:text-[15px]"
                    style={{ ...at(x, y), textShadow: halo(townMap ? 'land' : 'land-glow') }}
                  >
                    {text}
                  </span>
                )
              })
          : REGIONS.map((r) => {
              const small = r.id === 'vieques' || r.id === 'culebra'
              return (
                <span
                  key={r.id}
                  // Two words stack on narrow land, but there's room for one line at sea.
                  className={`absolute -translate-1/2 text-center font-display leading-none ${
                    r.id === 'sanjuan' ? 'whitespace-nowrap' : 'w-min'
                  }`}
                  style={{
                    ...at((phone && PHONE_LABEL_X[r.id]) || r.x, r.y),
                    textShadow: halo('land'),
                    fontSize: phone
                      ? small
                        ? 13
                        : 14
                      : (small ? 23 : 28) * Math.min(1, size / 1100),
                  }}
                >
                  {r.name}
                </span>
              )
            })}
      </div>

      {shownPins.map((p, i) => {
        const hot = p.names.includes(
          (townMap ? (hover?.hood?.name ?? pointedAt.hood) : hotTown?.name) ?? ''
        )
        return (
          <button
            key={p.area.name}
            type="button"
            aria-label={`${p.names.join(' and ')}, ${count(p.n, 'place')}`}
            aria-pressed={townMap ? undefined : p.area.name === townName}
            onClick={() => (townMap ? onHood : onTown)(p.area.name)}
            onMouseEnter={() =>
              setPointedAt(townMap ? { hood: p.area.name } : { town: p.area.name })
            }
            className="absolute -ml-[22px] -mt-[22px] flex h-11 w-11 animate-drop items-center justify-center rounded-full"
            style={{ ...at(p.x, p.y), animationDelay: `${0.15 + 0.08 * i}s` }}
          >
            <span
              className={`flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-ink px-1 text-sm font-extrabold sm:h-[34px] sm:min-w-[34px] sm:text-base ${
                hot ? 'bg-white text-ink' : 'bg-ink text-white dark:border-white'
              }`}
            >
              {p.n}
            </span>
            {p.side && (
              <span
                className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-white px-1.5 text-[13px] font-bold leading-snug text-ink ring-[1.5px] ring-ink sm:text-[15px] ${
                  p.side === 'above' ? 'bottom-10' : 'top-10'
                }`}
              >
                {p.name}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Names moved clear of the screen's edge and of San Juan's pin. */
const PHONE_LABEL_X: Partial<Record<RegionId, number>> = { culebra: 905, sanjuan: 702 }

const halo = (color: 'land' | 'land-glow') =>
  ['3px', '3px', '5px'].map((blur) => `0 0 ${blur} var(--color-${color})`).join()

/** The sun over the sea by day, and a crescent moon in dark mode. */
function SunOrMoon() {
  return (
    <>
      <circle cx="905" cy="48" r="74" className="fill-orb" />
      <circle cx="876" cy="32" r="62" className="hidden fill-guava dark:block" />
    </>
  )
}

/** The island towns' names go beside their shapes, which are too small for them. */
function labelOf(town: Town | Hood): { text: string; x: number; y: number } {
  // The town on Vieques is called Isabel Segunda.
  if (town.name === 'Vieques') return { text: 'Isabel Segunda', x: 891, y: 197 }
  if (town.name === 'Culebra') return { text: town.name, x: town.x, y: town.y + 30 }
  return { text: town.name, x: town.x, y: town.y }
}

/** A town's own map: its neighborhoods, with those next door behind them. */
function Hoods({
  map,
  busy,
  hot,
  width,
  onPick,
  onPoint,
}: {
  map: TownMap
  busy: Set<string>
  hot: string | undefined
  /** How much of the map is on show, to size the coast to. */
  width: number
  onPick: (name: string) => void
  onPoint: (name: string) => void
}) {
  const land = map.around + map.hoods.map((h) => h.d).join('')
  const hotHood = map.hoods.find((h) => h.name === hot)
  return (
    <g strokeLinejoin="round">
      <g className="pointer-events-none">
        <path d={land} fill="none" className="stroke-shoal" strokeWidth={width / 28} />
        <path
          d={land}
          className="fill-coast"
          transform={`translate(${width / 360} ${width / 180})`}
        />
        <path
          d={map.around}
          className="fill-land-around stroke-town-line"
          vectorEffect="non-scaling-stroke"
        />
      </g>
      {map.hoods.map((h) => (
        <path
          key={h.name}
          d={h.d}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          className={`cursor-pointer stroke-ink transition-[fill] ${
            h === hotHood ? 'fill-flame' : busy.has(h.name) ? 'fill-sun' : 'fill-land'
          }`}
          onClick={() => onPick(h.name)}
          onMouseEnter={() => onPoint(h.name)}
        />
      ))}
      {hotHood && (
        <path
          d={hotHood.d}
          fill="none"
          strokeWidth="4"
          vectorEffect="non-scaling-stroke"
          className="pointer-events-none stroke-ink"
        />
      )}
    </g>
  )
}

/** A small still picture of the island with one town picked out. */
export function IslandLocator({ town }: { town: Town }) {
  const region = getRegion(town.region)
  return (
    <svg
      aria-hidden
      viewBox="-60 -26 1080 400"
      className="block w-full overflow-visible"
    >
      <SunOrMoon />
      <path
        d={ISLAND.land}
        fill="none"
        className="stroke-shoal"
        strokeWidth="46"
        strokeLinejoin="round"
      />
      <path d={ISLAND.land} className="fill-coast" transform="translate(3 6)" />
      <path d={ISLAND.land} className="fill-land" />
      <path d={region?.d} className="fill-land-hot" />
      <path d={town.d} className="fill-flame" />
      <g fill="none" className="stroke-ink" strokeWidth="1.4" strokeLinejoin="round">
        <path d={ISLAND.regionLines} vectorEffect="non-scaling-stroke" />
        <path d={ISLAND.land} vectorEffect="non-scaling-stroke" />
        <path d={town.d} strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  )
}
