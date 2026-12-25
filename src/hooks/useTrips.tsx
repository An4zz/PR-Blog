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
import type { TripWithDetails } from '../lib/types'
import { fetchTrips } from '../data/trips'
import { useProfiles } from './useProfiles'
import { friendlyError } from '../lib/errors'
import { useAuth } from '../context/AuthContext'

interface TripsState {
  trips: TripWithDetails[]
  loading: boolean
  error: string | null
  reload: () => Promise<void>
}

const TripsContext = createContext<TripsState | undefined>(undefined)

/**
 * Loads the trips this person can see and shares them across the site. Reloads
 * when they log in or out (which changes what they can see) and when they come
 * back to the tab, to pick up what others on the trip have changed.
 */
export function TripsProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const { profiles, withName } = useProfiles()
  const [saved, setTrips] = useState<TripWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Only the latest request may update state, so a slow, older one can't undo a
  // newer one or show one account's plans to the next.
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latest.current
    try {
      const data = await fetchTrips()
      if (request !== latest.current) return
      setTrips(data)
      setError(null)
    } catch (e) {
      if (request === latest.current) setError(friendlyError(e))
    } finally {
      if (request === latest.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch
    void reload()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      // Drop the previous account's private plans straight away.
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a counter, not a node
      latest.current++
      setTrips([])
      setLoading(true)
    }
  }, [authLoading, userId, reload])

  const trips = useMemo(
    () =>
      saved.map((trip) => ({
        ...trip,
        items: trip.items.map(withName),
        members: trip.members.map((m) => ({
          ...m,
          name: (m.user_id !== null && profiles.get(m.user_id)?.name) || m.name,
        })),
      })),
    [saved, profiles, withName]
  )

  return (
    <TripsContext.Provider value={{ trips, loading, error, reload }}>
      {children}
    </TripsContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTrips(): TripsState {
  const ctx = useContext(TripsContext)
  if (!ctx) throw new Error('useTrips must be used within a TripsProvider')
  return ctx
}
