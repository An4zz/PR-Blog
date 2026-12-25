import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { fetchProfiles } from '../data/profiles'
import { friendlyError } from '../lib/errors'
import type { Profile } from '../lib/types'

interface ProfilesState {
  /** By account id. People who haven't picked a picture aren't in here. */
  profiles: ReadonlyMap<string, Profile>
  loading: boolean
  /** Only the profile page shows this; elsewhere people just get an initial. */
  error: string | null
  /** Show a profile that was just saved. */
  setProfile: (profile: Profile) => void
}

const ProfilesContext = createContext<ProfilesState | undefined>(undefined)

/** Loads everyone's profile picture once, for use beside their name. */
export function ProfilesProvider({ children }: { children: ReactNode }) {
  const [profiles, setProfiles] = useState<ReadonlyMap<string, Profile>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetchProfiles()
      .then((all) => active && setProfiles(new Map(all.map((p) => [p.user_id, p]))))
      .catch((e) => active && setError(friendlyError(e)))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  const setProfile = useCallback(
    (profile: Profile) =>
      setProfiles((all) => new Map(all).set(profile.user_id, profile)),
    []
  )

  return (
    <ProfilesContext.Provider value={{ profiles, loading, error, setProfile }}>
      {children}
    </ProfilesContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProfiles(): ProfilesState {
  const ctx = useContext(ProfilesContext)
  if (!ctx) throw new Error('useProfiles must be used within a ProfilesProvider')
  return ctx
}
