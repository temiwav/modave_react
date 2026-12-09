import { customers } from '@/data/customers'
import { appStore, STORAGE_KEYS } from '@/lib/storage'
import { isSupabaseConfigured } from '@/lib/supabase'
import { supabaseAuthService } from '@/services/supabase/auth.service'
import type { Customer } from '@/types'

/**
 * Auth service boundary — Supabase Auth when configured, else the mock
 * localStorage session. Sessions hydrate asynchronously when Supabase is
 * active (see AuthProvider); `current()` only reflects the mock backend.
 */
export interface AuthSession {
  uid: string
  customer: Customer
}

export interface AuthResult {
  ok: boolean
  session?: AuthSession
  reason?: string
}

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms))

const DEMO: Customer = {
  id: 'cu-001',
  name: 'Adaeze Okafor',
  email: 'adaeze.okafor@example.com',
  phone: '+234 801 234 5678',
  status: 'active',
  role: 'customer',
}

function readSession(): AuthSession | null {
  return appStore.get<AuthSession | null>(STORAGE_KEYS.session, null)
}

const mockAuthService = {
  current(): AuthSession | null {
    return readSession()
  },
  async signIn(email: string, _password: string): Promise<AuthResult> {
    await delay()
    const known = customers.find((c) => c.email.toLowerCase() === email.toLowerCase())
    const customer = known ?? { ...DEMO, email: email.trim(), name: email.split('@')[0]! }
    const session: AuthSession = { uid: customer.id, customer }
    appStore.set(STORAGE_KEYS.session, session)
    return { ok: true, session }
  },
  async signUp(name: string, email: string, _password: string): Promise<AuthResult> {
    await delay()
    const customer: Customer = {
      ...DEMO,
      id: `cu-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      email: email.trim(),
      orderCount: 0,
      totalSpent: 0,
      createdAt: new Date().toISOString(),
    }
    const session: AuthSession = { uid: customer.id, customer }
    appStore.set(STORAGE_KEYS.session, session)
    return { ok: true, session }
  },
  async signOut() {
    await delay(50)
    appStore.remove(STORAGE_KEYS.session)
  },
  async requestPasswordReset(email: string): Promise<AuthResult> {
    await delay()
    if (!email.includes('@')) return { ok: false, reason: 'Enter a valid email address.' }
    return { ok: true }
  },
  async signInWithGoogle(): Promise<AuthResult> {
    await delay()
    const session: AuthSession = { uid: DEMO.id, customer: DEMO }
    appStore.set(STORAGE_KEYS.session, session)
    return { ok: true, session }
  },
  async updatePassword(_password: string): Promise<AuthResult> {
    await delay()
    return { ok: true }
  },
  async updateProfile(patch: { fullName?: string; phone?: string }): Promise<AuthResult> {
    await delay()
    const session = readSession()
    if (!session) return { ok: false, reason: 'You are signed out.' }
    const next: AuthSession = {
      ...session,
      customer: { ...session.customer, name: patch.fullName ?? session.customer.name, phone: patch.phone ?? session.customer.phone },
    }
    appStore.set(STORAGE_KEYS.session, next)
    return { ok: true, session: next }
  },
}

export const authService = {
  /** Mock-session shortcut — Supabase mode hydrates through the provider. */
  current(): AuthSession | null {
    return isSupabaseConfigured() ? null : mockAuthService.current()
  },
  signIn: (email: string, password: string) =>
    isSupabaseConfigured() ? supabaseAuthService.signIn(email, password) : mockAuthService.signIn(email, password),
  signUp: (name: string, email: string, password: string) =>
    isSupabaseConfigured() ? supabaseAuthService.signUp(name, email, password) : mockAuthService.signUp(name, email, password),
  signOut: () =>
    isSupabaseConfigured() ? supabaseAuthService.signOut() : mockAuthService.signOut(),
  signInWithGoogle: () =>
    isSupabaseConfigured() ? supabaseAuthService.signInWithGoogle() : mockAuthService.signInWithGoogle(),
  requestPasswordReset: (email: string) =>
    isSupabaseConfigured() ? supabaseAuthService.requestPasswordReset(email) : mockAuthService.requestPasswordReset(email),
  updatePassword: (password: string) =>
    isSupabaseConfigured() ? supabaseAuthService.updatePassword(password) : mockAuthService.updatePassword(password),
  updateProfile: (patch: { fullName?: string; phone?: string }) =>
    isSupabaseConfigured() ? supabaseAuthService.updateProfile(patch) : mockAuthService.updateProfile(patch),
}
