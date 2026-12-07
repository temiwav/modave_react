import { Heart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useWishlist } from '@/context/WishlistProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { Breadcrumbs, EmptyState } from '@/components/ui/primitives'
import { ProductCard } from '@/components/product/ProductCard'

export function WishlistPage() {
  usePageMeta({ title: 'Wishlist' })
  const wishlist = useWishlist()

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Wishlist' }]} />
      <div className="mt-3 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Wishlist</h1>
          <p className="mt-2 text-sm text-muted">
            {wishlist.count} {wishlist.count === 1 ? 'item' : 'items'} saved
          </p>
        </div>
        {wishlist.count > 0 && (
          <button type="button" className="text-sm text-muted hover:text-danger" onClick={wishlist.clear}>
            Clear all
          </button>
        )}
      </div>

      {wishlist.products.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={<Heart className="size-10" />}
            title="Your wishlist is empty"
            message="Tap the heart on any product to save it here for later."
            action={<Link to="/shop" className="btn btn-primary">Discover products</Link>}
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
          {wishlist.products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  )
}
