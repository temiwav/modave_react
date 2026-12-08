import { Eye, Heart, Scale, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LOW_STOCK_THRESHOLD } from '@/config/commerce'
import { useShopUi } from '@/context/ShopUiProvider'
import { useToast } from '@/context/ToastProvider'
import { useWishlist } from '@/context/WishlistProvider'
import { useAddToCart } from '@/hooks/useAddToCart'
import { cx, discountPercent } from '@/lib/format'
import type { Product } from '@/types'
import { Price, Rating } from '@/components/ui/primitives'

/** Storefront product card — mirrors .mdv-card (image 4:5, hover actions). */
export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const wishlist = useWishlist()
  const ui = useShopUi()
  const { toast } = useToast()
  const addToCart = useAddToCart()
  const wished = wishlist.has(product.id)
  const compared = ui.compareHas(product.id)
  const pct = discountPercent(product.price, product.originalPrice)
  const image = product.thumbnail ?? product.images[0]
  const second = product.images[1]

  return (
    <div className={cx('group flex flex-col', className)}>
      <div className="relative overflow-hidden rounded-card bg-canvas">
        <Link to={`/product/${product.slug}`} aria-label={product.name} tabIndex={-1}>
          <img
            src={image}
            alt={product.name}
            loading="lazy"
            className={cx(
              'aspect-square w-full object-contain p-5 transition-transform duration-300 group-hover:scale-[1.03]',
              product.stockStatus === 'out_of_stock' && 'opacity-70',
            )}
          />
          {second && (
            <img
              src={second}
              alt=""
              aria-hidden
              loading="lazy"
              className="absolute inset-0 aspect-square w-full object-contain p-5 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
          )}
        </Link>

        {/* badges — mirrors .mdv-badge-wrap */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {pct > 0 && <span className="badge badge-accent">-{pct}%</span>}
          {product.tags?.includes('new') && <span className="badge badge-ink">New</span>}
          {product.stockStatus === 'preorder' && <span className="badge badge-info">Pre-order</span>}
          {product.stockStatus === 'out_of_stock' && <span className="badge badge-danger">Sold out</span>}
          {product.stockStatus !== 'out_of_stock' && product.stock <= LOW_STOCK_THRESHOLD && product.stock > 0 && (
            <span className="badge badge-warning">Only {product.stock} left</span>
          )}
        </div>

        {/* hover quick actions — mirrors .mdv-card-actions */}
        <div className="absolute top-3 right-3 flex translate-x-2 flex-col gap-1.5 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100">
          <button
            type="button"
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            className={cx(
              'flex size-9 items-center justify-center rounded-control bg-paper shadow-xs transition-colors',
              wished ? 'text-accent' : 'text-ink hover:bg-ink hover:text-white',
            )}
            onClick={() => {
              const nowWished = wishlist.toggle(product)
              toast(nowWished ? 'Added to wishlist.' : 'Removed from wishlist.', 'success')
            }}
          >
            <Heart className={cx('size-4', wished && 'fill-current')} />
          </button>
          <button
            type="button"
            aria-label="Quick view"
            className="flex size-9 items-center justify-center rounded-control bg-paper text-ink shadow-xs transition-colors hover:bg-ink hover:text-white"
            onClick={() => ui.openQuickView(product)}
          >
            <Eye className="size-4" />
          </button>
          <button
            type="button"
            aria-label={compared ? 'Remove from compare' : 'Compare'}
            className={cx(
              'flex size-9 items-center justify-center rounded-control bg-paper shadow-xs transition-colors',
              compared ? 'text-accent' : 'text-ink hover:bg-ink hover:text-white',
            )}
            onClick={() => {
              const nowCompared = ui.toggleCompare(product)
              toast(nowCompared ? 'Added to compare.' : 'Removed from compare.', 'success')
            }}
          >
            <Scale className="size-4" />
          </button>
        </div>

        {/* add to cart strip */}
        {product.stockStatus !== 'out_of_stock' && (
          <button
            type="button"
            className="absolute inset-x-3 bottom-3 flex h-10 translate-y-2 items-center justify-center gap-2 rounded-control bg-ink text-sm font-medium text-white opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 hover:bg-accent"
            onClick={() => addToCart(product)}
          >
            <ShoppingBag className="size-4" />
            Add to cart
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-3">
        {product.brand && <span className="text-xs text-muted">{product.brand}</span>}
        <Link
          to={`/product/${product.slug}`}
          className="mt-0.5 line-clamp-2 text-sm font-medium text-ink hover:text-accent"
        >
          {product.name}
        </Link>
        {product.rating != null && <Rating value={product.rating} count={product.reviewCount} className="mt-1" />}
        <Price price={product.price} originalPrice={product.originalPrice} className="mt-1.5" />
      </div>
    </div>
  )
}
