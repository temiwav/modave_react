import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { authService, type AuthSession } from '@/services/auth'

export interface AuthContextValue {
  session: AuthSession | null
  isSignedIn: boolean
  signIn: (email: string, password: string) => Promise<{ ok: boolean; reason?: string }>
  signUp: (name: string, email: string, password: string) => Promise<{ ok: boolean; reason?: string }>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; reason?: string }>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

/** Phase-1 mock auth — localStorage session via authService. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => authService.current())

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await authService.signIn(email, password)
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

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isSignedIn: session != null,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
    }),
    [session, signIn, signUp, signOut, requestPasswordReset],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
