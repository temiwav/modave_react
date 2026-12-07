// health — connectivity/deployment check for the Edge Runtime + database.
import { json, preflight, serviceClient } from '../_shared/supabase.ts'

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'GET' && req.method !== 'POST') {
    return json(req, { ok: false, reason: 'Method not allowed.' }, 405)
  }
  try {
    const { error } = await serviceClient().from('store_settings').select('id').limit(1)
    return json(req, { ok: true, service: 'modave-edge', database: error ? 'unreachable' : 'up' })
  } catch {
    return json(req, { ok: true, service: 'modave-edge', database: 'unreachable' })
  }
})
