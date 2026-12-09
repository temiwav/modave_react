import { useEffect, useState } from 'react'
import { nigerianStates } from '@/config/commerce'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { cx } from '@/lib/format'
import { settingsService } from '@/services/settings'
import type { StoreSettings } from '@/types'
import { AdminCard, AdminPageHeader } from '@/components/admin/admin-ui'
import { Field, Select, TextInput, Toggle } from '@/components/ui/forms'
import { PageLoader } from '@/components/ui/primitives'

/** Store settings — backed by the store_settings singleton row. */
export function AdminSettingsPage() {
  usePageMeta({ title: 'Settings', noIndex: true })
  const { toast } = useToast()
  const [settings, setSettings] = useState<StoreSettings>()
  const [saving, setSaving] = useState<string>()
  const [feeState, setFeeState] = useState('Lagos')
  const [feeValue, setFeeValue] = useState('')

  useEffect(() => {
    void settingsService.get().then(setSettings)
  }, [])

  if (!settings) return <PageLoader label="Loading settings" />

  const patch = (p: Partial<StoreSettings>) => setSettings((s) => (s ? { ...s, ...p } : s))
  const patchPayments = (p: Partial<StoreSettings['payments']>) =>
    patch({ payments: { ...settings.payments, ...p } })

  const save = async (section: string, body: Partial<StoreSettings>) => {
    setSaving(section)
    const res = await settingsService.update(body)
    setSaving(undefined)
    if (res.ok) toast(`${section} saved.`, 'success')
    else toast(`Could not save ${section.toLowerCase()}.`, 'error')
  }

  const num = (v: string) => Number(v) || 0
  const allowed = settings.payments.codAllowedStates
  const allAllowed = allowed.length === 0

  const toggleCodState = (state: string, on: boolean) => {
    // Toggling a state while the list is empty means "restrict everywhere else" —
    // seed the list with all states before removing one.
    const base = allAllowed ? [...nigerianStates] : allowed
    patchPayments({
      codAllowedStates: on
        ? [...new Set([...base, state])]
        : base.filter((s) => s !== state),
    })
  }

  return (
    <>
      <AdminPageHeader title="Settings" subtitle="Store configuration" breadcrumbs={[{ label: 'Admin' }, { label: 'Settings' }]} />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <AdminCard title="Store information">
          <div className="grid gap-4">
            <Field label="Store name"><TextInput value={settings.storeName} onChange={(e) => patch({ storeName: e.target.value })} /></Field>
            <Field label="Support email"><TextInput type="email" value={settings.supportEmail} onChange={(e) => patch({ supportEmail: e.target.value })} /></Field>
            <Field label="Support phone"><TextInput value={settings.supportPhone} onChange={(e) => patch({ supportPhone: e.target.value })} /></Field>
            <Field label="Address"><TextInput value={settings.address ?? ''} onChange={(e) => patch({ address: e.target.value })} /></Field>
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving === 'Store information'}
                onClick={() => void save('Store information', {
                  storeName: settings.storeName,
                  supportEmail: settings.supportEmail,
                  supportPhone: settings.supportPhone,
                  address: settings.address,
                })}
              >
                {saving === 'Store information' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Contact & social media">
          <div className="grid gap-4">
            <p className="text-xs text-muted">
              Only fields with values appear on the storefront — cleared fields are hidden.
            </p>
            <Field label="Business email"><TextInput type="email" value={settings.contact?.businessEmail ?? ''} onChange={(e) => patch({ contact: { ...settings.contact, businessEmail: e.target.value } })} placeholder="sales@modave.shop" /></Field>
            <Field label="WhatsApp number"><TextInput value={settings.contact?.whatsapp ?? ''} onChange={(e) => patch({ contact: { ...settings.contact, whatsapp: e.target.value } })} placeholder="+234…" /></Field>
            <Field label="Support hours"><TextInput value={settings.contact?.supportHours ?? ''} onChange={(e) => patch({ contact: { ...settings.contact, supportHours: e.target.value } })} placeholder="Weekdays 9am – 6pm" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Instagram"><TextInput value={settings.social?.instagram ?? ''} onChange={(e) => patch({ social: { ...settings.social, instagram: e.target.value } })} placeholder="https://instagram.com/…" /></Field>
              <Field label="Facebook"><TextInput value={settings.social?.facebook ?? ''} onChange={(e) => patch({ social: { ...settings.social, facebook: e.target.value } })} placeholder="https://facebook.com/…" /></Field>
              <Field label="TikTok"><TextInput value={settings.social?.tiktok ?? ''} onChange={(e) => patch({ social: { ...settings.social, tiktok: e.target.value } })} placeholder="https://tiktok.com/@…" /></Field>
              <Field label="X / Twitter"><TextInput value={settings.social?.x ?? ''} onChange={(e) => patch({ social: { ...settings.social, x: e.target.value } })} placeholder="https://x.com/…" /></Field>
              <Field label="YouTube" className="col-span-2"><TextInput value={settings.social?.youtube ?? ''} onChange={(e) => patch({ social: { ...settings.social, youtube: e.target.value } })} placeholder="https://youtube.com/@…" /></Field>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving === 'Contact & social'}
                onClick={() => void save('Contact & social', { contact: settings.contact, social: settings.social })}
              >
                {saving === 'Contact & social' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Branding">
          <div className="grid gap-4">
            <Field label="Tagline"><TextInput value={settings.branding?.tagline ?? ''} onChange={(e) => patch({ branding: { ...settings.branding, tagline: e.target.value } })} placeholder="Portable power stations" /></Field>
            <Field label="Store description" hint="Shown in the footer and SEO metadata">
              <TextInput value={settings.branding?.description ?? ''} onChange={(e) => patch({ branding: { ...settings.branding, description: e.target.value } })} />
            </Field>
            <Field label="Logo URL"><TextInput value={settings.branding?.logoUrl ?? ''} onChange={(e) => patch({ branding: { ...settings.branding, logoUrl: e.target.value } })} placeholder="https://…/logo.svg" /></Field>
            <Field label="Favicon URL"><TextInput value={settings.branding?.faviconUrl ?? ''} onChange={(e) => patch({ branding: { ...settings.branding, faviconUrl: e.target.value } })} placeholder="https://…/favicon.png" /></Field>
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving === 'Branding'}
                onClick={() => void save('Branding', { branding: settings.branding })}
              >
                {saving === 'Branding' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Tax & pricing">
          <div className="grid gap-4">
            <Field label="Currency" hint="Whole-Naira store — no subunits"><TextInput value="NGN (₦)" disabled /></Field>
            <Field label="Tax rate (0–1)"><TextInput type="number" min={0} max={1} step={0.01} value={settings.taxRate} onChange={(e) => patch({ taxRate: num(e.target.value) })} /></Field>
            <Field label="Free delivery threshold (₦)"><TextInput type="number" min={0} value={settings.freeDeliveryThreshold ?? 0} onChange={(e) => patch({ freeDeliveryThreshold: num(e.target.value) })} /></Field>
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving === 'Tax & pricing'}
                onClick={() => void save('Tax & pricing', { taxRate: settings.taxRate, freeDeliveryThreshold: settings.freeDeliveryThreshold })}
              >
                {saving === 'Tax & pricing' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Delivery fees">
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Default fee (₦)"><TextInput type="number" min={0} value={settings.deliveryFees.defaultFee} onChange={(e) => patch({ deliveryFees: { ...settings.deliveryFees, defaultFee: num(e.target.value) } })} /></Field>
              <Field label="Other states fee (₦)"><TextInput type="number" min={0} value={settings.deliveryFees.otherStatesFee} onChange={(e) => patch({ deliveryFees: { ...settings.deliveryFees, otherStatesFee: num(e.target.value) } })} /></Field>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">Per-state fees</p>
              <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-control border border-line p-2">
                {Object.entries(settings.deliveryFees.byState).map(([state, fee]) => (
                  <div key={state} className="flex items-center justify-between gap-2 text-sm">
                    <span>{state}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-muted">₦{fee.toLocaleString()}</span>
                      <button
                        type="button"
                        className="text-xs text-danger hover:underline"
                        onClick={() => {
                          const byState = { ...settings.deliveryFees.byState }
                          delete byState[state]
                          patch({ deliveryFees: { ...settings.deliveryFees, byState } })
                        }}
                      >
                        Remove
                      </button>
                    </span>
                  </div>
                ))}
                {Object.keys(settings.deliveryFees.byState).length === 0 && (
                  <p className="py-2 text-xs text-muted">No per-state overrides — other-states fee applies everywhere.</p>
                )}
              </div>
              <div className="mt-2 grid grid-cols-[1fr_120px_auto] items-end gap-2">
                <Field label="State">
                  <Select value={feeState} onChange={(e) => setFeeState(e.target.value)}>
                    {nigerianStates.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Field>
                <Field label="Fee (₦)">
                  <TextInput type="number" min={0} value={feeValue} onChange={(e) => setFeeValue(e.target.value)} placeholder="3500" />
                </Field>
                <button
                  type="button"
                  className="btn btn-outline btn-sm h-11"
                  onClick={() => {
                    if (!feeValue) return
                    patch({
                      deliveryFees: {
                        ...settings.deliveryFees,
                        byState: { ...settings.deliveryFees.byState, [feeState]: num(feeValue) },
                      },
                    })
                    setFeeValue('')
                  }}
                >
                  Set
                </button>
              </div>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving === 'Delivery fees'}
                onClick={() => void save('Delivery fees', { deliveryFees: settings.deliveryFees })}
              >
                {saving === 'Delivery fees' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Store pickup">
          <div className="grid gap-4">
            <Toggle checked={settings.pickup.enabled} onChange={(v) => patch({ pickup: { ...settings.pickup, enabled: v } })} label="Enable pickup" description="Customers can collect orders in store for free." />
            <Field label="Location name"><TextInput value={settings.pickup.locationName} onChange={(e) => patch({ pickup: { ...settings.pickup, locationName: e.target.value } })} disabled={!settings.pickup.enabled} /></Field>
            <Field label="Pickup address"><TextInput value={settings.pickup.address} onChange={(e) => patch({ pickup: { ...settings.pickup, address: e.target.value } })} disabled={!settings.pickup.enabled} /></Field>
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving === 'Pickup settings'}
                onClick={() => void save('Pickup settings', { pickup: settings.pickup })}
              >
                {saving === 'Pickup settings' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Payments & pay on delivery" className="xl:col-span-2">
          <div className="grid gap-5 sm:grid-cols-2">
            <Toggle
              checked={settings.payments.alatpayEnabled}
              onChange={(v) => patchPayments({ alatpayEnabled: v })}
              label="ALATPay"
              description="Primary online payment provider."
            />
            <Toggle
              checked={settings.payments.bachsEnabled}
              onChange={(v) => patchPayments({ bachsEnabled: v })}
              label="Bachs"
              description="Backup online payment provider."
            />
            <Field label="Preferred provider">
              <Select
                value={settings.payments.preferredProvider}
                onChange={(e) => patchPayments({ preferredProvider: e.target.value === 'bachs' ? 'bachs' : 'alatpay' })}
              >
                <option value="alatpay">ALATPay (primary)</option>
                <option value="bachs">Bachs</option>
              </Select>
            </Field>
            <Toggle
              checked={settings.payments.codEnabled}
              onChange={(v) => patchPayments({ codEnabled: v })}
              label="Pay on delivery"
              description="COD in eligible states — commitment fee paid online first."
            />
            <Field label="COD commitment fee (%)" hint="Default 25% — applied to the COD order total">
              <TextInput
                type="number"
                min={0}
                max={100}
                value={settings.payments.codCommitmentPercent}
                onChange={(e) => patchPayments({ codCommitmentPercent: Math.min(100, Math.max(0, num(e.target.value))) })}
              />
            </Field>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
                States where pay on delivery is available
              </p>
              <p className="mt-1 text-xs text-muted">
                Untick a state to restrict COD there. Leave every state ticked to allow COD nationwide.
              </p>
              <div className="mt-3 grid max-h-56 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto rounded-card border border-line p-4 sm:grid-cols-4">
                {nigerianStates.map((s) => {
                  const on = allAllowed || allowed.includes(s)
                  return (
                    <label key={s} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                      <input
                        type="checkbox"
                        className={cx('checkbox')}
                        checked={on}
                        onChange={(e) => toggleCodState(s, e.target.checked)}
                      />
                      <span className={on ? 'text-ink' : 'text-muted line-through'}>{s}</span>
                    </label>
                  )
                })}
              </div>
            </div>
            <div className="sm:col-span-2">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving === 'Payments'}
                onClick={() => void save('Payments', { payments: settings.payments })}
              >
                {saving === 'Payments' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </AdminCard>
      </div>
    </>
  )
}
