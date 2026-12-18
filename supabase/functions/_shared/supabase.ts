// Shared helpers for Modave Edge Functions.
// Deno runtime — imports resolve via jsr:/npm: specifiers.
import { createClient, type SupabaseClient, type User } from 'jsr:@supabase/supabase-js@2'

export function serviceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error('Edge Function environment is not configured.')
  return createClient(url, key, { auth: { persistSession: false } })
}

/**
 * Resolve the caller's auth user from a Bearer JWT, or null for guests.
 * Client-supplied user ids are never trusted — identity only comes from
 * a token verified by Supabase Auth.
 */
export async function callerUser(req: Request): Promise<User | null> {
  const header = req.headers.get('authorization') ?? ''
  const token = header.replace(/^bearer\s+/i, '').trim()
  if (!token) return null
  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
  if (!anonKey) return null
  const client = createClient(url, anonKey, { auth: { persistSession: false } })
  const { data, error } = await client.auth.getUser(token)
  return error ? null : data.user
}

const STAFF_ROLES = new Set(['manager', 'content_manager', 'admin', 'super_admin'])
const ADMIN_ROLES = new Set(['admin', 'super_admin'])

/** The caller's database role — the only trusted authorization source. */
export async function callerRole(user: User | null): Promise<string | null> {
  if (!user) return null
  const { data } = await serviceClient()
    .from('profiles')
    .select('role, status')
    .eq('id', user.id)
    .maybeSingle()
  return data?.status === 'active' ? (data?.role ?? null) : null
}

/** True when the verified user has any staff-tier profile role. */
export async function isStaffUser(user: User | null): Promise<boolean> {
  const role = await callerRole(user)
  return role !== null && STAFF_ROLES.has(role)
}

/** True for admin/super_admin — payments, credentials and staff roles. */
export async function isAdminUser(user: User | null): Promise<boolean> {
  const role = await callerRole(user)
  return role !== null && ADMIN_ROLES.has(role)
}

/**
 * Read a provider credential. Order: Supabase Vault (managed via the
 * admin Integrations UI) → Edge Function secret env fallback. Values are
 * cached briefly per-isolate; secrets are never returned to clients.
 */
const secretCache = new Map<string, { value: string; at: number }>()

export async function providerSecret(
  sb: SupabaseClient,
  provider: 'alatpay' | 'bachs' | 'resend',
  key: string,
  envFallback?: string,
): Promise<string> {
  const cacheKey = `${provider}:${key}`
  const cached = secretCache.get(cacheKey)
  if (cached && Date.now() - cached.at < 60_000) return cached.value
  let value = ''
  try {
    const { data } = await sb.rpc('get_provider_secret', {
      p_provider: provider,
      p_key: key,
    })
    value = typeof data === 'string' ? data.trim() : ''
  } catch {
    value = ''
  }
  if (!value && envFallback) value = (Deno.env.get(envFallback) ?? '').trim()
  secretCache.set(cacheKey, { value, at: Date.now() })
  return value
}

// ---------- HTTP helpers ------------------------------------------------------

const allowedOrigins = (): string[] =>
  (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean)

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  const allowed = allowedOrigins()
  // Exact-origin allowlist when configured; '*' is acceptable only for
  // local development (functions carry no cookies — CORS is browser gating).
  const allow = allowed.length ? (allowed.includes(origin) ? origin : 'null') : '*'
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...corsHeaders(req) },
  })
}

export function preflight(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
  return null
}

export function errReason(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof Error && error.message) {
    // PL/pgSQL validation errors surface with a P0001/prefix — pass through
    // the human-readable message; hide internals otherwise.
    if (!/stack|internal|deno|typescript/i.test(error.message)) return error.message
  }
  return fallback
}

// ---------- naive per-IP rate limiting (per-isolate) --------------------------

const hits = new Map<string, number[]>()

export function rateLimit(req: Request, bucket: string, limit: number, windowMs: number): boolean {
  const key = `${bucket}:${req.headers.get('x-forwarded-for') ?? 'local'}`
  const now = Date.now()
  const windowStart = now - windowMs
  const list = (hits.get(key) ?? []).filter((t) => t > windowStart)
  if (list.length >= limit) {
    hits.set(key, list)
    return false
  }
  list.push(now)
  hits.set(key, list)
  return true
}
