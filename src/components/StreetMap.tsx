import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import Price from './Price'
import Score from './Score'
import { getCategory, typeLabel } from '../data/categories'
import type { IslandPlace } from '../data/islandPlaces'
import { iconSvg } from '../lib/icons'
import { islandAddPath, islandGoogleUrl } from '../lib/islandLinks'
import { PR_CENTER, PR_ZOOM } from '../lib/leaflet'
import { showFullPhoto, smallUrl } from '../lib/photos'
import { directionsUrl, type MappedPlace } from '../lib/places'
import { hoodOutline, type Hood } from '../lib/regions'

type Outline = [lat: number, lng: number][]

/** Every town's border. Only fetched once a street map is opened. */
const loadOutlines = () =>
  import('../data/townOutlines.json').then(
    (m) => m.default as unknown as Record<string, Outline[]>
  )

interface Props {
  /** Everything to pin. */
  places: MappedPlace[]
  /** The latitudes and longitudes to open on. */
  focus: [lat: number, lng: number][]
  /** The town to outline. */
  town: string | null
  /** The part of town to outline instead. */
  hood?: Hood | null
  /** The place whose own page this is on. */
  current?: string
  /** The place to pick out, with its details open. */
  selected?: string
  /** Places that aren't on the site, shown as dots. */
  extras?: IslandPlace[]
  /** Where the viewer is. */
  me?: { lat: number; lng: number } | null
}

/** A zoomable street map with a photo pin for each place. */
export default function StreetMap({
  places,
  focus,
  town,
  hood,
  current,
  selected,
  extras = [],
  me,
}: Props) {
  const [outlines, setOutlines] = useState<Record<string, Outline[]> | null>(null)

  useEffect(() => {
    let active = true
    loadOutlines()
      .then((o) => active && setOutlines(o))
      // The outline is a nicety: the map works without it.
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const outline = useMemo(
    () => (hood ? hoodOutline(hood) : town ? outlines?.[town] : undefined),
    [hood, town, outlines]
  )
  const line = { color: '#e8412f', fill: false, interactive: false }

  return (
    <MapContainer
      // Opens right on the places, so that their pins never start out bunched up.
      {...(focus.length > 0
        ? { bounds: L.latLngBounds(focus), boundsOptions: FIT }
        : { center: PR_CENTER, zoom: PR_ZOOM })}
      maxZoom={19}
      scrollWheelZoom={false}
    >
      <TileLayer
        maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {outline && (
        <>
          <Polygon
            positions={outline}
            pathOptions={{ ...line, weight: 11, opacity: 0.2 }}
          />
          <Polygon positions={outline} pathOptions={{ ...line, weight: 2.5 }} />
        </>
      )}
      <Focus points={focus} area={hood?.name ?? town} />
      {me && <CircleMarker center={me} radius={9} pathOptions={ME} />}
      {extras.map((place) => (
        <CircleMarker
          key={`${place.name} ${place.lat} ${place.lng}`}
          center={place}
          radius={11}
          pathOptions={EXTRA}
        >
          <Popup>
            <div className="flex flex-col gap-0.5 text-base leading-snug">
              <strong className="text-lg font-extrabold leading-tight">{place.name}</strong>
              <span>{getCategory(place.category).label}, not on the site yet</span>
              <span className="flex flex-wrap gap-x-4 font-bold">
                <a
                  href={islandGoogleUrl(place)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center underline"
                >
                  See on Google
                </a>
                <Link
                  to={islandAddPath(place)}
                  className="inline-flex min-h-11 items-center underline"
                >
                  Add to the site
                </Link>
              </span>
            </div>
          </Popup>
        </CircleMarker>
      ))}
      <Pins places={places} current={current} selected={selected} />
    </MapContainer>
  )
}

const EXTRA = { color: '#0b3a42', weight: 2.5, fillColor: '#ffd23f', fillOpacity: 1 }
const ME = {
  color: '#ffffff',
  weight: 3,
  fillColor: '#e8412f',
  fillOpacity: 1,
  interactive: false,
}

const FIT: L.FitBoundsOptions = { padding: [60, 60], maxZoom: 15 }

/** Moves the map to the chosen places whenever the choice changes. */
function Focus({ points, area }: { points: [number, number][]; area: string | null }) {
  const map = useMap()
  const key = `${area} ${points.join()}`
  const shown = useRef(key)
  useEffect(() => {
    if (shown.current === key) return
    shown.current = key
    if (points.length > 0) map.fitBounds(L.latLngBounds(points), FIT)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

const OVERLAP = 42
/** How far apart pins are pushed, a little more than their own width. */
const APART = 54
/** From here in, a few close pins spread out instead of sharing a number. */
const SPREAD_ZOOM = 13
const MAX_SPREAD = 8

/** Nudges pins apart until none overlap. The first `fixed` pins stay put. */
function spread(points: L.Point[], fixed: number): L.Point[] {
  // Starting a hair off center gives pins on the very same spot a way to part.
  const at = points.map((p, i) => p.add([Math.cos(i * 2.4), Math.sin(i * 2.4)]))
  for (let round = 0; round < 80; round++) {
    let moved = false
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length; j++) {
        const gap = at[j].subtract(at[i])
        const distance = gap.distanceTo([0, 0])
        if (distance >= APART - 0.5) continue
        moved = true
        const push = gap.multiplyBy((APART - distance) / distance / (i < fixed ? 1 : 2))
        at[j] = at[j].add(push)
        if (i >= fixed) at[i] = at[i].subtract(push)
      }
    }
    if (!moved) break
  }
  return at
}

/**
 * One pin per place. Up close, pins that would overlap are pushed apart, each with a
 * line to its real spot; further out they share one numbered pin.
 */
function Pins({
  places,
  current,
  selected,
}: Pick<Props, 'places' | 'current' | 'selected'>) {
  const chosen = current ?? selected
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  useMapEvents({
    // Sorts the pins for where the map is heading, not where it was.
    zoomanim: (e) => setZoom(e.zoom),
    zoomend: () => setZoom(map.getZoom()),
  })

  const { groups, singles } = useMemo(() => {
    const found: { at: L.Point; places: MappedPlace[] }[] = []
    // The chosen place comes first, so that it's never hidden in a group.
    const ordered = [...places].sort(
      (a, b) => Number(b.id === chosen) - Number(a.id === chosen)
    )
    for (const place of ordered) {
      const at = map.project([place.latitude, place.longitude], zoom)
      const near = found.find(
        (g) => g.at.distanceTo(at) < OVERLAP && g.places[0].id !== chosen
      )
      if (near && zoom < map.getMaxZoom()) near.places.push(place)
      else found.push({ at, places: [place] })
    }
    const most = zoom >= SPREAD_ZOOM ? MAX_SPREAD : 1
    const alone = found.flatMap((g) => (g.places.length <= most ? g.places : []))
    const spots = alone.map((p) => map.project([p.latitude, p.longitude], zoom))
    const pins =
      zoom >= SPREAD_ZOOM ? spread(spots, alone[0]?.id === chosen ? 1 : 0) : spots
    return {
      groups: found.flatMap((g) => (g.places.length > most ? [g.places] : [])),
      singles: alone.map((place, i) => ({
        place,
        pin: map.unproject(pins[i], zoom),
        // Too small a nudge to be worth a line.
        moved: pins[i].distanceTo(spots[i]) > 6,
      })),
    }
  }, [places, chosen, zoom, map])

  return (
    <>
      {groups.map((group) => (
        <Marker
          key={group.map((p) => p.id).join()}
          position={[group[0].latitude, group[0].longitude]}
          icon={groupIcon(group.length)}
          title={`${group.length} places close together, zoom in`}
          eventHandlers={{
            click: () =>
              map.fitBounds(
                L.latLngBounds(group.map((p) => [p.latitude, p.longitude])),
                { padding: [60, 60], maxZoom: Math.min(19, map.getZoom() + 3) }
              ),
          }}
        />
      ))}
      {singles.map(({ place, pin, moved }) => (
        <Fragment key={place.id}>
          {moved && (
            <>
              <Polyline
                positions={[pin, [place.latitude, place.longitude]]}
                pathOptions={LEASH}
              />
              <CircleMarker
                center={[place.latitude, place.longitude]}
                radius={5}
                pathOptions={SPOT}
              />
            </>
          )}
          <Marker
            position={pin}
            icon={placeIcon(place, place.id === chosen)}
            title={place.name}
            zIndexOffset={place.id === chosen ? 1000 : 0}
            eventHandlers={
              place.id === selected ? { add: (e) => e.target.openPopup() } : undefined
            }
          >
            <Popup>
              <div className="flex flex-col gap-0.5 text-base leading-snug">
                <strong className="text-lg font-extrabold leading-tight">
                  {place.name}
                </strong>
                <span>{typeLabel(place)}</span>
                <Score average={place.avgRating} reviews={place.postCount} />
                <Price place={place} />
                <span className="flex flex-wrap gap-x-4 font-bold">
                  <a
                    href={directionsUrl(place)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center underline"
                  >
                    Directions
                  </a>
                  {place.id !== current && (
                    <Link
                      to={`/location/${place.id}`}
                      className="inline-flex min-h-11 items-center underline"
                    >
                      Open place
                    </Link>
                  )}
                </span>
              </div>
            </Popup>
          </Marker>
        </Fragment>
      ))}
    </>
  )
}

const LEASH = { color: 'var(--color-ink)', weight: 2.5, interactive: false }
const SPOT = {
  color: 'var(--color-white)',
  weight: 2,
  fillColor: 'var(--color-ink)',
  fillOpacity: 1,
  interactive: false,
}

const PIN =
  'flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-3 border-white bg-ink text-lg font-extrabold text-white ring-2'

function groupIcon(n: number): L.DivIcon {
  return L.divIcon({
    className: 'pr-pin',
    html: `<span class="${PIN} ring-ink">${n}</span>`,
    iconSize: [48, 48],
  })
}

function placeIcon(place: MappedPlace, current: boolean): L.DivIcon {
  const pin = document.createElement('span')
  pin.className = `${PIN} ${current ? 'ring-4 ring-flame' : 'ring-ink'}`
  const photo = place.photos[0]
  if (photo) {
    const img = document.createElement('img')
    img.onerror = () => showFullPhoto(img, photo)
    img.src = smallUrl(photo)
    img.alt = ''
    img.className = 'h-full w-full object-cover'
    pin.append(img)
  } else {
    pin.innerHTML = iconSvg(place.category)
  }
  return L.divIcon({
    className: 'pr-pin',
    html: pin,
    iconSize: [48, 48],
    popupAnchor: [0, -22],
  })
}
