import { ShoppingBag, Trash2, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { site } from '@/config/site'
import { useCart } from '@/context/CartProvider'
import { useShopUi } from '@/context/ShopUiProvider'
import { useToast } from '@/context/ToastProvider'
import { formatNaira } from '@/lib/format'
import { Drawer } from '@/components/ui/overlay'
import { QuantityStepper } from '@/components/ui/primitives'

/** Sliding cart drawer — mirrors .mdv-drawer cart panel. */
export function CartDrawer() {
  const { cartOpen, setCartOpen } = useShopUi()
  const cart = useCart()
  const { toast } = useToast()
  const close = () => setCartOpen(false)
  const subtotal = cart.lines.reduce((s, l) => s + l.lineTotal, 0)
  const freeAt = site.freeDeliveryThreshold
  const remaining = Math.max(0, freeAt - subtotal)

  return (
    <Drawer
      open={cartOpen}
      onClose={close}
      title={`Shopping bag (${cart.count})`}
      footer={
        cart.lines.length > 0 ? (
          <div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Subtotal</span>
              <span className="font-display text-lg font-semibold">{formatNaira(subtotal)}</span>
            </div>
            <p className="mt-1 text-xs text-muted">Delivery calculated at checkout.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to="/cart" className="btn btn-outline" onClick={close}>
                View cart
              </Link>
              <Link to="/checkout" className="btn btn-primary" onClick={close}>
                Checkout
              </Link>
            </div>
          </div>
        ) : undefined
      }
    >
      {cart.lines.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
          <ShoppingBag className="size-10 text-faint" />
          <p className="font-medium">Your bag is empty</p>
          <p className="text-sm text-muted">Add pieces you love and they will show up here.</p>
          <Link to="/shop" className="btn btn-primary mt-2" onClick={close}>
            Start shopping
          </Link>
        </div>
      ) : (
        <div className="px-5">
          {/* free-delivery progress — mirrors original free-shipping meter */}
          {remaining > 0 ? (
            <div className="border-b border-line py-4">
              <p className="flex items-center gap-2 text-xs text-muted">
                <Truck className="size-4" /> You're {formatNaira(remaining)} away from free delivery
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas-deep">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${Math.min(100, (subtotal / freeAt) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="border-b border-line py-4">
              <p className="flex items-center gap-2 text-xs font-medium text-success">
                <Truck className="size-4" /> You've unlocked free standard delivery
              </p>
            </div>
          )}

          <ul className="divide-y divide-line">
            {cart.lines.map((line) => {
              const key = `${line.product.id}:${line.size ?? ''}:${line.color ?? ''}`
              return (
                <li key={key} className="flex gap-3.5 py-4">
                  <img
                    src={line.product.thumbnail ?? line.product.images[0]}
                    alt={line.product.name}
                    className="size-20 rounded-control object-cover"
                  />
                  <div className="flex flex-1 flex-col">
                    <Link
                      to={`/product/${line.product.slug}`}
                      className="line-clamp-2 text-sm font-medium hover:text-accent"
                      onClick={close}
                    >
                      {line.product.name}
                    </Link>
                    {(line.size || line.color) && (
                      <span className="mt-0.5 text-xs text-muted">
                        {[line.color, line.size].filter(Boolean).join(' / ')}
                      </span>
                    )}
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <QuantityStepper
                        size="sm"
                        value={line.quantity}
                        max={line.product.stock}
                        onChange={(q) => cart.setQuantity(line.product, q, { size: line.size, color: line.color })}
                      />
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold">{formatNaira(line.lineTotal)}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${line.product.name}`}
                          className="text-faint hover:text-danger"
                          onClick={() => {
                            cart.remove(line.product.id, { size: line.size, color: line.color })
                            toast('Removed from cart.')
                          }}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </Drawer>
  )
}
