import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { adExpenses as seedAds, adminNotifications as seedNotifs, banners as seedBanners, coupons as seedCoupons } from '@/data/admin'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { formatDate, formatNaira } from '@/lib/format'
import type { AdExpense, AppNotification, Banner, Coupon } from '@/types'
import { AdminPageHeader, DataTable, StatCard, tdCls } from '@/components/admin/admin-ui'
import { ConfirmDialog, Drawer } from '@/components/ui/overlay'
import { Field, Select, TextArea, TextInput, Toggle } from '@/components/ui/forms'
import { StatusBadge } from '@/components/ui/primitives'

/* ---------- Coupons ---------- */

export function AdminCouponsPage() {
  usePageMeta({ title: 'Coupons', noIndex: true })
  const { toast } = useToast()
  const [rows, setRows] = useState<Coupon[]>(seedCoupons)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Coupon | null>(null)
  const [deleting, setDeleting] = useState<Coupon | null>(null)
  const empty: {
    code: string
    description: string
    discountType: 'percentage' | 'fixed'
    discountValue: string
    minimumPurchase: string
    endDate: string
    active: boolean
  } = { code: '', description: '', discountType: 'percentage', discountValue: '10', minimumPurchase: '', endDate: '', active: true }
  const [form, setForm] = useState(empty)

  const openEdit = (c: Coupon) => {
    setEditing(c)
    setForm({
      code: c.code, description: c.description ?? '', discountType: c.discountType,
      discountValue: String(c.discountValue), minimumPurchase: c.minimumPurchase ? String(c.minimumPurchase) : '',
      endDate: c.endDate?.slice(0, 10) ?? '', active: c.active,
    })
    setDrawerOpen(true)
  }

  const save = () => {
    if (!form.code.trim()) {
      toast('Coupon code is required.', 'error')
      return
    }
    const value = Number(form.discountValue)
    if (!Number.isFinite(value) || value <= 0) {
      toast('Enter a valid discount value.', 'error')
      return
    }
    const base = {
      code: form.code.trim().toUpperCase(),
      description: form.description,
      discountType: form.discountType,
      discountValue: value,
      minimumPurchase: form.minimumPurchase ? Number(form.minimumPurchase) : undefined,
      endDate: form.endDate ? `${form.endDate}T23:59:59Z` : undefined,
      active: form.active,
    }
    if (editing) {
      setRows((r) => r.map((c) => (c.id === editing.id ? { ...c, ...base } : c)))
      toast('Coupon updated.', 'success')
    } else {
      setRows((r) => [{ id: `cp-${Date.now()}`, usedCount: 0, ...base }, ...r])
      toast('Coupon created.', 'success')
    }
    setDrawerOpen(false)
  }

  return (
    <>
      <AdminPageHeader
        title="Coupons"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Coupons' }]}
        actions={<button type="button" className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setForm(empty); setDrawerOpen(true) }}><Plus className="size-4" /> Create coupon</button>}
      />
      <DataTable head={['Code', 'Discount', 'Min. order', 'Usage', 'Valid until', 'Status', '']}>
        {rows.map((c) => (
          <tr key={c.id}>
            <td className={tdCls}>
              <code className="rounded-control bg-canvas px-2 py-1 text-xs font-bold">{c.code}</code>
              {c.description && <p className="mt-1 max-w-56 line-clamp-1 text-xs text-muted">{c.description}</p>}
            </td>
            <td className={tdCls + ' font-semibold'}>{c.discountType === 'percentage' ? `${c.discountValue}%` : formatNaira(c.discountValue)}</td>
            <td className={tdCls}>{c.minimumPurchase ? formatNaira(c.minimumPurchase) : '—'}</td>
            <td className={tdCls}>{c.usedCount ?? 0}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
            <td className={tdCls + ' text-muted'}>{c.endDate ? formatDate(c.endDate) : 'No expiry'}</td>
            <td className={tdCls}><StatusBadge status={c.active ? 'active' : 'suspended'} /></td>
            <td className={tdCls}>
              <div className="flex justify-end gap-1">
                <button type="button" aria-label="Edit" className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-ink" onClick={() => openEdit(c)}>
                  <Pencil className="size-4" />
                </button>
                <button type="button" aria-label="Delete" className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-danger" onClick={() => setDeleting(c)}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit coupon' : 'Create coupon'}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={save}>{editing ? 'Save' : 'Create'}</button>
          </div>
        }
      >
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Code" required className="sm:col-span-2">
            <TextInput value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="DETTY25" className="uppercase" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <TextInput value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </Field>
          <Field label="Discount type">
            <Select value={form.discountType} onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value as 'percentage' | 'fixed' }))}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed amount (₦)</option>
            </Select>
          </Field>
          <Field label={form.discountType === 'percentage' ? 'Percent off' : 'Amount off (₦)'} required>
            <TextInput type="number" min={1} value={form.discountValue} onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))} />
          </Field>
          <Field label="Minimum order (₦)">
            <TextInput type="number" min={0} value={form.minimumPurchase} onChange={(e) => setForm((f) => ({ ...f, minimumPurchase: e.target.value }))} />
          </Field>
          <Field label="Valid until">
            <TextInput type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
          </Field>
          <div className="sm:col-span-2">
            <Toggle checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} label="Active" />
          </div>
        </div>
      </Drawer>

      <ConfirmDialog open={deleting != null} onClose={() => setDeleting(null)} onConfirm={() => { if (deleting) setRows((r) => r.filter((c) => c.id !== deleting.id)); toast('Coupon deleted.', 'success') }} title="Delete coupon?" message={`Code "${deleting?.code}" will stop working immediately.`} confirmLabel="Delete" danger />
    </>
  )
}

/* ---------- Banners ---------- */

export function AdminBannersPage() {
  usePageMeta({ title: 'Banners', noIndex: true })
  const { toast } = useToast()
  const [rows, setRows] = useState<Banner[]>(seedBanners)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Banner | null>(null)
  const [form, setForm] = useState({ title: '', subtitle: '', linkUrl: '', placement: 'hero' as Banner['placement'], active: true })

  const save = () => {
    if (!form.title.trim()) {
      toast('Banner title is required.', 'error')
      return
    }
    if (editing) {
      setRows((r) => r.map((b) => (b.id === editing.id ? { ...b, ...form } : b)))
      toast('Banner updated.', 'success')
    } else {
      setRows((r) => [...r, { id: `bn-${Date.now()}`, image: '/images/banner/banner-w-text3.jpg', ...form }])
      toast('Banner created.', 'success')
    }
    setDrawerOpen(false)
  }

  return (
    <>
      <AdminPageHeader
        title="Banners"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Banners' }]}
        actions={<button type="button" className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setForm({ title: '', subtitle: '', linkUrl: '', placement: 'hero', active: true }); setDrawerOpen(true) }}><Plus className="size-4" /> Add banner</button>}
      />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((b) => (
          <div key={b.id} className="overflow-hidden rounded-card-lg border border-line bg-paper">
            <div className="relative">
              <img src={b.image} alt={b.title} className="aspect-[16/9] w-full object-cover" />
              <span className="absolute top-3 left-3"><StatusBadge status={b.active ? 'active' : 'suspended'} /></span>
            </div>
            <div className="p-4">
              <p className="font-semibold">{b.title}</p>
              <p className="mt-0.5 line-clamp-1 text-xs text-muted">{b.subtitle}</p>
              <p className="mt-2 text-xs text-faint capitalize">{b.placement} · {b.linkUrl ?? 'No link'}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn btn-outline btn-sm flex-1" onClick={() => { setEditing(b); setForm({ title: b.title, subtitle: b.subtitle ?? '', linkUrl: b.linkUrl ?? '', placement: b.placement, active: b.active }); setDrawerOpen(true) }}>
                  <Pencil className="size-3.5" /> Edit
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-danger"
                  onClick={() => {
                    setRows((r) => r.filter((x) => x.id !== b.id))
                    toast('Banner removed.', 'success')
                  }}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit banner' : 'Add banner'}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={save}>{editing ? 'Save' : 'Create'}</button>
          </div>
        }
      >
        <div className="grid gap-4 p-5">
          {editing?.image && <img src={editing.image} alt="" className="aspect-[16/9] w-full rounded-card object-cover" />}
          <Field label="Title" required>
            <TextInput value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </Field>
          <Field label="Subtitle">
            <TextInput value={form.subtitle} onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))} />
          </Field>
          <Field label="Link URL">
            <TextInput value={form.linkUrl} onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))} placeholder="/shop/bags" />
          </Field>
          <Field label="Placement">
            <Select value={form.placement} onChange={(e) => setForm((f) => ({ ...f, placement: e.target.value as Banner['placement'] }))}>
              <option value="hero">Hero slider</option>
              <option value="promo">Promo section</option>
              <option value="category">Category strip</option>
              <option value="footer">Footer</option>
            </Select>
          </Field>
          <Field label="Image" hint="Upload UI enables in Phase 2">
            <TextInput disabled placeholder="Image URL" />
          </Field>
          <Toggle checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} label="Visible" />
        </div>
      </Drawer>
    </>
  )
}

/* ---------- Ads & expenses ---------- */

export function AdminAdsPage() {
  usePageMeta({ title: 'Ads & expenses', noIndex: true })
  const { toast } = useToast()
  const [rows, setRows] = useState<AdExpense[]>(seedAds)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [form, setForm] = useState({ campaign: '', channel: '', amount: '', date: '', notes: '' })

  const total = rows.reduce((s, a) => s + a.amount, 0)
  const biggest = rows.reduce((m, a) => Math.max(m, a.amount), 0)

  const save = () => {
    const amount = Number(form.amount)
    if (!form.campaign.trim() || !form.channel.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast('Fill campaign, channel and a valid amount.', 'error')
      return
    }
    setRows((r) => [{ id: `ad-${Date.now()}`, ...form, amount, notes: form.notes || undefined }, ...r])
    toast('Expense logged.', 'success')
    setDrawerOpen(false)
  }

  return (
    <>
      <AdminPageHeader
        title="Ads & expenses"
        subtitle="Marketing spend across campaigns"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Ads & expenses' }]}
        actions={<button type="button" className="btn btn-primary btn-sm" onClick={() => { setForm({ campaign: '', channel: '', amount: '', date: new Date().toISOString().slice(0, 10), notes: '' }); setDrawerOpen(true) }}><Plus className="size-4" /> Log expense</button>}
      />
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Total spend" value={formatNaira(total)} />
        <StatCard label="Campaigns" value={new Set(rows.map((r) => r.campaign)).size} />
        <StatCard label="Largest single cost" value={formatNaira(biggest)} />
      </div>
      <div className="mt-6">
        <DataTable head={['Campaign', 'Channel', 'Date', 'Notes', 'Amount', '']}>
          {rows.map((a) => (
            <tr key={a.id}>
              <td className={tdCls + ' font-medium'}>{a.campaign}</td>
              <td className={tdCls}>{a.channel}</td>
              <td className={tdCls + ' text-muted'}>{formatDate(a.date)}</td>
              <td className={tdCls + ' max-w-56 text-muted'}>{a.notes || '—'}</td>
              <td className={tdCls + ' font-semibold'}>{formatNaira(a.amount)}</td>
              <td className={tdCls}>
                <button type="button" aria-label="Delete" className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-danger" onClick={() => { setRows((r) => r.filter((x) => x.id !== a.id)); toast('Expense removed.', 'success') }}>
                  <Trash2 className="size-4" />
                </button>
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Log expense" footer={<div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={save}>Save</button></div>}>
        <div className="grid gap-4 p-5">
          <Field label="Campaign" required><TextInput value={form.campaign} onChange={(e) => setForm((f) => ({ ...f, campaign: e.target.value }))} placeholder="Detty December push" /></Field>
          <Field label="Channel" required><TextInput value={form.channel} onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value }))} placeholder="Instagram Ads" /></Field>
          <Field label="Amount (₦)" required><TextInput type="number" min={0} value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
          <Field label="Date"><TextInput type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} /></Field>
          <Field label="Notes"><TextArea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} /></Field>
        </div>
      </Drawer>
    </>
  )
}

/* ---------- Notifications ---------- */

export function AdminNotificationsPage() {
  usePageMeta({ title: 'Notifications', noIndex: true })
  const { toast } = useToast()
  const [rows, setRows] = useState<AppNotification[]>(seedNotifs)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [form, setForm] = useState({ title: '', message: '', type: 'promo' as AppNotification['type'], audience: 'customers' as AppNotification['audience'] })

  const send = () => {
    if (!form.title.trim() || !form.message.trim()) {
      toast('Title and message are required.', 'error')
      return
    }
    setRows((r) => [{ id: `nt-${Date.now()}`, ...form, createdAt: new Date().toISOString(), sent: true }, ...r])
    toast('Notification sent (mock).', 'success')
    setDrawerOpen(false)
  }

  return (
    <>
      <AdminPageHeader
        title="Notifications"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Notifications' }]}
        actions={<button type="button" className="btn btn-primary btn-sm" onClick={() => { setForm({ title: '', message: '', type: 'promo', audience: 'customers' }); setDrawerOpen(true) }}><Plus className="size-4" /> New notification</button>}
      />
      <DataTable head={['Notification', 'Type', 'Audience', 'Date', 'Status']}>
        {rows.map((n) => (
          <tr key={n.id}>
            <td className={tdCls}>
              <p className="font-medium">{n.title}</p>
              <p className="line-clamp-1 max-w-md text-xs text-muted">{n.message}</p>
            </td>
            <td className={tdCls}><span className="badge badge-info capitalize">{n.type}</span></td>
            <td className={tdCls + ' capitalize'}>{n.audience}</td>
            <td className={tdCls + ' text-muted'}>{formatDate(n.createdAt)}</td>
            <td className={tdCls}><StatusBadge status={n.sent ? 'sent' : 'draft'} /></td>
          </tr>
        ))}
      </DataTable>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="New notification" footer={<div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={send}>Send</button></div>}>
        <div className="grid gap-4 p-5">
          <Field label="Title" required><TextInput value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
          <Field label="Message" required><TextArea value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} /></Field>
          <Field label="Type">
            <Select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as AppNotification['type'] }))}>
              <option value="promo">Promo</option>
              <option value="order">Order</option>
              <option value="account">Account</option>
              <option value="system">System</option>
            </Select>
          </Field>
          <Field label="Audience">
            <Select value={form.audience} onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value as AppNotification['audience'] }))}>
              <option value="customers">Customers</option>
              <option value="all">Everyone</option>
              <option value="staff">Staff</option>
            </Select>
          </Field>
        </div>
      </Drawer>
    </>
  )
}
