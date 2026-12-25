import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { count, type MappedPlace } from '../lib/places'
import {
  getRegion,
  getTown,
  ISLAND,
  project,
  REGIONS,
  TOWNS,
  type Region,
  type RegionId,
  type Town,
} from '../lib/regions'

/** The part of the drawn map on show: left, top, width. */
type View = [x: number, y: number, width: number]

const PHONE_WIDTH = 640
const PHONE_RATIO = 0.56
const DESKTOP_RATIO = 0.365

function homeView(phone: boolean): View {
  return phone ? [-45, 170 - (1040 * PHONE_RATIO) / 2, 1040] : [-60, -26, 1080]
}

function viewOf(region: Region | undefined, phone: boolean): View {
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

interface Pin {
  town: Town
  x: number
  y: number
  n: number
  /** More than one town when their pins would overlap. */
  names: string[]
}

/** One pin per town, in the middle of its places. */
function townPins(places: MappedPlace[]): Pin[] {
  const pins = new Map<string, Pin>()
  for (const { town, latitude, longitude } of places) {
    if (!town) continue
    const [x, y] = project(latitude, longitude)
    const pin = pins.get(town.name)
    if (!pin) pins.set(town.name, { town, x, y, n: 1, names: [town.name] })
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
  /** A town to light up while its place is pointed at in the list. */
  hoverTown: string | null
  onRegion: (id: RegionId) => void
  onTown: (name: string) => void
}

/** The drawn island: pick a region to zoom in, then a town. */
export default function IslandMap({
  places,
  region: regionId,
  town: townName,
  hoverTown,
  onRegion,
  onTown,
}: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(() => Math.min(window.innerWidth, 1192))
  const [pointedAt, setPointedAt] = useState<{ region?: RegionId; town?: string }>({})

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
  const [vx, vy, vw] = useGlide(viewOf(region, phone))
  const scale = size / vw
  const vh = vw * ratio

  const allPins = useMemo(() => townPins(places), [places])
  const busyTowns = new Set(allPins.map((p) => p.town.name))
  const pins = (region ? allPins : mergePins(allPins, 32 / scale)).filter(
    (p) => p.x > vx && p.x < vx + vw && p.y > vy && p.y < vy + vh
  )

  const hotTown = getTown(
    hoverTown ?? pointedAt.town ?? (pointedAt.region ? null : townName)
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
    const x = (p.x - vx) * scale
    const y = (p.y - vy) * scale
    const width = name.length * (phone ? 8 : 9) + 14
    const above = () => space.claim(x, y - 31, width, 26)
    const below = () => space.claim(x, y + 31, width, 26)
    if (p.y > 240) return below() ? 'below' : above() ? 'above' : null
    return above() ? 'above' : below() ? 'below' : null
  }
  const shownPins = pins.map((p) => {
    const name =
      p.names.length > 1 ? `${p.town.name} +${p.names.length - 1}` : p.town.name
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
        {!region && <circle cx="905" cy="48" r="74" className="fill-sun" />}
        <g className="pointer-events-none" strokeLinejoin="round">
          <path d={ISLAND.land} fill="none" className="stroke-shoal" strokeWidth="46" />
          <path
            d={ISLAND.land}
            className="fill-ink stroke-ink"
            strokeWidth="2"
            transform="translate(3 6)"
          />
        </g>
        {REGIONS.map((r) => (
          <path
            key={r.id}
            d={r.d}
            fill={r.id === hotRegion?.id ? '#ffe9a3' : region ? '#fff3ef' : '#ffffff'}
            className="cursor-pointer transition-[fill]"
            onClick={() => onRegion(r.id)}
            onMouseEnter={() => setPointedAt({ region: r.id })}
          />
        ))}
        {TOWNS.filter((t) => busyTowns.has(t.name)).map((t) => (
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
            stroke="#7fa3a7"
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
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0">
        {region
          ? TOWNS.filter((t) => t.region === region.id && !busyTowns.has(t.name)).map(
              (t) => {
                const { text, x, y } = townLabel(t)
                const width = text.length * (phone ? 6.6 : 7.6) + 4
                if (!space.claim((x - vx) * scale, (y - vy) * scale, width, 18))
                  return null
                return (
                  <span
                    key={t.name}
                    className="absolute -translate-1/2 whitespace-nowrap text-[13px] font-semibold leading-none sm:text-[15px]"
                    style={{ ...at(x, y), textShadow: HALO }}
                  >
                    {text}
                  </span>
                )
              }
            )
          : REGIONS.map((r) => {
              const small = r.id === 'vieques' || r.id === 'culebra'
              return (
                <span
                  key={r.id}
                  className="absolute -translate-1/2 whitespace-nowrap font-display leading-none"
                  style={{
                    // Kept off the edge of a phone screen.
                    ...at(phone && r.id === 'culebra' ? 905 : r.x, r.y),
                    textShadow: HALO,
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
        const hot = p.names.includes(hotTown?.name ?? '')
        return (
          <button
            key={p.town.name}
            type="button"
            aria-label={`${p.names.join(' and ')}, ${count(p.n, 'place')}`}
            aria-pressed={p.town.name === townName}
            onClick={() => onTown(p.town.name)}
            onMouseEnter={() => setPointedAt({ town: p.town.name })}
            className="absolute -ml-[22px] -mt-[22px] flex h-11 w-11 animate-drop items-center justify-center rounded-full"
            style={{ ...at(p.x, p.y), animationDelay: `${0.15 + 0.08 * i}s` }}
          >
            <span
              className={`flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-ink px-1 text-sm font-extrabold sm:h-[34px] sm:min-w-[34px] sm:text-base ${
                hot ? 'bg-white text-ink' : 'bg-ink text-white'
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

const HALO = '0 0 3px #fff, 0 0 3px #fff, 0 0 5px #fff'

/** The island towns' names go beside their shapes, which are too small for them. */
function townLabel(town: Town): { text: string; x: number; y: number } {
  // The town on Vieques is called Isabel Segunda.
  if (town.name === 'Vieques') return { text: 'Isabel Segunda', x: 891, y: 197 }
  if (town.name === 'Culebra') return { text: town.name, x: town.x, y: town.y + 30 }
  return { text: town.name, x: town.x, y: town.y }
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
      <circle cx="905" cy="48" r="74" className="fill-sun" />
      <path
        d={ISLAND.land}
        fill="none"
        className="stroke-shoal"
        strokeWidth="46"
        strokeLinejoin="round"
      />
      <path d={ISLAND.land} className="fill-ink" transform="translate(3 6)" />
      <path d={ISLAND.land} fill="#fff" />
      <path d={region?.d} fill="#ffefb8" />
      <path d={town.d} className="fill-flame" />
      <g fill="none" className="stroke-ink" strokeWidth="1.4" strokeLinejoin="round">
        <path d={ISLAND.regionLines} vectorEffect="non-scaling-stroke" />
        <path d={ISLAND.land} vectorEffect="non-scaling-stroke" />
        <path d={town.d} strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  )
}
