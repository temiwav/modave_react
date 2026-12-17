// dispatch-outbound-webhooks — trusted worker for the transactional outbox.
// Callable by an authenticated admin or by a scheduler carrying the internal
// dispatch secret. verify_jwt is OFF so scheduler calls need not mint a
// customer JWT; authorization is enforced here.
import {
  callerUser,
  errReason,
  isAdminUser,
  json,
  preflight,
  rateLimit,
  serviceClient,
} from '../_shared/supabase.ts'
import { dispatchOutboundWebhooks } from '../_shared/outbound.ts'

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'dispatch-outbound-webhooks', 20, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  let body: { limit?: unknown } = {}
  if ((req.headers.get('content-type') ?? '').includes('application/json')) {
    try {
      body = (await req.json()) as typeof body
    } catch {
      return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
    }
  }

  const providedSecret = req.headers.get('x-dispatch-secret')?.trim()
  const sb = serviceClient()
  let configuredSecret = Deno.env.get('OUTBOUND_WEBHOOK_DISPATCH_SECRET')?.trim()
  const { data: schedulerAuth } = await sb
    .from('outbound_webhook_dispatcher_auth')
    .select('dispatch_secret')
    .eq('id', true)
    .maybeSingle()
  if (schedulerAuth?.dispatch_secret?.trim()) {
    configuredSecret = schedulerAuth.dispatch_secret.trim()
  }
  const schedulerAuthorized =
    Boolean(configuredSecret) && Boolean(providedSecret) && providedSecret === configuredSecret

  if (!schedulerAuthorized) {
    const user = await callerUser(req)
    if (!user) return json(req, { ok: false, reason: 'Sign in required.' }, 401)
    if (!(await isAdminUser(user))) {
      return json(req, { ok: false, reason: 'Administrator access required.' }, 403)
    }
  }

  const limit = Number.isSafeInteger(body.limit) ? Number(body.limit) : 10
  try {
    const summary = await dispatchOutboundWebhooks(sb, {
      limit,
      claimOwner: schedulerAuthorized ? 'scheduler' : 'admin',
    })
    return json(req, { ok: true, ...summary })
  } catch (error) {
    console.error('[outbound-webhooks] dispatch failed:', errReason(error, 'Unknown dispatch error.'))
    return json(req, { ok: false, reason: 'Could not dispatch webhook events.' }, 500)
  }
})
