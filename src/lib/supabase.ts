import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

/**
 * Centralized Supabase client — the only place the SDK is instantiated.
 * Only the publishable (anon-tier) key is used; service-role credentials
 * never exist in this codebase.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export function isSupabaseConfigured(): boolean {
  return Boolean(url?.startsWith('http') && publishableKey)
}

let client: SupabaseClient<Database> | null = null

/** Lazy singleton — throws a clear error when env config is absent. */
export function supabase(): SupabaseClient<Database> {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and ' +
        'VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
    )
  }
  client ??= createClient<Database>(url!, publishableKey!)
  return client
}

/**
 * Try a Supabase-backed operation; on backend-absent errors (table or
 * function not deployed yet — 42P01/PGRST schema errors, network failures,
 * missing Edge Functions) log and run the mock fallback instead, so the
 * app stays functional while the backend rolls out incrementally.
 */
export async function withFallback<T>(
  remote: () => Promise<T>,
  fallback: () => Promise<T>,
): Promise<T> {
  if (!isSupabaseConfigured()) return fallback()
  try {
    return await remote()
  } catch (error) {
    console.warn('[supabase] remote call failed, using mock fallback:', error)
    return fallback()
  }
}
