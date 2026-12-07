import { ArrowRight, ShoppingBag, Trash2, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { site } from '@/config/site'
import { useCart } from '@/context/CartProvider'
import { useToast } from '@/context/ToastProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { calculateTotals } from '@/lib/cart'
import { formatNaira } from '@/lib/format'
import { OrderSummaryCard } from '@/components/cart/OrderSummaryCard'
import { Breadcrumbs, EmptyState, QuantityStepper } from '@/components/ui/primitives'

export function CartPage() {
  usePageMeta({ title: 'Shopping bag' })
  const cart = useCart()
  const { toast } = useToast()
  const totals = calculateTotals(cart.lines)
  const remaining = Math.max(0, site.freeDeliveryThreshold - totals.subtotal)

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Shopping bag' }]} />
      <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Shopping bag</h1>

      {cart.lines.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={<ShoppingBag className="size-10" />}
            title="Your bag is empty"
            message="Browse the collections and add pieces you love."
            action={<Link to="/shop" className="btn btn-primary">Continue shopping</Link>}
          />
        </div>
      ) : (
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
          {/* Lines — responsive table on desktop, cards on mobile */}
          <div>
            <div className="hidden grid-cols-[2fr_1fr_1fr_auto] gap-4 border-b border-line pb-3 text-xs font-semibold tracking-[0.1em] text-muted uppercase sm:grid">
              <span>Product</span>
              <span>Quantity</span>
              <span className="text-right">Total</span>
              <span className="w-8" />
            </div>
            <ul className="divide-y divide-line">
              {cart.lines.map((line) => {
                const key = `${line.product.id}:${line.size ?? ''}:${line.color ?? ''}`
                return (
                  <li key={key} className="grid grid-cols-[80px_1fr] gap-4 py-5 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-center">
                    <div className="flex gap-4 max-sm:col-span-2">
                      <img
                        src={line.product.thumbnail ?? line.product.images[0]}
                        alt={line.product.name}
                        className="size-20 rounded-control object-cover sm:size-24"
                      />
                      <div className="min-w-0">
                        <Link to={`/product/${line.product.slug}`} className="line-clamp-2 font-medium hover:text-accent">
                          {line.product.name}
                        </Link>
                        {(line.size || line.color) && (
                          <p className="mt-1 text-xs text-muted">{[line.color, line.size].filter(Boolean).join(' / ')}</p>
                        )}
                        <p className="mt-1 text-sm text-muted">{formatNaira(line.product.price)} each</p>
                      </div>
                    </div>
                    <div className="flex items-center">
                      <QuantityStepper
                        size="sm"
                        value={line.quantity}
                        max={line.product.stock}
                        onChange={(q) => cart.setQuantity(line.product, q, { size: line.size, color: line.color })}
                      />
                    </div>
                    <p className="flex items-center font-semibold sm:justify-end">{formatNaira(line.lineTotal)}</p>
                    <button
                      type="button"
                      aria-label={`Remove ${line.product.name}`}
                      className="flex w-8 items-start justify-end pt-1 text-faint hover:text-danger sm:items-center sm:pt-0"
                      onClick={() => {
                        cart.remove(line.product.id, { size: line.size, color: line.color })
                        toast('Removed from cart.')
                      }}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                )
              })}
            </ul>

            <div className="mt-4 flex items-center justify-between">
              <Link to="/shop" className="text-sm font-medium text-accent underline-offset-4 hover:underline">
                ← Continue shopping
              </Link>
              <button type="button" className="text-sm text-muted hover:text-danger" onClick={() => { cart.clear(); toast('Cart cleared.') }}>
                Clear bag
              </button>
            </div>
          </div>

          {/* Summary */}
          <div className="sticky top-24">
            {remaining > 0 && (
              <div className="mb-4 rounded-card border border-line bg-canvas p-4 text-xs text-muted">
                <p className="flex items-center gap-2">
                  <Truck className="size-4 text-accent" />
                  Add <span className="font-semibold text-ink">{formatNaira(remaining)}</span> more for free delivery
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas-deep">
                  <div className="h-full bg-accent transition-all" style={{ width: `${Math.min(100, (totals.subtotal / site.freeDeliveryThreshold) * 100)}%` }} />
                </div>
              </div>
            )}
            <OrderSummaryCard totals={totals} deliveryNote="Delivery and payment are selected at checkout.">
              <Link to="/checkout" className="btn btn-primary btn-block mt-5">
                Proceed to checkout <ArrowRight className="size-4" />
              </Link>
            </OrderSummaryCard>
          </div>
        </div>
      )}
    </div>
  )
}
