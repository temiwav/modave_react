import { useState } from 'react'
import { storeSettings } from '@/data/admin'
import { nigerianStates } from '@/config/commerce'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { AdminCard, AdminPageHeader } from '@/components/admin/admin-ui'
import { Field, Select, TextInput, Toggle } from '@/components/ui/forms'

/** Store settings — mock UI mirroring the future settings/app document. */
export function AdminSettingsPage() {
  usePageMeta({ title: 'Settings', noIndex: true })
  const { toast } = useToast()
  const [form, setForm] = useState({
    storeName: storeSettings.storeName,
    supportEmail: storeSettings.supportEmail,
    supportPhone: storeSettings.supportPhone,
    address: storeSettings.address ?? '',
    taxRate: String(storeSettings.taxRate),
    freeDeliveryThreshold: String(storeSettings.freeDeliveryThreshold ?? 50000),
    defaultFee: String(storeSettings.deliveryFees.defaultFee),
    otherStatesFee: String(storeSettings.deliveryFees.otherStatesFee),
    pickupEnabled: storeSettings.pickup.enabled,
    pickupName: storeSettings.pickup.locationName,
    pickupAddress: storeSettings.pickup.address,
    lagosFee: String(storeSettings.deliveryFees.byState['Lagos'] ?? 2500),
    deliveryState: 'Lagos',
  })

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const save = (section: string) => toast(`${section} saved (mock — Phase 2 writes settings/app).`, 'success')

  return (
    <>
      <AdminPageHeader title="Settings" subtitle="Store configuration" breadcrumbs={[{ label: 'Admin' }, { label: 'Settings' }]} />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <AdminCard title="Store information">
          <div className="grid gap-4">
            <Field label="Store name"><TextInput value={form.storeName} onChange={set('storeName')} /></Field>
            <Field label="Support email"><TextInput type="email" value={form.supportEmail} onChange={set('supportEmail')} /></Field>
            <Field label="Support phone"><TextInput value={form.supportPhone} onChange={set('supportPhone')} /></Field>
            <Field label="Address"><TextInput value={form.address} onChange={set('address')} /></Field>
            <div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => save('Store information')}>Save</button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Tax & pricing">
          <div className="grid gap-4">
            <Field label="Currency" hint="Whole-Naira store — no subunits"><TextInput value="NGN (₦)" disabled /></Field>
            <Field label="Tax rate (%)"><TextInput type="number" min={0} max={100} value={form.taxRate} onChange={set('taxRate')} /></Field>
            <Field label="Free delivery threshold (₦)"><TextInput type="number" min={0} value={form.freeDeliveryThreshold} onChange={set('freeDeliveryThreshold')} /></Field>
            <div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => save('Tax & pricing')}>Save</button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Delivery fees">
          <div className="grid gap-4">
            <Field label="Default fee (₦)"><TextInput type="number" min={0} value={form.defaultFee} onChange={set('defaultFee')} /></Field>
            <Field label="Other states fee (₦)"><TextInput type="number" min={0} value={form.otherStatesFee} onChange={set('otherStatesFee')} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="State">
                <Select value={form.deliveryState} onChange={set('deliveryState')}>
                  {nigerianStates.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
              <Field label="Fee (₦)">
                <TextInput type="number" min={0} value={form.lagosFee} onChange={set('lagosFee')} />
              </Field>
            </div>
            <div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => save('Delivery fees')}>Save</button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Store pickup">
          <div className="grid gap-4">
            <Toggle checked={form.pickupEnabled} onChange={(v) => setForm((f) => ({ ...f, pickupEnabled: v }))} label="Enable pickup" description="Customers can collect orders in store for free." />
            <Field label="Location name"><TextInput value={form.pickupName} onChange={set('pickupName')} disabled={!form.pickupEnabled} /></Field>
            <Field label="Pickup address"><TextInput value={form.pickupAddress} onChange={set('pickupAddress')} disabled={!form.pickupEnabled} /></Field>
            <div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => save('Pickup settings')}>Save</button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title="Payment preferences" className="xl:col-span-2">
          <div className="grid gap-5 sm:grid-cols-2">
            <Toggle checked label="Paystack" description="Primary online payment provider." onChange={() => save('Payment preferences')} />
            <Toggle checked label="Bank transfer" description="Manual transfer — order ships when funds clear." onChange={() => save('Payment preferences')} />
            <Toggle checked label="Pay on delivery" description="COD in eligible states with a commitment fee." onChange={() => save('Payment preferences')} />
            <Field label="COD commitment fee (%)">
              <TextInput type="number" defaultValue={storeSettings.payments.codCommitmentPercent} min={0} max={100} />
            </Field>
          </div>
        </AdminCard>
      </div>
    </>
  )
}
