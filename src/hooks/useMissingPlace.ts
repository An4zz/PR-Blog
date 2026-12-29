import { isCalled } from '../lib/names'
import { useLocations } from './useLocations'

/** What was typed, trimmed, when no place on the blog goes by that name. */
export function useMissingPlace(typed: string): string | null {
  const { locations, loading, error } = useLocations()
  const name = typed.trim()
  // Until the places have loaded, there's no telling what's missing.
  if (loading || error || name.length < 2) return null
  return locations.some((l) => isCalled(l, name)) ? null : name
}

/** The add screen, starting with this name. */
export function addPlacePath(name: string): string {
  return `/add?name=${encodeURIComponent(name)}`
}
