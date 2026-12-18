import { Copy, KeyRound, Mail, RefreshCw, RotateCcw, Send, ShieldCheck, ShieldX, Trash2, Webhook } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/context/ToastProvider'
import { isSupabaseConfigured } from '@/lib/supabase'
import { credentialService, outboundWebhookService, resendConfigService, transactionalEmailService } from '@/services/admin'
import { settingsService } from '@/services/settings'
import type {
  MissingPaymentEmail,
  OutboundWebhookDelivery,
  OutboundWebhookDestination,
  OutboundWebhookEventType,
  ProviderSecretInfo,
  TransactionalEmailDelivery,
} from '@/services/supabase/admin.service'
import { AdminPageHeader } from '@/components/admin/admin-ui'
import { Field, TextInput, Toggle } from '@/components/ui/forms'
import { Spinner } from '@/components/ui/primitives'

const FUNCTIONS_BASE = `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1`

/** Credential keys each provider accepts — stored in Supabase Vault. */
const PROVIDER_KEYS: Record<'alatpay' | 'bachs', Array<{ key: string; label: string; secret: boolean }>> = {
  alatpay: [
    { key: 'secret_key', label: 'Secret key', secret: true },
    { key: 'public_key', label: 'Public key', secret: false },
    { key: 'business_id', label: 'Business ID', secret: false },
  ],
  bachs: [
    { key: 'environment', label: "Environment ('sandbox' or 'live')", secret: false },
    { key: 'api_key', label: 'API key (current environment)', secret: true },
    { key: 'sandbox_api_key', label: 'Sandbox API key', secret: true },
    { key: 'live_api_key', label: 'Live API key', secret: true },
    { key: 'webhook_secret', label: 'Webhook signing secret', secret: true },
    { key: 'sandbox_webhook_secret', label: 'Sandbox webhook secret', secret: true },
    { key: 'live_webhook_secret', label: 'Live webhook secret', secret: true },
  ],
}

/** Vault-backed provider credential editor — only masked values ever render. */
function CredentialManager({ provider }: { provider: 'alatpay' | 'bachs' }) {
  const { toast } = useToast()
  const [secrets, setSecrets] = useState<Record<string, ProviderSecretInfo>>({})
  const [values, setValues] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState<string>()

  const reload = useCallback(async () => {
    const res = await credentialService.list()
    if (res.ok) {
      const map: Record<string, ProviderSecretInfo> = {}
      for (const s of res.secrets[provider] ?? []) map[s.key] = s
      setSecrets(map)
    }
    setLoaded(true)
  }, [provider])

  useEffect(() => {
    void reload()
  }, [reload])

  const save = async (key: string) => {
    const value = (values[key] ?? '').trim()
    if (!value) {
      toast('Enter a value first.', 'error')
      return
    }
    setBusy(key)
    const res = await credentialService.set(provider, key, value)
    setBusy(undefined)
    if (res.ok) {
      toast(`${key} saved — stored encrypted in Supabase Vault.`, 'success')
      setValues((v) => ({ ...v, [key]: '' }))
      void reload()
    } else {
      toast(res.reason ?? 'Could not save the credential.', 'error')
    }
  }

  const remove = async (key: string) => {
    setBusy(key)
    const res = await credentialService.remove(provider, key)
    setBusy(undefined)
    if (res.ok) {
      toast(`${key} removed.`, 'success')
      void reload()
    } else {
      toast(res.reason ?? 'Could not remove the credential.', 'error')
    }
  }

  if (!loaded) return <Spinner className="size-5" />

  return (
    <div className="mt-5 space-y-3 border-t border-line pt-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        <KeyRound className="size-3.5" /> Credentials (Supabase Vault)
      </p>
      {PROVIDER_KEYS[provider].map(({ key, label, secret }) => {
        const existing = secrets[key]
        return (
          <div key={key} className="rounded-control border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium">{label}</p>
              {existing ? (
                <span className="inline-flex items-center gap-2 text-xs">
                  <span className="font-mono text-muted">{existing.masked}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${key}`}
                    className="text-faint hover:text-danger"
                    disabled={busy === key}
                    onClick={() => void remove(key)}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </span>
              ) : (
                <span className="text-xs text-faint">Not set</span>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <TextInput
                type={secret ? 'password' : 'text'}
                value={values[key] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                placeholder={existing ? 'Replace value…' : 'Enter value…'}
                autoComplete="off"
                className="h-9 text-xs"
              />
              <button
                type="button"
                className="btn btn-outline btn-sm shrink-0"
                disabled={busy === key}
                onClick={() => void save(key)}
              >
                {busy === key ? 'Saving…' : existing ? 'Replace' : 'Save'}
              </button>
            </div>
          </div>
        )
      })}
      <p className="text-xs text-muted">
        Saved credentials are encrypted in Supabase Vault and readable only by trusted Edge
        Functions — the full value is never returned to the browser.
      </p>
    </div>
  )
}

const RESEND_FIELDS: Array<{ key: string; label: string; secret: boolean; placeholder: string }> = [
  { key: 'api_key', label: 'Resend API key', secret: true, placeholder: 're_…' },
  { key: 'webhook_secret', label: 'Webhook signing secret', secret: true, placeholder: 'whsec_…' },
  { key: 'sender_name', label: 'Sender name', secret: false, placeholder: 'MODA VE' },
  { key: 'sender_email', label: 'Sender email address', secret: false, placeholder: 'orders@modave.shop' },
  { key: 'support_email', label: 'Support email address', secret: false, placeholder: 'support@modave.shop' },
  { key: 'website_url', label: 'Website URL', secret: false, placeholder: 'https://modave.shop' },
]

/** Resend settings — values are saved in Vault and never returned after save. */
function ResendConfigManager() {
  const { toast } = useToast()
  const [configured, setConfigured] = useState<Record<string, ProviderSecretInfo>>({})
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [values, setValues] = useState<Record<string, string>>({})
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [connection, setConnection] = useState<'unknown' | 'success' | 'failed'>('unknown')
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState<'save' | 'test'>()

  const reload = useCallback(async () => {
    const res = await resendConfigService.get()
    if (res.ok) {
      setConfigured(res.configured)
      setSettings(res.settings)
    } else toast(res.reason ?? 'Could not load Resend configuration.', 'error')
    setLoaded(true)
  }, [toast])

  useEffect(() => {
    void reload()
  }, [reload])

  const save = async () => {
    const submitted = Object.fromEntries(
      RESEND_FIELDS.map(({ key }) => [key, (values[key] ?? '').trim()]).filter(([, value]) => value),
    )
    if (!Object.keys(submitted).length) {
      toast('Enter at least one Resend configuration value first.', 'error')
      return
    }
    setBusy('save')
    const res = await resendConfigService.save(submitted)
    setBusy(undefined)
    if (res.ok) {
      toast('Resend configuration saved securely.', 'success')
      setValues({})
      setConnection('unknown')
      void reload()
    } else toast(res.reason ?? 'Could not save Resend configuration.', 'error')
  }

  const test = async () => {
    setBusy('test')
    const res = await resendConfigService.test()
    setBusy(undefined)
    setConnection(res.ok && res.connected ? 'success' : 'failed')
    toast(res.reason ?? 'Resend connection test completed.', res.ok && res.connected ? 'success' : 'error')
  }

  if (!loaded) return <Spinner className="size-5" />
  const apiConfigured = Boolean(configured.api_key)
  const status = apiConfigured
    ? connection === 'success'
      ? ['Connection successful', 'bg-success-soft text-success']
      : connection === 'failed'
        ? ['Connection failed', 'bg-danger-soft text-danger']
        : ['Configured', 'bg-warning-soft text-warning']
    : ['Not configured', 'bg-danger-soft text-danger']

  return (
    <section className="mt-6 rounded-card-lg border border-line bg-paper p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Mail className="size-4 text-accent" /> Resend Email Configuration
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            API credentials are stored encrypted in Supabase Vault. Saved secrets are never shown again.
          </p>
        </div>
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status[1]}`}>{status[0]}</span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {RESEND_FIELDS.map(({ key, label, secret, placeholder }) => (
          <Field
            key={key}
            label={label}
            hint={configured[key] ? `Configured (${configured[key].masked})` : secret ? 'Not configured' : `Default: ${settings[key] ?? placeholder}`}
          >
            <div className="flex gap-2">
              <TextInput
                type={secret && !revealed[key] ? 'password' : 'text'}
                value={values[key] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                placeholder={configured[key] ? 'Enter a replacement value…' : (settings[key] ?? placeholder)}
                autoComplete="off"
                className="h-9 text-xs"
              />
              {secret ? (
                <button
                  type="button"
                  className="btn btn-outline btn-sm shrink-0"
                  onClick={() => setRevealed((v) => ({ ...v, [key]: !v[key] }))}
                >
                  {revealed[key] ? 'Hide' : 'Show'}
                </button>
              ) : null}
            </div>
          </Field>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy === 'save'} onClick={() => void save()}>
          {busy === 'save' ? 'Saving…' : 'Save Configuration'}
        </button>
        <button type="button" className="btn btn-outline btn-sm" disabled={busy === 'test'} onClick={() => void test()}>
          {busy === 'test' ? 'Testing…' : 'Test Resend Connection'}
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void reload()}>
          <RefreshCw className="size-3.5" /> Refresh
        </button>
      </div>
    </section>
  )
}

const OUTBOUND_WEBHOOKS: Record<OutboundWebhookEventType, { label: string; description: string }> = {
  order_confirmation: { label: 'Order confirmation', description: 'Customer order details after checkout.' },
  payment_successful: { label: 'Payment successful', description: 'Verified full payment confirmation.' },
  payment_failed: { label: 'Payment failed', description: 'Terminal payment attempt failure.' },
  order_processing: { label: 'Order processing', description: 'Order has entered fulfilment.' },
  order_shipped: { label: 'Order shipped', description: 'Dispatch and tracking notification.' },
  order_delivered: { label: 'Order delivered', description: 'Completed delivery confirmation.' },
  order_cancelled: { label: 'Order cancelled', description: 'Cancelled order notification.' },
  cod_commitment_paid: { label: 'COD commitment paid', description: 'Verified cash-on-delivery commitment fee.' },
}

const ENABLE_GENERIC_OUTBOUND_WEBHOOK_UI = false

const formatDate = (value: string | null | undefined) =>
  value ? new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'

const statusClass = (status: string) =>
  status === 'delivered'
    ? 'bg-success-soft text-success'
    : status === 'failed' || status === 'dead_letter'
      ? 'bg-danger-soft text-danger'
      : 'bg-warning-soft text-warning'

/** Make.com destinations + outbox monitoring — server-side URLs only. */
function OutboundWebhookManager() {
  const { toast } = useToast()
  const [destinations, setDestinations] = useState<OutboundWebhookDestination[]>([])
  const [events, setEvents] = useState<OutboundWebhookDelivery[]>([])
  const [values, setValues] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState<string>()

  const reload = useCallback(async () => {
    const [destRes, eventRes] = await Promise.all([
      outboundWebhookService.listDestinations(),
      outboundWebhookService.listEvents(25),
    ])
    if (destRes.ok) setDestinations(destRes.destinations)
    else toast(destRes.reason ?? 'Could not load webhook destinations.', 'error')
    if (eventRes.ok) setEvents(eventRes.events)
    setLoaded(true)
  }, [toast])

  useEffect(() => {
    if (isSupabaseConfigured()) void reload()
    else setLoaded(true)
  }, [reload])

  const destinationFor = (type: OutboundWebhookEventType) =>
    destinations.find((d) => d.eventType === type)

  const save = async (type: OutboundWebhookEventType) => {
    const url = (values[type] ?? '').trim()
    if (!url) {
      toast('Enter the Make.com webhook URL first.', 'error')
      return
    }
    setBusy(`save:${type}`)
    const res = await outboundWebhookService.setDestination(type, url)
    setBusy(undefined)
    if (res.ok) {
      toast('Webhook URL saved.', 'success')
      setValues((v) => ({ ...v, [type]: '' }))
      void reload()
    } else toast(res.reason ?? 'Could not save the webhook URL.', 'error')
  }

  const setEnabled = async (type: OutboundWebhookEventType, enabled: boolean) => {
    setBusy(`enabled:${type}`)
    const res = await outboundWebhookService.setEnabled(type, enabled)
    setBusy(undefined)
    if (res.ok) {
      toast(`Webhook ${enabled ? 'enabled' : 'disabled'}.`, 'success')
      void reload()
    } else toast(res.reason ?? 'Could not update the webhook.', 'error')
  }

  const clear = async (type: OutboundWebhookEventType) => {
    setBusy(`clear:${type}`)
    const res = await outboundWebhookService.clearDestination(type)
    setBusy(undefined)
    if (res.ok) {
      toast('Webhook URL cleared.', 'success')
      void reload()
    } else toast(res.reason ?? 'Could not clear the webhook.', 'error')
  }

  const test = async (type: OutboundWebhookEventType) => {
    setBusy(`test:${type}`)
    const res = await outboundWebhookService.test(type)
    setBusy(undefined)
    if (res.ok) {
      toast(
        res.delivered
          ? `Test delivered${res.httpStatus ? ` (HTTP ${res.httpStatus})` : ''}.`
          : res.error ?? 'Make.com rejected the test request.',
        res.delivered ? 'success' : 'error',
      )
      void reload()
    } else toast(res.reason ?? 'Could not test the webhook.', 'error')
  }

  const retry = async (event: OutboundWebhookDelivery) => {
    setBusy(`retry:${event.id}`)
    const res = await outboundWebhookService.retry(event.event_type, event.id)
    setBusy(undefined)
    if (res.ok) {
      toast('Delivery retry queued.', 'success')
      void reload()
    } else toast(res.reason ?? 'Could not retry the event.', 'error')
  }

  const dispatchNow = async () => {
    setBusy('dispatch')
    const res = await outboundWebhookService.dispatch()
    setBusy(undefined)
    if (res.ok) {
      toast(`Processed ${res.claimed} event(s): ${res.delivered} delivered.`, 'success')
      void reload()
    } else toast(res.reason ?? 'Could not process the delivery queue.', 'error')
  }

  if (!loaded) return <Spinner className="size-5" />
  if (!isSupabaseConfigured()) return null

  return (
    <section className="mt-6 rounded-card-lg border border-line bg-paper p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Webhook className="size-4 text-accent" /> Make.com outbound webhooks
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Structured order and payment events are queued by trusted backend transactions and posted to
            per-event Make.com webhook URLs. URLs are never returned in full to the browser.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-outline btn-sm" disabled={busy === 'dispatch'} onClick={() => void dispatchNow()}>
            {busy === 'dispatch' ? 'Processing…' : 'Process queue'}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void reload()}>
            <RefreshCw className="size-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="mt-5 divide-y divide-line rounded-card border border-line">
        {Object.entries(OUTBOUND_WEBHOOKS).map(([type, meta]) => {
          const eventType = type as OutboundWebhookEventType
          const destination = destinationFor(eventType)
          const configured = destination?.configured ?? false
          const enabled = destination?.enabled ?? false
          return (
            <div key={eventType} className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1.5fr)_auto] lg:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">{meta.label}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${enabled ? 'bg-success-soft text-success' : 'bg-canvas-deep text-muted'}`}>
                    {configured ? (enabled ? 'Enabled' : 'Disabled') : 'Not configured'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted">{meta.description}</p>
                {destination?.maskedUrl && <p className="mt-1 font-mono text-xs text-faint">{destination.maskedUrl}</p>}
              </div>
              <TextInput
                type="url"
                value={values[eventType] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [eventType]: e.target.value }))}
                placeholder={configured ? 'Replace Make.com webhook URL…' : 'https://hook.us1.make.com/…'}
                autoComplete="off"
                className="h-9 font-mono text-xs"
              />
              <div className="flex items-center gap-2">
                <Toggle checked={enabled} onChange={(v) => void setEnabled(eventType, v)} />
                <button type="button" className="btn btn-outline btn-sm" disabled={busy === `save:${eventType}`} onClick={() => void save(eventType)}>
                  {busy === `save:${eventType}` ? 'Saving…' : configured ? 'Replace' : 'Save'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={!enabled || busy === `test:${eventType}`}
                  onClick={() => void test(eventType)}
                >
                  <Send className="size-3.5" /> {busy === `test:${eventType}` ? 'Testing…' : 'Test'}
                </button>
                <button
                  type="button"
                  aria-label={`Clear ${meta.label}`}
                  className="text-faint hover:text-danger disabled:opacity-40"
                  disabled={!configured || busy === `clear:${eventType}`}
                  onClick={() => void clear(eventType)}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Recent delivery events</h3>
            <p className="mt-0.5 text-xs text-muted">
              Latest outbound queue entries. Payloads contain customer/order data; webhook URLs are omitted.
            </p>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-canvas text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Event</th>
                <th className="px-3 py-2 font-medium">Order</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Attempts</th>
                <th className="px-3 py-2 font-medium">Last attempt</th>
                <th className="px-3 py-2 font-medium">Result</th>
                <th className="px-3 py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {events.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-muted">No outbound webhook events yet.</td></tr>
              ) : events.map((event) => (
                <tr key={event.id} className="align-top">
                  <td className="px-3 py-2.5">
                    <p className="font-medium">{OUTBOUND_WEBHOOKS[event.event_type]?.label ?? event.event_type}</p>
                    <details className="mt-1 text-muted">
                      <summary className="cursor-pointer">Payload</summary>
                      <pre className="mt-1 max-w-md overflow-auto rounded-control bg-canvas p-2 font-mono text-[10px]">{JSON.stringify(event.payload, null, 2)}</pre>
                    </details>
                  </td>
                  <td className="px-3 py-2.5 font-mono">{event.order_number}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 font-semibold capitalize ${statusClass(event.status)}`}>
                      {event.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">{event.attempt_count}</td>
                  <td className="px-3 py-2.5">{formatDate(event.last_attempt_at)}</td>
                  <td className="max-w-52 px-3 py-2.5">
                    <p>{event.http_status ? `HTTP ${event.http_status}` : event.delivered_at ? `Delivered ${formatDate(event.delivered_at)}` : '—'}</p>
                    {event.last_error && <p className="mt-1 break-words text-danger">{event.last_error}</p>}
                    {event.response_summary && <p className="mt-1 break-words text-muted">{event.response_summary}</p>}
                  </td>
                  <td className="px-3 py-2.5">
                    {(event.status === 'failed' || event.status === 'dead_letter') && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={busy === `retry:${event.id}`}
                        onClick={() => void retry(event)}
                      >
                        <RotateCcw className="size-3.5" /> Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

/** Resend payment-confirmation recovery — identifies paid orders without a sent email. */
function TransactionalEmailRecovery() {
  const { toast } = useToast()
  const [missing, setMissing] = useState<MissingPaymentEmail[]>([])
  const [deliveries, setDeliveries] = useState<TransactionalEmailDelivery[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState<string>()

  const reload = useCallback(async () => {
    const res = await transactionalEmailService.list()
    if (res.ok) {
      setMissing(res.missing)
      setDeliveries(res.deliveries)
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const send = async (paymentId: string) => {
    setBusy(`send:${paymentId}`)
    const res = await transactionalEmailService.send(paymentId)
    setBusy(undefined)
    if (res.ok) toast(`Email ${res.result.action}.`, res.result.action === 'failed' ? 'error' : 'success')
    else toast(res.reason ?? 'Could not send the confirmation email.', 'error')
    void reload()
  }

  const retry = async (deliveryId: string) => {
    setBusy(`retry:${deliveryId}`)
    const res = await transactionalEmailService.retry(deliveryId)
    setBusy(undefined)
    if (res.ok) toast(`Email ${res.result.action}.`, res.result.action === 'failed' ? 'error' : 'success')
    else toast(res.reason ?? 'Could not retry the email.', 'error')
    void reload()
  }

  const sendMissing = async () => {
    setBusy('bulk')
    const res = await transactionalEmailService.sendMissing(10)
    setBusy(undefined)
    if (res.ok) {
      toast(`Processed ${res.processed}: ${res.sent} sent, ${res.skipped} skipped, ${res.failed} failed.`, 'success')
    } else toast(res.reason ?? 'Could not send missing emails.', 'error')
    void reload()
  }

  const canResend = (delivery: TransactionalEmailDelivery) =>
    ['sent', 'delivered', 'delivery_delayed', 'bounced', 'complained', 'failed'].includes(delivery.status)
    && ['payment_confirmation', 'order_processing', 'order_shipped', 'order_delivered', 'order_cancelled'].includes(delivery.email_type)

  const toggleSelected = (deliveryId: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(deliveryId)) next.delete(deliveryId)
      else next.add(deliveryId)
      return next
    })
  }

  const resend = async (delivery: TransactionalEmailDelivery) => {
    if (!confirm(`Are you sure you want to resend this email to ${delivery.customer_email}?`)) return
    setBusy(`resend:${delivery.id}`)
    const res = await transactionalEmailService.resend(delivery.id)
    setBusy(undefined)
    if (res.ok) toast(`Email ${res.result.action}.`, res.result.action === 'failed' ? 'error' : 'success')
    else toast(res.reason ?? res.result?.reason ?? 'Could not resend the email.', 'error')
    void reload()
  }

  const resendSelected = async () => {
    if (!selected.size) return
    if (!confirm(`Resend ${selected.size} selected email(s)?`)) return
    setBusy('resend-bulk')
    const res = await transactionalEmailService.resendSelected([...selected])
    setBusy(undefined)
    if (res.ok) {
      toast(`Processed ${res.processed}: ${res.sent} sent, ${res.skipped} skipped, ${res.failed} failed.`, 'success')
      setSelected(new Set())
    } else toast(res.reason ?? 'Could not resend selected emails.', 'error')
    void reload()
  }

  if (!loaded) return <Spinner className="size-5" />
  if (!isSupabaseConfigured()) return null

  return (
    <section className="mt-6 rounded-card-lg border border-line bg-paper p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Mail className="size-4 text-accent" /> Payment confirmation emails
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Verified full and partial payments missing a successful Resend confirmation. A sent record means Resend accepted the message, not guaranteed inbox delivery.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-outline btn-sm" disabled={!missing.length || busy === 'bulk'} onClick={() => void sendMissing()}>
            {busy === 'bulk' ? 'Sending…' : 'Send missing'}
          </button>
          <button type="button" className="btn btn-outline btn-sm" disabled={!selected.size || busy === 'resend-bulk'} onClick={() => void resendSelected()}>
            {busy === 'resend-bulk' ? 'Resending…' : `Resend Selected Emails (${selected.size})`}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void reload()}>
            <RefreshCw className="size-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-canvas text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Order</th>
              <th className="px-3 py-2 font-medium">Customer</th>
              <th className="px-3 py-2 font-medium">Date</th>
              <th className="px-3 py-2 font-medium">Payment</th>
              <th className="px-3 py-2 font-medium">Total</th>
              <th className="px-3 py-2 font-medium">Received</th>
              <th className="px-3 py-2 font-medium">Balance</th>
              <th className="px-3 py-2 font-medium">Email</th>
              <th className="px-3 py-2 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {missing.length === 0 ? (
              <tr><td colSpan={9} className="px-3 py-6 text-center text-muted">No missing payment confirmation emails.</td></tr>
            ) : missing.map((row) => (
              <tr key={row.orderId ?? row.paymentId}>
                <td className="px-3 py-2.5 font-mono">{row.orderNumber}</td>
                <td className="px-3 py-2.5">
                  <div>{row.customerName || '—'}</div>
                  <div className="text-muted">{row.customerEmail}</div>
                </td>
                <td className="px-3 py-2.5">{formatDate(row.orderDate)}</td>
                <td className="px-3 py-2.5 capitalize">{row.paymentKind === 'commitment' ? 'Partial / COD' : 'Full'} · {row.paymentStatus}</td>
                <td className="px-3 py-2.5">NGN {row.orderTotal.toLocaleString('en-NG')}</td>
                <td className="px-3 py-2.5">NGN {row.amountReceived.toLocaleString('en-NG')}</td>
                <td className="px-3 py-2.5">NGN {row.amountRemaining.toLocaleString('en-NG')}</td>
                <td className="px-3 py-2.5 capitalize">{row.emailStatus}</td>
                <td className="px-3 py-2.5">
                  <button type="button" className="btn btn-outline btn-sm" disabled={busy === `send:${row.paymentId}`} onClick={() => void send(row.paymentId)}>
                    <Send className="size-3.5" /> {busy === `send:${row.paymentId}` ? 'Sending…' : 'Send'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold">Recent email deliveries</h3>
        <div className="mt-3 overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-canvas text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Select</th>
                <th className="px-3 py-2 font-medium">Order</th>
                <th className="px-3 py-2 font-medium">Customer</th>
                <th className="px-3 py-2 font-medium">Email Type</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Attempts</th>
                <th className="px-3 py-2 font-medium">Resend ID</th>
                <th className="px-3 py-2 font-medium">Result</th>
                <th className="px-3 py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {deliveries.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-muted">No transactional email deliveries yet.</td></tr>
              ) : deliveries.map((delivery) => (
                <tr key={delivery.id}>
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selected.has(delivery.id)}
                      disabled={!canResend(delivery)}
                      onChange={() => toggleSelected(delivery.id)}
                      aria-label={`Select email for ${delivery.order_number}`}
                    />
                  </td>
                  <td className="px-3 py-2.5 font-mono">{delivery.order_number}</td>
                  <td className="px-3 py-2.5">
                    <div>{delivery.orders?.customer_name ?? '—'}</div>
                    <div className="text-muted">{delivery.customer_email}</div>
                    <div className="text-faint">{formatDate(delivery.orders?.created_at)}</div>
                  </td>
                  <td className="px-3 py-2.5 capitalize">
                    {delivery.email_type.replaceAll('_', ' ')}
                    {delivery.manual_resend_at && <div className="text-muted">Manual resend</div>}
                  </td>
                  <td className="px-3 py-2.5"><span className={`rounded-full px-2 py-0.5 font-semibold capitalize ${statusClass(delivery.status)}`}>{delivery.status}</span></td>
                  <td className="px-3 py-2.5">{delivery.attempt_count}</td>
                  <td className="px-3 py-2.5 font-mono">{delivery.resend_message_id ?? '—'}</td>
                  <td className="max-w-52 px-3 py-2.5">{delivery.last_error ?? formatDate(delivery.sent_at)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1.5">
                      {canResend(delivery) && (
                        <button type="button" className="btn btn-outline btn-sm" disabled={busy === `resend:${delivery.id}`} onClick={() => void resend(delivery)}>
                          <RotateCcw className="size-3.5" /> {busy === `resend:${delivery.id}` ? 'Resending…' : 'Resend Email'}
                        </button>
                      )}
                      {delivery.status === 'failed' && (
                        <button type="button" className="btn btn-outline btn-sm" disabled={busy === `retry:${delivery.id}`} onClick={() => void retry(delivery.id)}>
                          <RotateCcw className="size-3.5" /> Retry
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

interface ProviderHealth {
  enabled?: boolean
  configured?: boolean
  serverConfigured?: boolean
  env?: string
  webhookSecret?: boolean
}

interface HealthResponse {
  ok: boolean
  database?: string
  providers?: { alatpay?: ProviderHealth; bachs?: ProviderHealth }
}

interface ProviderCard {
  id: 'alatpay' | 'bachs'
  name: string
  role: string
  description: string
  webhookUrl: string
  secrets: string[]
  health?: ProviderHealth
}

/** Payment provider status + enablement — credentials live only in Supabase secrets. */
export function AdminIntegrationsPage() {
  usePageMeta({ title: 'Integrations', noIndex: true })
  const { toast } = useToast()
  const [saving, setSaving] = useState<string>()
  const [codPercent, setCodPercent] = useState('25')
  const [codStates, setCodStates] = useState('Lagos, Ogun, FCT (Abuja)')
  const [codEnabled, setCodEnabled] = useState(true)

  const fetchHealth = useCallback(async (): Promise<HealthResponse> => {
    if (!isSupabaseConfigured()) return { ok: false }
    const res = await fetch(`${FUNCTIONS_BASE}/health`)
    return (await res.json()) as HealthResponse
  }, [])

  const { data: health, loading, reload } = useAsync('admin:health', fetchHealth)

  const { data: settings } = useAsync('admin:settings', () => settingsService.get())

  useEffect(() => {
    if (!settings) return
    setCodEnabled(settings.payments.codEnabled)
    setCodPercent(String(settings.payments.codCommitmentPercent ?? 25))
    setCodStates(settings.payments.codAllowedStates.join(', '))
  }, [settings])

  const setProviderEnabled = async (id: 'alatpay' | 'bachs', enabled: boolean) => {
    if (!settings) return
    setSaving(id)
    const payments = { ...settings.payments, [`${id}Enabled`]: enabled }
    const res = await settingsService.update({ payments })
    setSaving(undefined)
    if (res.ok) {
      toast(`${id === 'alatpay' ? 'ALATPay' : 'Bachs'} ${enabled ? 'enabled' : 'disabled'}.`, 'success')
      reload()
    } else {
      toast('Could not save — check your admin permissions.', 'error')
    }
  }

  const saveCod = async () => {
    if (!settings) return
    setSaving('cod')
    const res = await settingsService.update({
      payments: {
        ...settings.payments,
        codEnabled,
        codCommitmentPercent: Number(codPercent) || 25,
        codAllowedStates: codStates.split(',').map((s) => s.trim()).filter(Boolean),
      },
    })
    setSaving(undefined)
    toast(res.ok ? 'COD settings saved.' : 'Could not save — check your admin permissions.', res.ok ? 'success' : 'error')
  }

  const providers: ProviderCard[] = [
    {
      id: 'alatpay',
      name: 'ALATPay',
      role: 'Primary provider',
      description: 'Hosted checkout popup and bank-transfer virtual accounts — Wema Bank.',
      webhookUrl: `${FUNCTIONS_BASE}/alatpay-webhook`,
      secrets: ['secret_key', 'public_key', 'business_id'],
      health: health?.providers?.alatpay,
    },
    {
      id: 'bachs',
      name: 'Bachs',
      role: 'Backup provider',
      description: 'Hosted checkout sessions — card and NGN transfer corridors.',
      webhookUrl: `${FUNCTIONS_BASE}/bachs-webhook`,
      secrets: ['environment', 'api_key', 'webhook_secret'],
      health: health?.providers?.bachs,
    },
  ]

  return (
    <>
      <AdminPageHeader
        title="Integrations"
        subtitle="Payment providers and connected services"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Integrations' }]}
      />

      {!isSupabaseConfigured() && (
        <p className="mb-6 rounded-control border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
          Supabase is not configured — showing placeholder status. Provider state is read live once the backend is connected.
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        {providers.map((p) => (
          <section key={p.id} className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  {p.name}
                  <span className="rounded-full bg-canvas px-2 py-0.5 text-[10px] font-semibold tracking-wide text-muted uppercase">{p.role}</span>
                  {p.health?.configured ? (
                    <ShieldCheck className="size-4 text-success" aria-label="Configured" />
                  ) : (
                    <ShieldX className="size-4 text-warning" aria-label="Not configured" />
                  )}
                </h2>
                <p className="mt-1 text-sm text-muted">{p.description}</p>
              </div>
              {saving === p.id ? (
                <Spinner className="size-5" />
              ) : (
                <Toggle
                  checked={p.health?.enabled ?? p.id === 'alatpay'}
                  onChange={(v) => void setProviderEnabled(p.id, v)}
                />
              )}
            </div>

            <dl className="mt-5 grid gap-3 text-sm">
              <div className="flex items-center justify-between rounded-control bg-canvas px-3.5 py-2.5">
                <dt className="text-muted">Credentials</dt>
                <dd className="font-medium">
                  {loading ? '…' : p.health?.configured ? 'Configured' : 'Not configured'}
                </dd>
              </div>
              {p.id === 'bachs' && (
                <div className="flex items-center justify-between rounded-control bg-canvas px-3.5 py-2.5">
                  <dt className="text-muted">Environment</dt>
                  <dd className="font-medium capitalize">{p.health?.env ?? 'sandbox'}</dd>
                </div>
              )}
              <div className="flex items-center justify-between rounded-control bg-canvas px-3.5 py-2.5">
                <dt className="text-muted">Checkout availability</dt>
                <dd className="font-medium">
                  {p.health?.enabled !== false ? 'Enabled' : 'Disabled — hidden at checkout'}
                </dd>
              </div>
              {p.id === 'bachs' && (
                <div className="flex items-center justify-between rounded-control bg-canvas px-3.5 py-2.5">
                  <dt className="text-muted">Webhook signing secret</dt>
                  <dd className="font-medium">{p.health?.webhookSecret ? 'Set' : 'Not set'}</dd>
                </div>
              )}
            </dl>

            <div className="mt-5">
              <Field label="Webhook / callback URL" hint="Register this exact URL in the provider dashboard">
                <div className="relative">
                  <TextInput value={p.webhookUrl} readOnly className="pr-11 font-mono text-xs" />
                  <button
                    type="button"
                    aria-label="Copy webhook URL"
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-faint hover:text-ink"
                    onClick={() => {
                      void navigator.clipboard?.writeText(p.webhookUrl)
                      toast('Webhook URL copied.', 'success')
                    }}
                  >
                    <Copy className="size-4" />
                  </button>
                </div>
              </Field>
              <CredentialManager provider={p.id} />
            </div>
          </section>
        ))}

        {/* COD config — persisted to store_settings.payments */}
        <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
          <h2 className="text-base font-semibold">Pay on delivery (COD)</h2>
          <p className="mt-1 text-sm text-muted">Commitment-fee model for eligible states.</p>
          <div className="mt-5 grid gap-4">
            <Toggle
              checked={codEnabled}
              onChange={setCodEnabled}
              label="COD enabled"
              description="Allow pay-on-delivery in eligible states."
            />
            <Field label="Commitment fee (%)" hint="Percentage of order total paid online upfront">
              <TextInput type="number" value={codPercent} onChange={(e) => setCodPercent(e.target.value)} min={0} max={100} />
            </Field>
            <Field label="Eligible states">
              <TextInput value={codStates} onChange={(e) => setCodStates(e.target.value)} />
            </Field>
            <div className="flex items-center gap-3">
              <button type="button" className="btn btn-outline btn-sm self-start" disabled={saving === 'cod'} onClick={() => void saveCod()}>
                {saving === 'cod' ? 'Saving…' : 'Save settings'}
              </button>
              <button type="button" aria-label="Refresh provider status" className="text-faint hover:text-ink" onClick={() => reload()}>
                <RefreshCw className="size-4" />
              </button>
            </div>
          </div>
        </section>
      </div>

      <ResendConfigManager />
      <TransactionalEmailRecovery />
      {/* Make.com/Gmail transactional email delivery is replaced by Resend. Generic webhook
          records and backend endpoints are preserved, but the destination UI is disabled. */}
      {ENABLE_GENERIC_OUTBOUND_WEBHOOK_UI ? <OutboundWebhookManager /> : null}
    </>
  )
}
