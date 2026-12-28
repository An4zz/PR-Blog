import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { Viewer } from '../lib/permissions'
import { useProfiles } from '../hooks/useProfiles'
import { resetLink } from '../lib/resetLink'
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
  signOut: () => Promise<void>
  /** Emails a link for choosing a new password. */
  sendPasswordReset: (email: string) => Promise<void>
  /** Changes the logged-in account's password. */
  updatePassword: (password: string) => Promise<void>
  /** This visit came from a reset link that was used, expired or broken. */
  resetLinkFailed: boolean
}

const AuthContext = createContext<AuthState | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { profiles } = useProfiles()
  const [session, setSession] = useState<Session | null>(null)
  // Only start in a loading state if there's a session to restore.
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const [resetLinkFailed, setResetLinkFailed] = useState(
    resetLink !== null && resetLink.tokens === null
  )

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    const tokens = resetLink?.tokens
    const restoring = tokens
      ? supabase.auth.setSession(tokens)
      : supabase.auth.getSession()
    restoring.then(({ data, error }) => {
      if (!active) return
      // If a reset link fails, whoever was already logged in stays logged in.
      if (tokens && error) setResetLinkFailed(true)
      else setSession(data.session)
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

  async function signOut() {
    await supabase.auth.signOut()
  }

  async function sendPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      // The site's own address, which Supabase must list under Redirect URLs.
      redirectTo: window.location.origin + window.location.pathname,
    })
    if (error) throw error
  }

  async function updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        displayName:
          (userId !== null && profiles.get(userId)?.name) ||
          // Until setup.sql has added profiles, or this one has loaded.
          (session?.user.user_metadata.name as string | undefined) ||
          'Anonymous',
        viewer: { userId, isAdmin: userId !== null && adminId === userId },
        loading,
        configured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        sendPasswordReset,
        updatePassword,
        resetLinkFailed,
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
