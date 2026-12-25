import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MapContainer,
  Marker,
  Polygon,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import Score from './Score'
import { getCategory } from '../data/categories'
import { iconSvg } from '../lib/icons'
import { PR_CENTER, PR_ZOOM } from '../lib/leaflet'
import { directionsUrl, type MappedPlace } from '../lib/places'

type Outline = [lat: number, lng: number][]

/** Every town's border. Only fetched once a street map is opened. */
const loadOutlines = () =>
  import('../data/townOutlines.json').then(
    (m) => m.default as unknown as Record<string, Outline[]>
  )

interface Props {
  /** Everything to pin. */
  places: MappedPlace[]
  /** What to open on; everything when left out. */
  focus?: MappedPlace[]
  /** The town to outline. */
  town: string | null
  /** The place whose own page this is on. */
  current?: string
}

/** A zoomable street map with a photo pin for each place. */
export default function StreetMap({ places, focus = places, town, current }: Props) {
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

  const outline = town && outlines?.[town]
  const line = { color: '#e8412f', fill: false, interactive: false }

  return (
    <MapContainer
      center={PR_CENTER}
      zoom={PR_ZOOM}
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
      <Focus places={focus} town={town} />
      <Pins places={places} current={current} />
    </MapContainer>
  )
}

/** Moves the map to the chosen places whenever the choice changes. */
function Focus({ places, town }: { places: MappedPlace[]; town: string | null }) {
  const map = useMap()
  const key = `${town} ${places.map((p) => p.id).join(',')}`
  useEffect(() => {
    if (places.length === 0) return
    map.fitBounds(L.latLngBounds(places.map((p) => [p.latitude, p.longitude])), {
      padding: [60, 60],
      maxZoom: 15,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

const OVERLAP = 42

/** Places that would overlap at this zoom share one numbered pin. */
function Pins({ places, current }: { places: MappedPlace[]; current?: string }) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) })

  const groups = useMemo(() => {
    const found: { at: L.Point; places: MappedPlace[] }[] = []
    // The current place comes first, so that it's never hidden in a group.
    const ordered = [...places].sort(
      (a, b) => Number(b.id === current) - Number(a.id === current)
    )
    for (const place of ordered) {
      const at = map.project([place.latitude, place.longitude], zoom)
      const near = found.find(
        (g) => g.at.distanceTo(at) < OVERLAP && g.places[0].id !== current
      )
      if (near && zoom < map.getMaxZoom()) near.places.push(place)
      else found.push({ at, places: [place] })
    }
    return found.map((g) => g.places)
  }, [places, current, zoom, map])

  return groups.map((group) => {
    const [place] = group
    if (group.length > 1) {
      return (
        <Marker
          key={group.map((p) => p.id).join()}
          position={[place.latitude, place.longitude]}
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
      )
    }
    return (
      <Marker
        key={place.id}
        position={[place.latitude, place.longitude]}
        icon={placeIcon(place, place.id === current)}
        title={place.name}
        zIndexOffset={place.id === current ? 1000 : 0}
      >
        <Popup>
          <div className="flex flex-col gap-0.5 text-base leading-snug">
            <strong className="text-lg font-extrabold leading-tight">
              {place.name}
            </strong>
            <span>{getCategory(place.category).label}</span>
            <Score average={place.avgRating} reviews={place.postCount} />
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
    )
  })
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
    img.src = photo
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
