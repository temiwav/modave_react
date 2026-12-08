// manage-staff — staff listing + role assignment.
// admin may assign customer/manager/content_manager/admin; only super_admin
// may grant or revoke super_admin. The assign_staff_role RPC re-checks the
// same rules when a real caller JWT is present; here the service role calls
// it, so this function enforces the gate itself. verify_jwt stays ON.
import {
  callerRole,
  callerUser,
  errReason,
  json,
  preflight,
  rateLimit,
  serviceClient,
} from '../_shared/supabase.ts'

const ASSIGNABLE = new Set(['customer', 'manager', 'content_manager', 'admin', 'super_admin'])

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'manage-staff', 30, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const user = await callerUser(req)
  if (!user) return json(req, { ok: false, reason: 'Sign in required.' }, 401)
  const role = await callerRole(user)
  if (role !== 'admin' && role !== 'super_admin') {
    return json(req, { ok: false, reason: 'Administrator access required.' }, 403)
  }

  let body: { action?: unknown; userId?: unknown; role?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }
  const action = String(body.action ?? '')
  const sb = serviceClient()

  try {
    if (action === 'list') {
      const { data: profiles, error } = await sb
        .from('profiles')
        .select('id, full_name, role, status, created_at')
        .order('created_at', { ascending: false })
        .limit(200)
      if (error) throw new Error(error.message)
      // Emails live in auth.users — merge for display.
      const { data: auth } = await sb.auth.admin.listUsers({ perPage: 1000 })
      const emails = new Map((auth?.users ?? []).map((u) => [u.id, u.email ?? '']))
      return json(req, {
        ok: true,
        staff: (profiles ?? []).map((p) => ({ ...p, email: emails.get(p.id) ?? '' })),
      })
    }

    if (action === 'assign') {
      const userId = String(body.userId ?? '')
      const newRole = String(body.role ?? '')
      if (!/^[0-9a-f-]{36}$/i.test(userId)) {
        return json(req, { ok: false, reason: 'Invalid user id.' }, 400)
      }
      if (!ASSIGNABLE.has(newRole)) {
        return json(req, { ok: false, reason: 'Invalid role.' }, 400)
      }
      const { data: target } = await sb
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .maybeSingle()
      if (!target) return json(req, { ok: false, reason: 'User profile not found.' }, 404)
      if (
        role !== 'super_admin' &&
        (newRole === 'super_admin' || target.role === 'super_admin')
      ) {
        return json(req, { ok: false, reason: 'Only a super admin can manage super admin roles.' }, 403)
      }
      const { data, error } = await sb.rpc('assign_staff_role', {
        p_user_id: userId,
        p_role: newRole,
      })
      if (error) throw new Error(error.message)
      return json(req, { ok: true, ...(data as Record<string, unknown>) })
    }

    return json(req, { ok: false, reason: 'Unknown action.' }, 400)
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Could not update staff roles.') }, 400)
  }
})
