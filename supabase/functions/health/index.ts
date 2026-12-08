// health — connectivity/deployment check for the Edge Runtime + database,
// plus provider readiness booleans for the admin Integrations page.
// Only reports WHETHER secrets are configured — never their values.
import { json, preflight, serviceClient } from '../_shared/supabase.ts'
import { alatpayConfig, alatpayFullyConfigured, alatpayServerConfigured } from '../_shared/alatpay.ts'
import { bachsConfig, bachsConfigured } from '../_shared/bachs.ts'

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'GET' && req.method !== 'POST') {
    return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  }
  try {
    const sb = serviceClient()
    const { data, error } = await sb
      .from('store_settings')
      .select('payments')
      .eq('id', true)
      .maybeSingle()
    const payments = (data?.payments ?? {}) as Record<string, unknown>
    const alatpay = await alatpayConfig(sb)
    const bachs = await bachsConfig(sb)
    return json(req, {
      ok: true,
      service: 'modave-edge',
      database: error ? 'unreachable' : 'up',
      providers: {
        alatpay: {
          enabled: payments.alatpayEnabled !== false,
          configured: alatpayFullyConfigured(alatpay),
          serverConfigured: alatpayServerConfigured(alatpay),
        },
        bachs: {
          enabled: payments.bachsEnabled !== false,
          configured: bachsConfigured(bachs),
          env: bachs.env,
          webhookSecret: bachs.webhookSecrets.length > 0,
        },
      },
    })
  } catch {
    return json(req, { ok: true, service: 'modave-edge', database: 'unreachable' })
  }
})
