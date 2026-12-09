import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Customer } from '@/types'
import type { AuthResult, AuthSession } from '@/services/auth'
import { toCustomer } from './mappers'
import type { ProfileRow } from './rows'

/**
 * Supabase Auth implementation. The profiles table carries app-level data;
 * auth.users carries identity. Role is read from profiles — never trusted
 * from client state.
 */
async function loadProfile(user: User): Promise<Customer> {
  const { data, error } = await supabase()
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()
  if (error || !data) {
    // Profile row missing (pre-migration project or trigger not yet run) —
    // degrade to a metadata-derived customer rather than blocking sign-in.
    const meta = user.user_metadata ?? {}
    return {
      id: user.id,
      name: String(meta.full_name ?? meta.name ?? user.email?.split('@')[0] ?? 'Customer'),
      email: user.email ?? '',
      status: 'active',
      role: 'customer',
    }
  }
  return toCustomer(data as ProfileRow, user.email ?? '')
}

export async function sessionFromAuth(session: Session | null): Promise<AuthSession | null> {
  if (!session?.user) return null
  const customer = await loadProfile(session.user)
  return { uid: session.user.id, customer }
}

export const supabaseAuthService = {
  /** Hydrate session state — called by AuthProvider on mount/auth changes. */
  async hydrate(): Promise<AuthSession | null> {
    const { data } = await supabase().auth.getSession()
    if (!data.session?.user) return null
    return { uid: data.session.user.id, customer: await loadProfile(data.session.user) }
  },

  onAuthChange(callback: (session: AuthSession | null) => void) {
    const { data } = supabase().auth.onAuthStateChange(async (_event, session) => {
      callback(await sessionFromAuth(session))
    })
    return () => data.subscription.unsubscribe()
  },

  async signIn(email: string, password: string): Promise<AuthResult> {
    const { data, error } = await supabase().auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) return { ok: false, reason: 'Incorrect email or password.' }
    const session = await sessionFromAuth(data.session)
    return session ? { ok: true, session } : { ok: false, reason: 'Could not start a session.' }
  },

  async signUp(name: string, email: string, password: string): Promise<AuthResult> {
    const { data, error } = await supabase().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() } },
    })
    if (error) return { ok: false, reason: error.message }
    if (!data.session) {
      // Email confirmation enabled — profile trigger still ran server-side.
      return { ok: true }
    }
    const session = await sessionFromAuth(data.session)
    return session ? { ok: true, session } : { ok: false, reason: 'Could not start a session.' }
  },

  /**
   * Google OAuth — redirects to Google and returns through redirectTo. The
   * session materializes via onAuthStateChange on return; handle_new_user
   * creates the profile row server-side.
   */
  async signInWithGoogle(): Promise<AuthResult> {
    const { error } = await supabase().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/account`,
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    })
    if (error) return { ok: false, reason: 'Google sign-in could not start — try again.' }
    return { ok: true }
  },

  async signOut() {
    await supabase().auth.signOut()
  },

  async requestPasswordReset(email: string): Promise<AuthResult> {
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) return { ok: false, reason: 'Enter a valid email address.' }
    return { ok: true }
  },

  /** Set a new password — requires a recovery session (from the email link). */
  async updatePassword(password: string): Promise<AuthResult> {
    const { error } = await supabase().auth.updateUser({ password })
    if (error) return { ok: false, reason: error.message }
    return { ok: true }
  },

  async updateProfile(patch: { fullName?: string; phone?: string }): Promise<AuthResult> {
    const { data: userData } = await supabase().auth.getUser()
    const user = userData.user
    if (!user) return { ok: false, reason: 'You are signed out.' }
    const { error } = await supabase()
      .from('profiles')
      .update({ full_name: patch.fullName, phone: patch.phone })
      .eq('id', user.id)
    if (error) return { ok: false, reason: 'Could not save your profile.' }
    const session = await this.hydrate()
    return session ? { ok: true, session } : { ok: true }
  },
}
