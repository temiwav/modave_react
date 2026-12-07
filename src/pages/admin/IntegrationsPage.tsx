import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { AdminPageHeader } from '@/components/admin/admin-ui'
import { Field, TextInput, Toggle } from '@/components/ui/forms'

interface Provider {
  id: string
  name: string
  description: string
  enabled: boolean
  configured: boolean
  keys: { public: string; secret: string; webhook: string }
}

/** Payment integrations — UI only; Phase 2 stores secrets in privatePaymentSettings. */
export function AdminIntegrationsPage() {
  usePageMeta({ title: 'Integrations', noIndex: true })
  const { toast } = useToast()
  const [providers, setProviders] = useState<Provider[]>([
    {
      id: 'paystack',
      name: 'Paystack',
      description: 'Cards, bank transfer and USSD — the primary online payment provider.',
      enabled: true,
      configured: false,
      keys: { public: '', secret: '', webhook: '' },
    },
    {
      id: 'bachs',
      name: 'Bachs',
      description: 'Alternative payment provider slot for future expansion.',
      enabled: false,
      configured: false,
      keys: { public: '', secret: '', webhook: '' },
    },
  ])
  const [showSecret, setShowSecret] = useState<Record<string, boolean>>({})

  const patch = (id: string, next: Partial<Provider>) =>
    setProviders((p) => p.map((x) => (x.id === id ? { ...x, ...next } : x)))

  const save = (p: Provider) => {
    patch(p.id, { configured: !!p.keys.public || !!p.keys.secret })
    toast(`${p.name} settings saved (mock — secrets are not stored in Phase 1).`, 'success')
  }

  return (
    <>
      <AdminPageHeader
        title="Integrations"
        subtitle="Payment providers and connected services"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Integrations' }]}
      />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        {providers.map((p) => (
          <section key={p.id} className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  {p.name}
                  {p.configured && <ShieldCheck className="size-4 text-success" />}
                </h2>
                <p className="mt-1 text-sm text-muted">{p.description}</p>
              </div>
              <Toggle
                checked={p.enabled}
                onChange={(v) => {
                  patch(p.id, { enabled: v })
                  toast(`${p.name} ${v ? 'enabled' : 'disabled'}.`, 'success')
                }}
              />
            </div>

            <div className="mt-5 grid gap-4">
              <Field label="Public key">
                <TextInput
                  value={p.keys.public}
                  onChange={(e) => patch(p.id, { keys: { ...p.keys, public: e.target.value } })}
                  placeholder="pk_test_…"
                  autoComplete="off"
                />
              </Field>
              <Field label="Secret key" hint="Stored server-side only in Phase 2 — never sent to the client.">
                <div className="relative">
                  <TextInput
                    type={showSecret[p.id] ? 'text' : 'password'}
                    value={p.keys.secret}
                    onChange={(e) => patch(p.id, { keys: { ...p.keys, secret: e.target.value } })}
                    placeholder="sk_test_…"
                    autoComplete="off"
                    className="pr-11"
                  />
                  <button
                    type="button"
                    aria-label={showSecret[p.id] ? 'Hide secret' : 'Show secret'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-faint hover:text-ink"
                    onClick={() => setShowSecret((s) => ({ ...s, [p.id]: !s[p.id] }))}
                  >
                    {showSecret[p.id] ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
              <Field label="Webhook URL" hint="Edge Function endpoint — paste into the provider dashboard in Phase 2">
                <TextInput value={p.keys.webhook || `https://<project-ref>.supabase.co/functions/v1/${p.id}-webhook`} onChange={(e) => patch(p.id, { keys: { ...p.keys, webhook: e.target.value } })} />
              </Field>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">
                  {p.enabled ? 'Accepting payments' : 'Disabled — hidden at checkout'}
                </span>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => save(p)}>
                  Save settings
                </button>
              </div>
            </div>
          </section>
        ))}

        {/* COD config */}
        <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
          <h2 className="text-base font-semibold">Pay on delivery (COD)</h2>
          <p className="mt-1 text-sm text-muted">Commitment-fee model for eligible states.</p>
          <div className="mt-5 grid gap-4">
            <Toggle checked onChange={() => toast('Saved (mock).', 'success')} label="COD enabled" description="Allow pay-on-delivery in eligible states." />
            <Field label="Commitment fee (%)" hint="Percentage of order total paid online upfront">
              <TextInput type="number" defaultValue={25} min={0} max={100} />
            </Field>
            <Field label="Eligible states">
              <TextInput defaultValue="Lagos, Ogun, FCT (Abuja)" />
            </Field>
            <button type="button" className="btn btn-outline btn-sm self-start" onClick={() => toast('COD settings saved (mock).', 'success')}>
              Save settings
            </button>
          </div>
        </section>
      </div>
    </>
  )
}
