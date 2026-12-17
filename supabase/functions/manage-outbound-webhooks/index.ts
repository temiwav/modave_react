// manage-outbound-webhooks — admin/super_admin Make.com destination and
// delivery management. Full webhook URLs never leave this function; admins
// receive masked destinations, sanitized delivery status and test results.
import {
  callerRole,
  callerUser,
  errReason,
  json,
  preflight,
  rateLimit,
  serviceClient,
} from '../_shared/supabase.ts'
import {
  dispatchOutboundWebhooks,
  maskWebhookUrl,
  OUTBOUND_EVENT_TYPES,
  postOutboundPayload,
  sanitizeOutboundText,
  validateMakeWebhookUrl,
  type OutboundEventType,
} from '../_shared/outbound.ts'

const EVENT_SET = new Set<string>(OUTBOUND_EVENT_TYPES)
const STATUS_SET = new Set(['pending', 'processing', 'delivered', 'failed', 'dead_letter'])
const UUID = /^[0-9a-f-]{36}$/i

interface DestinationRow {
  event_type: OutboundEventType
  url: string | null
  enabled: boolean
  updated_at: string
}

function actorName(user: { email?: string | null; user_metadata?: Record<string, unknown> }): string {
  return String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? user.email ?? 'admin')
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  if (!rateLimit(req, 'manage-outbound-webhooks', 60, 60_000)) {
    return json(req, { ok: false, reason: 'Too many requests.' }, 429)
  }

  const user = await callerUser(req)
  if (!user) return json(req, { ok: false, reason: 'Sign in required.' }, 401)
  const role = await callerRole(user)
  if (role !== 'admin' && role !== 'super_admin') {
    return json(req, { ok: false, reason: 'Administrator access required.' }, 403)
  }

  let body: {
    action?: unknown
    eventType?: unknown
    url?: unknown
    enabled?: unknown
    eventId?: unknown
    limit?: unknown
    status?: unknown
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return json(req, { ok: false, reason: 'Invalid request body.' }, 400)
  }

  const action = String(body.action ?? '')
  const eventType = String(body.eventType ?? '')
  const sb = serviceClient()
  const audit = async (auditAction: string, entityId: string, detail: string) => {
    await sb.from('audit_logs').insert({
      actor_id: user.id,
      actor_name: actorName(user),
      actor_role: role,
      action: auditAction,
      entity: 'outbound_webhook',
      entity_id: entityId,
      detail: sanitizeOutboundText(detail, 300),
    })
  }

  try {
    if (action === 'list_destinations') {
      const { data, error } = await sb
        .from('outbound_webhook_destinations')
        .select('event_type,url,enabled,updated_at')
        .order('event_type')
      if (error) throw new Error(error.message)
      const rows = (data ?? []) as DestinationRow[]
      const destinations = OUTBOUND_EVENT_TYPES.map((type) => {
        const row = rows.find((r) => r.event_type === type)
        return {
          eventType: type,
          configured: Boolean(row?.url),
          enabled: Boolean(row?.enabled && row?.url),
          maskedUrl: maskWebhookUrl(row?.url),
          updatedAt: row?.updated_at ?? null,
        }
      })
      return json(req, { ok: true, destinations })
    }

    if (action === 'list_events') {
      const limit = Math.min(50, Math.max(1, Number.isSafeInteger(body.limit) ? Number(body.limit) : 25))
      let query = sb
        .from('outbound_webhook_events')
        .select('id,event_type,dedupe_key,order_id,order_number,payment_transaction_id,payment_reference,payload,status,attempt_count,last_attempt_at,next_attempt_at,delivered_at,http_status,response_summary,last_error,created_at,updated_at')
        .order('created_at', { ascending: false })
        .limit(limit)
      if (EVENT_SET.has(eventType)) query = query.eq('event_type', eventType)
      const status = String(body.status ?? '')
      if (STATUS_SET.has(status)) query = query.eq('status', status)
      const { data, error } = await query
      if (error) throw new Error(error.message)
      return json(req, { ok: true, events: data ?? [] })
    }

    if (action === 'dispatch') {
      const summary = await dispatchOutboundWebhooks(sb, { limit: 25, claimOwner: 'admin' })
      await audit('outbound_webhook_dispatched', 'queue', `Dispatch processed ${summary.claimed} event(s).`)
      return json(req, { ok: true, ...summary })
    }

    if (!EVENT_SET.has(eventType)) {
      return json(req, { ok: false, reason: 'Unknown webhook event type.' }, 400)
    }

    if (action === 'set_destination') {
      const validation = validateMakeWebhookUrl(body.url)
      if (!validation.ok) return json(req, { ok: false, reason: validation.reason }, 400)
      const { error } = await sb.from('outbound_webhook_destinations').upsert({
        event_type: eventType,
        url: validation.url,
        enabled: true,
        updated_at: new Date().toISOString(),
      })
      if (error) throw new Error(error.message)
      await audit('outbound_webhook_destination_set', eventType, `${eventType} destination updated.`)
      return json(req, { ok: true })
    }

    if (action === 'set_enabled') {
      const { data: current, error: loadErr } = await sb
        .from('outbound_webhook_destinations')
        .select('url')
        .eq('event_type', eventType)
        .maybeSingle()
      if (loadErr) throw new Error(loadErr.message)
      if (!current?.url) return json(req, { ok: false, reason: 'Configure a webhook URL first.' }, 400)
      const enabled = body.enabled === true
      const { error } = await sb.from('outbound_webhook_destinations').update({
        enabled,
        updated_at: new Date().toISOString(),
      }).eq('event_type', eventType)
      if (error) throw new Error(error.message)
      await audit(
        'outbound_webhook_destination_toggled',
        eventType,
        `${eventType} destination ${enabled ? 'enabled' : 'disabled'}.`,
      )
      return json(req, { ok: true })
    }

    if (action === 'clear_destination') {
      const { error } = await sb.from('outbound_webhook_destinations').update({
        url: null,
        enabled: false,
        updated_at: new Date().toISOString(),
      }).eq('event_type', eventType)
      if (error) throw new Error(error.message)
      await audit('outbound_webhook_destination_cleared', eventType, `${eventType} destination cleared.`)
      return json(req, { ok: true })
    }

    if (action === 'test') {
      const { data: destination, error: loadErr } = await sb
        .from('outbound_webhook_destinations')
        .select('url, enabled')
        .eq('event_type', eventType)
        .maybeSingle()
      if (loadErr) throw new Error(loadErr.message)
      const validation = validateMakeWebhookUrl(destination?.url)
      if (!destination?.enabled || !destination.url || !validation.ok) {
        return json(req, { ok: false, reason: 'Configure and enable a webhook URL first.' }, 400)
      }
      const testId = crypto.randomUUID()
      let payload: Record<string, unknown> = {
        event_id: testId,
        event_type: 'webhook.test',
        event_version: '1.0',
        source: 'modave',
        test: true,
        occurred_at: new Date().toISOString(),
        data: {
          configuredEventType: eventType,
          message: 'Modave Make.com webhook connection test.',
        },
      }

      if (eventType === 'payment_successful') {
        const { data: payment, error: paymentErr } = await sb
          .from('payment_transactions')
          .select('id,order_id,reference')
          .eq('status', 'success')
          .eq('kind', 'payment')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (paymentErr) throw new Error(paymentErr.message)
        if (!payment) {
          return json(req, { ok: false, reason: 'No successful full payment exists for a complete payload test.' }, 400)
        }
        const [{ data: orderData, error: orderErr }, { data: paymentData, error: paymentDataErr }] = await Promise.all([
          sb.rpc('outbound_order_data', { p_order_id: payment.order_id }),
          sb.rpc('outbound_payment_data', { p_payment_id: payment.id }),
        ])
        if (orderErr) throw new Error(orderErr.message)
        if (paymentDataErr) throw new Error(paymentDataErr.message)
        payload = {
          event: 'order.payment_successful',
          event_type: 'order.payment_successful',
          modave_event_type: 'payment_successful',
          event_id: testId,
          event_version: '1.0',
          source: 'modave',
          test: true,
          occurred_at: new Date().toISOString(),
          data: {
            ...(orderData as Record<string, unknown>),
            ...(paymentData as Record<string, unknown>),
          },
        }
      }

      const result = await postOutboundPayload(
        validation.url,
        payload,
        testId,
        eventType === 'payment_successful' ? 'order.payment_successful' : 'webhook.test',
        0,
      )
      await audit(
        'outbound_webhook_tested',
        eventType,
        `${eventType} test ${result.ok ? 'succeeded' : 'failed'}${result.httpStatus ? ` (HTTP ${result.httpStatus})` : ''}.`,
      )
      return json(req, {
        ok: true,
        delivered: result.ok,
        httpStatus: result.httpStatus,
        response: result.responseSummary,
        error: result.error,
        durationMs: result.durationMs,
      })
    }

    if (action === 'retry_event') {
      const eventId = String(body.eventId ?? '')
      if (!UUID.test(eventId)) return json(req, { ok: false, reason: 'Invalid event id.' }, 400)
      const { data, error } = await sb.rpc('retry_outbound_webhook_event', { p_event_id: eventId })
      if (error) throw new Error(error.message)
      if (!data) return json(req, { ok: false, reason: 'Only failed or dead-letter events can be retried.' }, 400)
      await audit('outbound_webhook_retry_queued', eventId, `${eventType} delivery retry queued.`)
      // Immediate retry; scheduled dispatch remains the fallback if this isolate ends early.
      const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void } }).EdgeRuntime
      const dispatch = dispatchOutboundWebhooks(sb, { limit: 10, claimOwner: 'admin-retry' })
      if (runtime?.waitUntil) runtime.waitUntil(dispatch)
      else void dispatch.catch(() => undefined)
      return json(req, { ok: true })
    }

    return json(req, { ok: false, reason: 'Unknown action.' }, 400)
  } catch (error) {
    return json(req, { ok: false, reason: errReason(error, 'Could not update outbound webhooks.') }, 400)
  }
})
