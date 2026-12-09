import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { adminOrders } from '@/services/admin'
import { paymentMethodLabel } from '@/config/commerce'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { formatDateTime, formatNaira } from '@/lib/format'
import type { Order, OrderStatus } from '@/types'
import {
  AdminCard,
  AdminEmpty,
  AdminError,
  AdminLoading,
  AdminPageHeader,
  DataTable,
  tdCls,
} from '@/components/admin/admin-ui'
import { Field, SearchInput, Select, TextInput } from '@/components/ui/forms'
import { StatusBadge } from '@/components/ui/primitives'
import { OrderTimeline } from '@/components/storefront/OrderTimeline'

/** Mirrors the transition map in public.update_order_status — server re-checks. */
const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['refunded'],
  cancelled: ['refunded'],
}

const ALL_STATUSES: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']

export function AdminOrdersPage() {
  usePageMeta({ title: 'Orders', noIndex: true })
  const { toast } = useToast()
  const { data: rows, loading, error, reload } = useAsync('admin-orders', () => adminOrders.list())
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState<string>()

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (rows ?? []).filter(
      (o) =>
        (!q || o.orderNumber.toLowerCase().includes(q) || o.customer.name.toLowerCase().includes(q) || o.customer.email.toLowerCase().includes(q)) &&
        (!status || o.orderStatus === status),
    )
  }, [rows, query, status])

  const advance = async (orderId: string, next: OrderStatus) => {
    setBusy(orderId)
    const res = await adminOrders.transition(orderId, next)
    setBusy(undefined)
    if (res.ok) {
      toast(`Order marked ${next}.`, 'success')
      reload()
    } else {
      toast(res.reason ?? 'Could not update the order.', 'error')
      reload()
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Orders"
        subtitle={`${rows?.length ?? 0} orders`}
        breadcrumbs={[{ label: 'Admin' }, { label: 'Orders' }]}
      />

      {loading && <AdminLoading label="Loading orders" />}
      {error && <AdminError message={error} onRetry={reload} />}

      {rows && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <SearchInput value={query} onChange={setQuery} placeholder="Search order #, customer…" className="w-full sm:w-72" />
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 w-auto text-xs" aria-label="Filter by status">
              <option value="">All statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
            <span className="text-sm text-muted">{filtered.length} shown</span>
          </div>

          {filtered.length ? (
            <DataTable head={['Order', 'Customer', 'Items', 'Payment', 'Status', 'Total', '']}>
              {filtered.map((o) => {
                const options = NEXT[o.orderStatus] ?? []
                return (
                  <tr key={o.id}>
                    <td className={tdCls}>
                      <p className="font-mono text-xs font-semibold">{o.orderNumber}</p>
                      <p className="text-xs text-muted">{formatDateTime(o.createdAt)}</p>
                    </td>
                    <td className={tdCls}>
                      <p className="font-medium">{o.customer.name}</p>
                      <p className="text-xs text-muted">{o.customer.email}</p>
                    </td>
                    <td className={tdCls}>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td className={tdCls}>
                      <StatusBadge status={o.paymentStatus} />
                      <p className="mt-1 text-xs text-muted">{paymentMethodLabel(String(o.paymentMethod))}</p>
                    </td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={o.orderStatus} />
                        {options.length > 0 && (
                          <Select
                            value=""
                            disabled={busy === o.id}
                            onChange={(e) => {
                              if (e.target.value) void advance(o.id, e.target.value as OrderStatus)
                            }}
                            className="h-8 w-auto text-xs"
                            aria-label="Change status"
                          >
                            <option value="">Move to…</option>
                            {options.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </Select>
                        )}
                      </div>
                    </td>
                    <td className={tdCls + ' font-semibold'}>{formatNaira(o.total)}</td>
                    <td className={tdCls}>
                      <Link to={`/admin/orders/${o.id}`} className="text-xs font-medium text-accent hover:underline">View</Link>
                    </td>
                  </tr>
                )
              })}
            </DataTable>
          ) : (
            <AdminEmpty
              title={rows.length ? 'No orders match the filters' : 'No orders received yet'}
              message={rows.length ? 'Try a different search or status.' : 'Orders placed on the storefront will appear here.'}
            />
          )}
        </>
      )}
    </>
  )
}

export function AdminOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  usePageMeta({ title: `Order`, noIndex: true })
  const { toast } = useToast()
  const { data: order, loading, error, reload } = useAsync(`admin-order-${orderId}`, () =>
    adminOrders.get(orderId ?? ''),
  )
  const [busy, setBusy] = useState(false)

  if (loading) return <AdminLoading label="Loading order" />
  if (error) return <AdminError message={error} onRetry={reload} />
  if (!order) {
    return (
      <AdminPageHeader
        title="Order not found"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Orders', href: '/admin/orders' }, { label: 'Not found' }]}
      />
    )
  }

  const options = NEXT[order.orderStatus] ?? []
  const isCod = order.paymentMethod === 'cash-on-delivery'

  const advance = async (next: OrderStatus) => {
    setBusy(true)
    const res = await adminOrders.transition(order.id, next)
    setBusy(false)
    if (res.ok) {
      toast(`Order marked ${next}.`, 'success')
      reload()
    } else {
      toast(res.reason ?? 'Could not update the order.', 'error')
    }
  }

  const saveFulfilment = async (f: { number: string; carrier: string; url: string; estimate: string; notes: string }) => {
    setBusy(true)
    const res = await adminOrders.updateFulfilment(order.id, {
      trackingNumber: f.number || null,
      carrierName: f.carrier || null,
      trackingUrl: f.url || null,
      deliveryEstimate: f.estimate || null,
      adminNotes: f.notes || null,
    })
    setBusy(false)
    if (res.ok) {
      toast('Fulfilment details saved.', 'success')
      reload()
    } else {
      toast(res.reason ?? 'Could not save.', 'error')
    }
  }

  return (
    <>
      <AdminPageHeader
        title={order.orderNumber}
        subtitle={`Placed ${formatDateTime(order.createdAt)}`}
        breadcrumbs={[{ label: 'Admin' }, { label: 'Orders', href: '/admin/orders' }, { label: order.orderNumber }]}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={order.orderStatus} />
            {options.length > 0 && (
              <Select
                value=""
                disabled={busy}
                onChange={(e) => {
                  if (e.target.value) void advance(e.target.value as OrderStatus)
                }}
                className="h-9 w-auto text-xs"
                aria-label="Change status"
              >
                <option value="">Move to…</option>
                {options.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            )}
          </div>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-6">
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-sm font-semibold">Items</h2>
            <ul className="mt-4 divide-y divide-line">
              {order.items.map((item, i) => (
                <li key={i} className="flex items-center gap-4 py-3">
                  {item.image && <img src={item.image} alt="" className="size-12 rounded-control object-cover" />}
                  <div className="flex-1">
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted">{item.variation ? `${item.variation} · ` : ''}×{item.quantity} @ {formatNaira(item.unitPrice)}</p>
                  </div>
                  <span className="text-sm font-semibold">{formatNaira(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 border-t border-line pt-4 text-sm">
              <div className="flex justify-between py-1"><dt className="text-muted">Subtotal</dt><dd>{formatNaira(order.subtotal)}</dd></div>
              {order.discount > 0 && <div className="flex justify-between py-1"><dt className="text-muted">Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt><dd>−{formatNaira(order.discount)}</dd></div>}
              <div className="flex justify-between py-1"><dt className="text-muted">Delivery</dt><dd>{order.deliveryFee ? formatNaira(order.deliveryFee) : 'Free'}</dd></div>
              <div className="mt-2 flex justify-between border-t border-line pt-3"><dt className="font-medium">Total</dt><dd className="font-display text-lg font-semibold">{formatNaira(order.total)}</dd></div>
              {isCod && order.codCommitmentFee != null && (
                <>
                  <div className="flex justify-between py-1">
                    <dt className="text-muted">Commitment fee ({order.commitmentFeeStatus ?? 'pending'})</dt>
                    <dd>{formatNaira(order.codCommitmentFee)}</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-muted">Balance on delivery</dt>
                    <dd className="font-semibold">{formatNaira(order.codBalance ?? 0)}</dd>
                  </div>
                </>
              )}
            </dl>
          </div>

          {order.timeline && order.timeline.length > 0 && (
            <div className="rounded-card-lg border border-line bg-paper p-5">
              <h2 className="text-sm font-semibold">Timeline</h2>
              <div className="mt-4"><OrderTimeline timeline={order.timeline} /></div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-sm font-semibold">Customer</h2>
            <div className="mt-3 text-sm text-muted">
              <p className="font-medium text-ink">{order.customer.name}</p>
              <p className="mt-1">{order.customer.email}</p>
              {order.customer.phone && <p className="mt-0.5">{order.customer.phone}</p>}
            </div>
          </div>
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-sm font-semibold">Shipping address</h2>
            {order.shippingAddress ? (
              <address className="mt-3 text-sm not-italic text-muted">
                <p className="font-medium text-ink">{order.shippingAddress.fullName}</p>
                <p>{order.shippingAddress.line1}</p>
                <p>{order.shippingAddress.city}, {order.shippingAddress.state}</p>
                <p>{order.shippingAddress.phone}</p>
              </address>
            ) : (
              <p className="mt-3 text-sm text-muted">Store pickup.</p>
            )}
          </div>
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-sm font-semibold">Payment</h2>
            <p className="mt-3"><StatusBadge status={order.paymentStatus} /></p>
            <p className="mt-2 text-sm text-muted">{paymentMethodLabel(String(order.paymentMethod))}</p>
            {order.paymentReference && <p className="mt-1 font-mono text-xs text-faint">{order.paymentReference}</p>}
            {order.notes && <p className="mt-3 rounded-control bg-canvas p-3 text-xs text-muted">{order.notes}</p>}
          </div>
          <AdminCard title="Fulfilment">
            <FulfilmentForm
              key={order.id}
              order={order}
              busy={busy}
              onSave={(f) => void saveFulfilment(f)}
            />
          </AdminCard>
        </div>
      </div>
    </>
  )
}

/** Fulfilment fields — keyed by order.id so switching orders resets the form. */
function FulfilmentForm({
  order,
  busy,
  onSave,
}: {
  order: Order
  busy: boolean
  onSave: (f: { number: string; carrier: string; url: string; estimate: string; notes: string }) => void
}) {
  const [form, setForm] = useState({
    number: order.trackingNumber ?? '',
    carrier: order.carrierName ?? '',
    url: order.trackingUrl ?? '',
    estimate: order.deliveryEstimate ?? '',
    notes: order.adminNotes ?? '',
  })
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <div className="grid gap-3">
      <Field label="Tracking number">
        <TextInput value={form.number} onChange={set('number')} />
      </Field>
      <Field label="Carrier">
        <TextInput value={form.carrier} onChange={set('carrier')} />
      </Field>
      <Field label="Tracking URL">
        <TextInput value={form.url} onChange={set('url')} />
      </Field>
      <Field label="Delivery estimate">
        <TextInput value={form.estimate} onChange={set('estimate')} />
      </Field>
      <Field label="Admin notes (internal)">
        <TextInput value={form.notes} onChange={set('notes')} />
      </Field>
      <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onSave(form)}>
        {busy ? 'Saving…' : 'Save fulfilment details'}
      </button>
    </div>
  )
}
