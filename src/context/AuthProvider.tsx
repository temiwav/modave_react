import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { isSupabaseConfigured } from '@/lib/supabase'
import { authService, type AuthSession } from '@/services/auth'
import { supabaseAuthService } from '@/services/supabase/auth.service'

export interface AuthContextValue {
  session: AuthSession | null
  isSignedIn: boolean
  /** False until the initial Supabase session restore completes. */
  isReady: boolean
  signIn: (email: string, password: string) => Promise<{ ok: boolean; reason?: string }>
  signInWithGoogle: () => Promise<{ ok: boolean; reason?: string }>
  signUp: (name: string, email: string, password: string) => Promise<{ ok: boolean; reason?: string }>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; reason?: string }>
  updatePassword: (password: string) => Promise<{ ok: boolean; reason?: string }>
  updateProfile: (patch: { fullName?: string; phone?: string }) => Promise<{ ok: boolean; reason?: string }>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

const SUPABASE = isSupabaseConfigured()

/**
 * Supabase Auth when configured (server-verified sessions, profile rows);
 * localStorage mock session otherwise. `isReady` guards flashes of
 * signed-out UI while the real session restores.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => authService.current())
  const [isReady, setIsReady] = useState(!SUPABASE)

  useEffect(() => {
    if (!SUPABASE) return
    let mounted = true
    const hydrate = async () => {
      const s = await supabaseAuthService.hydrate().catch(() => null)
      if (mounted) {
        setSession(s)
        setIsReady(true)
      }
    }
    void hydrate()
    const unsubscribe = supabaseAuthService.onAuthChange((s) => {
      if (mounted) setSession(s)
    })
    return () => {
      mounted = false
      unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await authService.signIn(email, password)
    if (result.ok && result.session) setSession(result.session)
    return { ok: result.ok, reason: result.reason }
  }, [])

  const signInWithGoogle = useCallback(async () => {
    const result = await authService.signInWithGoogle()
    if (result.ok && result.session) setSession(result.session)
    return { ok: result.ok, reason: result.reason }
  }, [])

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const result = await authService.signUp(name, email, password)
    if (result.ok && result.session) setSession(result.session)
    return { ok: result.ok, reason: result.reason }
  }, [])

  const signOut = useCallback(async () => {
    await authService.signOut()
    setSession(null)
  }, [])

  const requestPasswordReset = useCallback(
    (email: string) => authService.requestPasswordReset(email),
    [],
  )

  const updatePassword = useCallback(
    (password: string) => authService.updatePassword(password),
    [],
  )

  const updateProfile = useCallback(async (patch: { fullName?: string; phone?: string }) => {
    const result = await authService.updateProfile(patch)
    if (result.ok && result.session) setSession(result.session)
    return { ok: result.ok, reason: result.reason }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isSignedIn: session != null,
      isReady,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
      updateProfile,
    }),
    [session, isReady, signIn, signInWithGoogle, signUp, signOut, requestPasswordReset, updatePassword, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
