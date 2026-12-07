import { customers } from '@/data/customers'
import { appStore, STORAGE_KEYS } from '@/lib/storage'
import type { Customer } from '@/types'

/**
 * Auth service boundary. Phase 1 keeps a mock session in localStorage —
 * sign-in accepts any well-formed credentials and returns a demo customer.
 * Phase 2: replace internals with Supabase Auth (email/password + OAuth),
 * map the session to `auth.users` and load the customer profile row.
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

export const authService = {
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

  /** Mock reset — always "sends" successfully for a valid email. */
  async requestPasswordReset(email: string): Promise<AuthResult> {
    await delay()
    if (!email.includes('@')) return { ok: false, reason: 'Enter a valid email address.' }
    return { ok: true }
  },
}
