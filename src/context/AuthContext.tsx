import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { Viewer } from '../lib/permissions'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

interface AuthState {
  session: Session | null
  user: User | null
  /** The name shown on what this account posts. */
  displayName: string
  /** For permission checks; see lib/permissions. */
  viewer: Viewer
  loading: boolean
  configured: boolean
  signIn: (email: string, password: string) => Promise<void>
  /** Returns true if a session was created immediately (email confirmation off). */
  signUp: (email: string, password: string, name: string) => Promise<boolean>
  /** Renames this account, and everything it posted under its old name. */
  changeName: (name: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  // Only start in a loading state if there's a session to restore.
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user.id ?? null
  const [adminId, setAdminId] = useState<string | null>(null)

  // Remember which account is an admin rather than a plain flag, so the answer
  // for one account can never apply to the next one that logs in.
  useEffect(() => {
    if (!userId) return
    let active = true
    supabase.rpc('is_admin').then(({ data }) => {
      if (active) setAdminId(data === true ? userId : null)
    })
    return () => {
      active = false
    }
  }, [userId])

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  async function signUp(email: string, password: string, name: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } },
    })
    if (error) throw error
    // A session is returned only when email confirmation is disabled; otherwise
    // the user must confirm via email before they can sign in.
    return Boolean(data.session)
  }

  async function changeName(name: string) {
    // Past posts go first: they're matched by the old name, so if the second
    // step fails, trying again still finishes the job.
    const renamed = await supabase.rpc('change_name', { new_name: name })
    if (renamed.error) throw renamed.error
    const { error } = await supabase.auth.updateUser({ data: { name } })
    if (error) throw error
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        displayName:
          (session?.user.user_metadata.name as string | undefined) || 'Anonymous',
        viewer: { userId, isAdmin: userId !== null && adminId === userId },
        loading,
        configured: isSupabaseConfigured,
        signIn,
        signUp,
        changeName,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
