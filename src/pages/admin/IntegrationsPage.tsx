import { Copy, KeyRound, RefreshCw, ShieldCheck, ShieldX, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/context/ToastProvider'
import { isSupabaseConfigured } from '@/lib/supabase'
import { credentialService } from '@/services/admin'
import { settingsService } from '@/services/settings'
import type { ProviderSecretInfo } from '@/services/supabase/admin.service'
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
    </>
  )
}
