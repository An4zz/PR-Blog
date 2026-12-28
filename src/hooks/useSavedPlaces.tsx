import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '../context/AuthContext'
import { fetchSavedPlaces, setSavedPlace } from '../data/savedPlaces'
import { friendlyError } from '../lib/errors'
import type { LocationWithStats } from '../lib/types'
import { useLocations } from './useLocations'

interface SavedPlacesState {
  /** The viewer's "Want to go" list, newest first. */
  savedPlaces: LocationWithStats[]
  isSaved: (locationId: string) => boolean
  /** Shows the change straight away, and undoes it and throws if it can't be saved. */
  setSaved: (locationId: string, saved: boolean) => Promise<void>
  /** False when logged out, still loading, or the database doesn't have the list yet. */
  ready: boolean
  loading: boolean
  error: string | null
}

const SavedPlacesContext = createContext<SavedPlacesState | undefined>(undefined)

/** Loads the viewer's own "Want to go" list and shares it across the site. */
export function SavedPlacesProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const { locations } = useLocations()
  const [ids, setIds] = useState<string[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Counts loads and changes, so that a load can't undo a change made after it began.
  const latest = useRef(0)

  useEffect(() => {
    if (authLoading) return
    async function load() {
      const request = ++latest.current
      try {
        const data = userId === null ? null : await fetchSavedPlaces()
        if (request !== latest.current) return
        setIds(data)
        setError(null)
      } catch (e) {
        if (request === latest.current) setError(friendlyError(e))
      } finally {
        if (request === latest.current) setLoading(false)
      }
    }
    void load()
    // Picks up places saved on another device.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      // Drop the previous account's list straight away.
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a counter, not a node
      latest.current++
      setIds(null)
      setError(null)
      setLoading(true)
    }
  }, [authLoading, userId])

  const setSaved = useCallback(async (locationId: string, saved: boolean) => {
    const show = (on: boolean) => {
      latest.current++
      setLoading(false)
      setIds((all) => {
        if (all === null) return null // logged out in the meantime
        const others = all.filter((id) => id !== locationId)
        return on ? [locationId, ...others] : others
      })
    }
    show(saved)
    try {
      await setSavedPlace(locationId, saved)
    } catch (e) {
      show(!saved)
      throw e
    }
  }, [])

  const value = useMemo<SavedPlacesState>(() => {
    const byId = new Map(locations.map((l) => [l.id, l]))
    return {
      savedPlaces: (ids ?? []).flatMap((id) => byId.get(id) ?? []),
      isSaved: (id) => ids?.includes(id) ?? false,
      setSaved,
      ready: ids !== null,
      loading,
      error,
    }
  }, [ids, locations, setSaved, loading, error])

  return (
    <SavedPlacesContext.Provider value={value}>{children}</SavedPlacesContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSavedPlaces(): SavedPlacesState {
  const ctx = useContext(SavedPlacesContext)
  if (!ctx) throw new Error('useSavedPlaces must be used within a SavedPlacesProvider')
  return ctx
}
