import { Heart, Home, Search, ShoppingBag, User } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useCart } from '@/context/CartProvider'
import { useShopUi } from '@/context/ShopUiProvider'
import { cx } from '@/lib/format'

/** Mobile bottom toolbar — mirrors .mdv-toolbar. */
export function MobileToolbar() {
  const cart = useCart()
  const ui = useShopUi()
  const { pathname } = useLocation()

  const item = (active: boolean) =>
    cx('flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium', active ? 'text-ink' : 'text-muted')

  return (
    <nav
      className="fixed right-0 bottom-0 left-0 z-[80] border-t border-line bg-paper/95 backdrop-blur-md lg:hidden"
      aria-label="Quick navigation"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0px)' }}
    >
      <div className="flex items-stretch">
        <Link to="/" className={item(pathname === '/')}>
          <Home className="size-5" />
          Home
        </Link>
        <button type="button" className={item(false)} onClick={() => ui.setSearchOpen(true)}>
          <Search className="size-5" />
          Search
        </button>
        <button type="button" className={item(false)} onClick={() => ui.setCartOpen(true)}>
          <span className="relative">
            <ShoppingBag className="size-5" />
            {cart.count > 0 && (
              <span className="absolute -top-1.5 -right-2 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white">
                {cart.count}
              </span>
            )}
          </span>
          Cart
        </button>
        <Link to="/wishlist" className={item(pathname === '/wishlist')}>
          <Heart className="size-5" />
          Wishlist
        </Link>
        <Link to="/account" className={item(pathname.startsWith('/account'))}>
          <User className="size-5" />
          Account
        </Link>
      </div>
    </nav>
  )
}
