import { Package } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { formatDate, formatDateTime, formatNaira } from '@/lib/format'
import { orderService } from '@/services/orders'
import { EmptyState, PageLoader, StatusBadge } from '@/components/ui/primitives'
import { OrderTimeline } from '@/components/storefront/OrderTimeline'

export function OrdersPage() {
  usePageMeta({ title: 'My orders' })
  const { session } = useAuth()
  const { data: orders, loading } = useAsync(`orders:${session?.uid}`, () =>
    orderService.listUserOrders(session?.uid ?? ''),
  )

  return (
    <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
      <h2 className="text-base font-semibold">Orders</h2>
      {loading ? (
        <PageLoader />
      ) : !orders?.length ? (
        <div className="mt-6">
          <EmptyState
            icon={<Package className="size-10" />}
            title="No orders yet"
            message="When you place an order it will show up here."
            action={<Link to="/shop" className="btn btn-primary">Start shopping</Link>}
          />
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs tracking-wide text-muted uppercase">
                <th className="pb-3 font-semibold">Order</th>
                <th className="pb-3 font-semibold">Date</th>
                <th className="pb-3 font-semibold">Status</th>
                <th className="pb-3 text-right font-semibold">Total</th>
                <th className="pb-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3.5 font-mono text-sm">{o.orderNumber}</td>
                  <td className="py-3.5 text-muted">{formatDate(o.createdAt)}</td>
                  <td className="py-3.5"><StatusBadge status={o.orderStatus} /></td>
                  <td className="py-3.5 text-right font-semibold">{formatNaira(o.total)}</td>
                  <td className="py-3.5 text-right">
                    <Link to={`/account/orders/${o.orderNumber}`} className="font-medium text-accent hover:underline">
                      Details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function OrderDetailPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>()
  usePageMeta({ title: `Order ${orderNumber}` })
  const { data: order, loading } = useAsync(`order:${orderNumber}`, () =>
    orderService.getByNumber(orderNumber ?? ''),
  )

  if (loading) return <PageLoader />
  if (!order) {
    return (
      <EmptyState
        title="Order not found"
        message="This order does not exist or belongs to another account."
        action={<Link to="/account/orders" className="btn btn-primary">Back to orders</Link>}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-sm font-semibold">{order.orderNumber}</p>
            <p className="mt-0.5 text-xs text-muted">Placed {formatDateTime(order.createdAt)}</p>
          </div>
          <div className="flex gap-2">
            <StatusBadge status={order.paymentStatus} />
            <StatusBadge status={order.orderStatus} />
          </div>
        </div>
        <ul className="mt-5 divide-y divide-line">
          {order.items.map((item, i) => (
            <li key={i} className="flex items-center gap-4 py-3.5">
              {item.image && <img src={item.image} alt="" className="size-14 rounded-control object-cover" />}
              <div className="flex-1">
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted">{item.variation ? `${item.variation} · ` : ''}×{item.quantity}</p>
              </div>
              <span className="text-sm font-semibold">{formatNaira(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t border-line pt-4">
          <span className="text-sm text-muted">Total (incl. {formatNaira(order.deliveryFee)} delivery)</span>
          <span className="font-display text-lg font-semibold">{formatNaira(order.total)}</span>
        </div>
      </section>

      {order.timeline && order.timeline.length > 0 && (
        <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
          <h2 className="text-base font-semibold">Order progress</h2>
          <div className="mt-4">
            <OrderTimeline timeline={order.timeline} />
          </div>
        </section>
      )}
    </div>
  )
}

export function AddressesPage() {
  usePageMeta({ title: 'Addresses' })
  const { session } = useAuth()
  const addr = session?.customer.address

  return (
    <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Saved addresses</h2>
        <button type="button" className="btn btn-outline btn-sm" disabled title="Coming in Phase 2">
          Add address
        </button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {addr ? (
          <address className="rounded-card border border-line bg-canvas p-4 text-sm not-italic text-muted">
            <p className="font-medium text-ink">{addr.fullName}</p>
            <p>{addr.line1}</p>
            <p>{addr.city}, {addr.state}</p>
            <p>{addr.phone}</p>
          </address>
        ) : (
          <p className="text-sm text-muted">No saved addresses — addresses are captured at checkout in Phase 1.</p>
        )}
      </div>
    </section>
  )
}
