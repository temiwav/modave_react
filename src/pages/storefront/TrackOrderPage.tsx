import { PackageSearch, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { deliveryMethodInfo, paymentMethodLabel } from '@/config/commerce'
import { usePageMeta } from '@/hooks/usePageMeta'
import { formatDateTime, formatNaira } from '@/lib/format'
import { orderService } from '@/services/orders'
import type { Order } from '@/types'
import { Breadcrumbs, Spinner, StatusBadge } from '@/components/ui/primitives'
import { OrderTimeline } from '@/components/storefront/OrderTimeline'

/**
 * Public order tracking — designed around a future public track-order
 * endpoint (Supabase Edge Function, RLS-scoped); currently served by mock data.
 */
export function TrackOrderPage() {
  usePageMeta({ title: 'Track your order' })
  const [orderNumber, setOrderNumber] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Order | null>(null)
  const [searched, setSearched] = useState(false)

  const track = async () => {
    const q = orderNumber.trim()
    if (!q) return
    setLoading(true)
    setSearched(true)
    setResult((await orderService.trackOrder(q, email.trim() || undefined)) ?? null)
    setLoading(false)
  }

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Track order' }]} />

      <div className="mx-auto mt-6 max-w-2xl">
        <div className="text-center">
          <PackageSearch className="mx-auto size-10 text-accent" />
          <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Track your order</h1>
          <p className="mt-2 text-sm text-muted">
            Enter your order number (e.g. <span className="font-medium text-ink">MDV-261205-K7QX9</span>) to see where your order is.
          </p>
        </div>

        <form
          className="mt-6 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void track()
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
            <input
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="Order number"
              aria-label="Order number"
              className="field pl-10 font-mono uppercase"
            />
          </div>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Order email (for full details)"
            aria-label="Order email"
            className="field w-full sm:w-64"
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? <Spinner className="size-4 border-white/30 border-t-white" /> : 'Track'}
          </button>
        </form>

        {loading ? null : result ? (
          <div className="mt-8 flex flex-col gap-6">
            <div className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-semibold">{result.orderNumber}</p>
                  <p className="mt-0.5 text-xs text-muted">Placed {formatDateTime(result.createdAt)}</p>
                </div>
                <div className="flex gap-2">
                  <StatusBadge status={result.paymentStatus} />
                  <StatusBadge status={result.orderStatus} />
                </div>
              </div>

              {result.timeline && result.timeline.length > 0 && (
                <div className="mt-6 border-t border-line pt-6">
                  <OrderTimeline timeline={result.timeline} />
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-card-lg border border-line bg-paper p-5 text-sm">
                <h2 className="font-semibold">Delivery</h2>
                {result.shippingAddress?.fullName ? (
                  <address className="mt-2 not-italic text-muted">
                    <p className="font-medium text-ink">{result.shippingAddress.fullName}</p>
                    <p>{result.shippingAddress.line1}</p>
                    <p>{result.shippingAddress.city}, {result.shippingAddress.state}</p>
                  </address>
                ) : result.shippingAddress?.city || result.shippingAddress?.state ? (
                  <p className="mt-2 text-muted">
                    Delivering to {[result.shippingAddress.city, result.shippingAddress.state].filter(Boolean).join(', ')}
                  </p>
                ) : (
                  <p className="mt-2 text-muted">Store pickup — Modave Studio, Lagos.</p>
                )}
                {result.deliveryMethod && (
                  <p className="mt-2 text-xs text-muted">
                    {deliveryMethodInfo(String(result.deliveryMethod)).label} · {deliveryMethodInfo(String(result.deliveryMethod)).estimate}
                  </p>
                )}
              </div>
              <div className="rounded-card-lg border border-line bg-paper p-5 text-sm">
                <h2 className="font-semibold">Summary</h2>
                <p className="mt-2 text-muted">
                  {result.items.reduce((s, i) => s + i.quantity, 0)} items · {paymentMethodLabel(String(result.paymentMethod))}
                </p>
                <p className="mt-1 font-display text-lg font-semibold">{formatNaira(result.total)}</p>
                <Link to={`/order-confirmation/${result.orderNumber}`} className="mt-3 inline-block text-xs font-medium text-accent underline-offset-2 hover:underline">
                  View full order details →
                </Link>
              </div>
            </div>
          </div>
        ) : searched ? (
          <div className="mt-8 rounded-card-lg border border-line bg-canvas p-8 text-center">
            <p className="font-medium">We couldn't find that order</p>
            <p className="mt-2 text-sm text-muted">
              Check the order number in your confirmation email and try again — or{' '}
              <Link to="/contact" className="font-medium text-accent underline-offset-2 hover:underline">contact us</Link>.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
