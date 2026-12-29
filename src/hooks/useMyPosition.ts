import { useCallback, useEffect, useState } from 'react'
import type { Point } from '../lib/find'
import { townAt } from '../lib/regions'

type MyPosition =
  | { status: 'finding' | 'denied' | 'failed' | 'away'; point: null }
  | { status: 'found'; point: Point }

/** Kept while the site is open, so that coming back to a list doesn't start over. */
let last: MyPosition | null = null

/** Where the viewer is in Puerto Rico. Only asks the browser when `wanted`. */
export function useMyPosition(wanted: boolean) {
  const [position, setPosition] = useState<MyPosition>(
    last ?? { status: 'finding', point: null }
  )

  const locate = useCallback(() => {
    const settle = (next: MyPosition) => {
      last = next.status === 'found' ? next : null
      setPosition(next)
    }
    if (!('geolocation' in navigator)) {
      queueMicrotask(() => settle({ status: 'failed', point: null }))
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude: lat, longitude: lng } }) =>
        settle(
          townAt(lat, lng)
            ? { status: 'found', point: { lat, lng } }
            : { status: 'away', point: null }
        ),
      (error) =>
        settle({
          status: error.code === error.PERMISSION_DENIED ? 'denied' : 'failed',
          point: null,
        }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 120_000 }
    )
  }, [])

  useEffect(() => {
    if (wanted) locate()
  }, [wanted, locate])

  return { ...position, locate }
}
