import { CheckCircle2, Package, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { paymentMethodLabel, deliveryMethodInfo } from '@/config/commerce'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { formatDateTime, formatNaira } from '@/lib/format'
import { orderService } from '@/services/orders'
import { EmptyState, PageLoader, StatusBadge } from '@/components/ui/primitives'
import { OrderTimeline } from '@/components/storefront/OrderTimeline'

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>()
  usePageMeta({ title: 'Order confirmation' })
  const { data: order, loading } = useAsync(`order:${orderNumber}`, () =>
    orderService.getByNumber(orderNumber ?? ''),
  )

  if (loading) return <PageLoader label="Loading order" />

  if (!order) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="Order not found"
          message="We could not find that order — check the number and try again."
          action={<Link to="/track-order" className="btn btn-primary">Track an order</Link>}
        />
      </div>
    )
  }

  const rows: Array<[string, string]> = [
    ['Subtotal', formatNaira(order.subtotal)],
    ...(order.discount > 0 ? [['Discount', `−${formatNaira(order.discount)}`] as [string, string]] : []),
    ['Delivery', order.deliveryFee > 0 ? formatNaira(order.deliveryFee) : 'Free'],
    ...(order.tax > 0 ? [['Tax', formatNaira(order.tax)] as [string, string]] : []),
  ]

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        {/* Success header */}
        <div className="text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-success-soft">
            <CheckCircle2 className="size-8 text-success" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">Thank you, {order.customer.name.split(' ')[0]}!</h1>
          <p className="mt-2 text-sm text-muted">
            Your order <span className="font-semibold text-ink">{order.orderNumber}</span> has been placed.
            A confirmation will be sent to {order.customer.email}.
          </p>
        </div>

        {/* Meta strip */}
        <div className="mt-8 grid grid-cols-2 gap-4 rounded-card-lg border border-line bg-canvas p-5 text-center sm:grid-cols-4">
          <div>
            <p className="text-xs text-muted">Order number</p>
            <p className="mt-1 text-sm font-semibold">{order.orderNumber}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Date</p>
            <p className="mt-1 text-sm font-semibold">{formatDateTime(order.createdAt)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Payment</p>
            <p className="mt-1"><StatusBadge status={order.paymentStatus} /></p>
          </div>
          <div>
            <p className="text-xs text-muted">Status</p>
            <p className="mt-1"><StatusBadge status={order.orderStatus} /></p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {/* Items */}
          <div className="rounded-card-lg border border-line bg-paper p-5 sm:col-span-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Package className="size-4 text-accent" /> Items ({order.items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
            <ul className="mt-4 divide-y divide-line">
              {order.items.map((item, i) => (
                <li key={i} className="flex items-center gap-4 py-3.5">
                  {item.image && <img src={item.image} alt="" className="size-14 rounded-control object-cover" />}
                  <div className="flex-1">
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted">
                      {item.variation ? `${item.variation} · ` : ''}×{item.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">{formatNaira(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 border-t border-line pt-4 text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between py-1">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
              <div className="mt-2 flex justify-between border-t border-line pt-3">
                <dt className="font-medium">Total</dt>
                <dd className="font-display text-lg font-semibold">{formatNaira(order.total)}</dd>
              </div>
            </dl>
          </div>

          {/* Delivery */}
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-base font-semibold">Delivery</h2>
            {order.shippingAddress ? (
              <address className="mt-3 text-sm not-italic text-muted">
                <p className="font-medium text-ink">{order.shippingAddress.fullName}</p>
                <p>{order.shippingAddress.line1}</p>
                {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                <p>{order.shippingAddress.city}, {order.shippingAddress.state}</p>
                <p>{order.shippingAddress.phone}</p>
              </address>
            ) : (
              <p className="mt-3 text-sm text-muted">Store pickup — Modave Studio, Lagos.</p>
            )}
            {order.deliveryMethod && (
              <p className="mt-3 text-xs text-muted">
                {deliveryMethodInfo(String(order.deliveryMethod)).label} · {deliveryMethodInfo(String(order.deliveryMethod)).estimate}
              </p>
            )}
          </div>

          {/* Payment */}
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-base font-semibold">Payment</h2>
            <p className="mt-3 text-sm text-muted">{paymentMethodLabel(String(order.paymentMethod))}</p>
            {order.paymentReference && (
              <p className="mt-1 text-xs text-faint">Ref: {order.paymentReference}</p>
            )}
            {order.notes && <p className="mt-3 rounded-control bg-canvas p-3 text-xs text-muted">{order.notes}</p>}
          </div>
        </div>

        {/* Timeline */}
        {order.timeline && order.timeline.length > 0 && (
          <div className="mt-6 rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-base font-semibold">Order progress</h2>
            <div className="mt-4">
              <OrderTimeline timeline={order.timeline} />
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/shop" className="btn btn-primary">Continue shopping</Link>
          <Link to="/track-order" className="btn btn-outline">Track this order</Link>
          <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
            <Printer className="size-4" /> Print
          </button>
        </div>
      </div>
    </div>
  )
}
