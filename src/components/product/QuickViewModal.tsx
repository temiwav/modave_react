import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useShopUi } from '@/context/ShopUiProvider'
import { useAddToCart } from '@/hooks/useAddToCart'
import { stockLabel } from '@/lib/cart'
import { cx, discountPercent } from '@/lib/format'
import { Modal } from '@/components/ui/overlay'
import { Price, QuantityStepper, Rating } from '@/components/ui/primitives'

/** Quick-view modal — mirrors .mdv-quickview. */
export function QuickViewModal() {
  const { quickView, closeQuickView } = useShopUi()
  const addToCart = useAddToCart()
  const [size, setSize] = useState<string>()
  const [color, setColor] = useState<string>()
  const [qty, setQty] = useState(1)

  useEffect(() => {
    setSize(quickView?.sizes?.[0])
    setColor(quickView?.colors?.[0])
    setQty(1)
  }, [quickView])

  if (!quickView) return null
  const p = quickView

  return (
    <Modal open onClose={closeQuickView} wide>
      <button
        type="button"
        aria-label="Close quick view"
        onClick={closeQuickView}
        className="absolute top-3 right-3 z-20 flex size-9 items-center justify-center rounded-control bg-paper/80 text-ink hover:bg-canvas"
      >
        ×
      </button>
      <div className="grid sm:grid-cols-2">
        <div className="bg-canvas">
          <img src={p.thumbnail ?? p.images[0]} alt={p.name} className="aspect-[4/5] w-full object-cover" />
        </div>
        <div className="flex flex-col gap-3 p-6">
          {p.brand && <span className="kicker">{p.brand}</span>}
          <h2 className="text-xl font-semibold">{p.name}</h2>
          {p.rating != null && <Rating value={p.rating} count={p.reviewCount} />}
          <Price price={p.price} originalPrice={p.originalPrice} className="text-lg" />
          {discountPercent(p.price, p.originalPrice) > 0 && (
            <span className="badge badge-accent w-fit">Save {discountPercent(p.price, p.originalPrice)}%</span>
          )}
          <p className="line-clamp-3 text-sm leading-relaxed text-muted">{p.description}</p>

          {p.colors && p.colors.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Colour</p>
              <div className="flex flex-wrap gap-1.5">
                {p.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cx('chip', color === c ? 'chip-active' : 'chip-outline')}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {p.sizes && p.sizes.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Size</p>
              <div className="flex flex-wrap gap-1.5">
                {p.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={cx('chip min-w-10', size === s ? 'chip-active' : 'chip-outline')}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-muted">{stockLabel(p)}</p>

          <div className="mt-auto flex items-center gap-2.5 pt-2">
            <QuantityStepper value={qty} onChange={setQty} max={Math.max(p.stock, 1)} />
            <button
              type="button"
              className="btn btn-primary flex-1"
              disabled={p.stockStatus === 'out_of_stock'}
              onClick={() => {
                if (addToCart(p, qty, { size, color })) closeQuickView()
              }}
            >
              Add to cart
            </button>
          </div>
          <Link
            to={`/product/${p.slug}`}
            className="text-center text-sm font-medium text-accent underline-offset-4 hover:underline"
            onClick={closeQuickView}
          >
            View full details
          </Link>
        </div>
      </div>
    </Modal>
  )
}
