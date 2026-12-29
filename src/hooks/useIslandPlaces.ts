import { useEffect, useState } from 'react'
import { loadIslandPlaces, type IslandPlaces } from '../data/islandPlaces'

/** The list of places around the island, loaded once it's `wanted`. */
export function useIslandPlaces(wanted: boolean) {
  const [places, setPlaces] = useState<IslandPlaces | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!wanted || places) return
    let current = true
    loadIslandPlaces().then(
      (loaded) => {
        if (!current) return
        setPlaces(loaded)
        setFailed(false)
      },
      () => current && setFailed(true)
    )
    return () => {
      current = false
    }
  }, [wanted, places])

  return { places, failed }
}
