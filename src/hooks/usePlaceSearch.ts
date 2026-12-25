import { useEffect, useState } from 'react'
import { PR_CENTER } from '../lib/leaflet'

export interface PlaceResult {
  /** Short name, e.g. "Crash Boat Beach". */
  name: string
  /** Name with street, city and so on, to tell results apart. */
  label: string
  lat: number
  lng: number
}

/** Build a readable label from a Photon GeoJSON feature's properties. */
function labelFor(props: Record<string, unknown>): string {
  const parts = [
    props.name,
    props.street,
    props.city ?? props.county,
    props.state,
    props.country,
  ].filter(Boolean) as string[]
  // De-duplicate consecutive repeats (e.g. name === city).
  return parts.filter((p, i) => p !== parts[i - 1]).join(', ')
}

async function searchPlaces(q: string, signal: AbortSignal): Promise<PlaceResult[]> {
  const url =
    'https://photon.komoot.io/api/?limit=5&lang=en' +
    `&lat=${PR_CENTER[0]}&lon=${PR_CENTER[1]}` +
    '&q=' +
    encodeURIComponent(q)
  const res = await fetch(url, { signal })
  const data = res.ok ? await res.json() : { features: [] }
  const features = (data.features ?? []) as Array<{
    geometry: { coordinates: [number, number] }
    properties: Record<string, unknown>
  }>
  return features.map((f) => {
    const label = labelFor(f.properties)
    return {
      name: label.split(',')[0],
      label,
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
    }
  })
}

/**
 * Debounced place search via Photon (komoot) — a free, no-key, CORS-friendly
 * geocoder built for browser autocomplete. Results are biased toward Puerto
 * Rico but not restricted, so any place can be found.
 */
export function usePlaceSearch(query: string) {
  const q = query.trim()
  const active = q.length >= 3
  const [found, setFound] = useState<{ q: string; results: PlaceResult[] }>({
    q: '',
    results: [],
  })

  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      searchPlaces(q, abort.signal)
        .catch(() => [])
        .then((results) => {
          if (!abort.signal.aborted) setFound({ q, results })
        })
    }, 500)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [q, active])

  const searched = active && found.q === q
  return {
    results: active ? found.results : [],
    searching: active && !searched,
    searched,
  }
}
