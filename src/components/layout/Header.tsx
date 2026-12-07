import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { site } from '@/config/site'
import { mainNav, shopCategories } from '@/config/navigation'
import { useAuth } from '@/context/AuthProvider'
import { useCart } from '@/context/CartProvider'
import { useShopUi } from '@/context/ShopUiProvider'
import { useWishlist } from '@/context/WishlistProvider'
import { cx } from '@/lib/format'

function IconButton({
  label,
  count,
  onClick,
  href,
  children,
}: {
  label: string
  count?: number
  onClick?: () => void
  href?: string
  children: React.ReactNode
}) {
  const inner = (
    <>
      {children}
      {count != null && count > 0 && (
        <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white">
          {count > 99 ? '99' : count}
        </span>
      )}
    </>
  )
  const cls =
    'relative flex size-10 items-center justify-center rounded-control text-ink transition-colors hover:bg-canvas-deep'
  if (href) {
    return (
      <Link to={href} aria-label={label} className={cls}>
        {inner}
      </Link>
    )
  }
  return (
    <button type="button" aria-label={label} className={cls} onClick={onClick}>
      {inner}
    </button>
  )
}

function AccountMenu() {
  const { session, isSignedIn, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const itemCls = 'flex items-center gap-2 px-4 py-2.5 text-sm text-ink hover:bg-canvas'

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="Account"
        aria-expanded={open}
        className="relative flex size-10 items-center justify-center rounded-control text-ink transition-colors hover:bg-canvas-deep"
        onClick={() => setOpen((v) => !v)}
      >
        <User className="size-5" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-card border border-line bg-paper py-1.5 shadow-lg animate-fade-in">
          {isSignedIn && (
            <p className="border-b border-line px-4 py-2.5 text-sm font-medium text-ink">
              Hi, {session?.customer.name.split(' ')[0]}
            </p>
          )}
          {isSignedIn ? (
            <>
              <Link role="menuitem" className={itemCls} to="/account" onClick={() => setOpen(false)}>Dashboard</Link>
              <Link role="menuitem" className={itemCls} to="/account/orders" onClick={() => setOpen(false)}>Orders</Link>
              <Link role="menuitem" className={itemCls} to="/wishlist" onClick={() => setOpen(false)}>Wishlist</Link>
              <button
                role="menuitem"
                type="button"
                className={cx(itemCls, 'w-full text-left')}
                onClick={() => {
                  setOpen(false)
                  void signOut().then(() => navigate('/'))
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link role="menuitem" className={itemCls} to="/login" onClick={() => setOpen(false)}>
                <User className="size-4" /> Sign in
              </Link>
              <Link role="menuitem" className={itemCls} to="/register" onClick={() => setOpen(false)}>Create account</Link>
              <Link role="menuitem" className={itemCls} to="/track-order" onClick={() => setOpen(false)}>Track order</Link>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function Header() {
  const cart = useCart()
  const wishlist = useWishlist()
  const ui = useShopUi()
  const [shopOpen, setShopOpen] = useState(false)

  return (
    <>
      {/* Announcement bar — mirrors .mdv-topbar (ink bar) */}
      <div className="bg-ink text-white">
        <div className="container-page flex h-[34px] items-center justify-center gap-2 text-xs tracking-wide">
          <span>{site.announcement}</span>
          <span className="text-white/40" aria-hidden>·</span>
          <Link to="/track-order" className="underline underline-offset-2 hover:text-white/80">
            Track your order
          </Link>
        </div>
      </div>

      {/* Sticky translucent header — mirrors .mdv-header */}
      <header className="sticky top-0 z-[90] border-b border-line bg-paper/85 backdrop-blur-md">
        <div className="container-page flex h-[72px] items-center gap-3">
          <button
            type="button"
            aria-label="Open menu"
            className="flex size-10 items-center justify-center rounded-control text-ink hover:bg-canvas-deep lg:hidden"
            onClick={() => ui.setMenuOpen(true)}
          >
            <Menu className="size-5" />
          </button>

          <Link to="/" aria-label="Modave home" className="shrink-0">
            <img src="/images/logo/logo.svg" alt="Modave" className="h-6 w-auto" />
          </Link>

          {/* Desktop nav — mirrors .mdv-nav */}
          <nav className="ml-8 hidden items-center gap-1 lg:flex" aria-label="Main">
            {mainNav.map((item) =>
              item.children ? (
                <div
                  key={item.label}
                  className="relative"
                  onMouseEnter={() => setShopOpen(true)}
                  onMouseLeave={() => setShopOpen(false)}
                >
                  <NavLink
                    to={item.href}
                    className={({ isActive }) =>
                      cx(
                        'flex items-center gap-1 rounded-control px-3.5 py-2 text-sm font-medium transition-colors',
                        isActive ? 'text-ink' : 'text-muted hover:text-ink',
                      )
                    }
                  >
                    {item.label}
                    <ChevronDown className={cx('size-3.5 transition-transform', shopOpen && 'rotate-180')} />
                  </NavLink>
                  {shopOpen && (
                    <div className="absolute left-0 z-50 w-56 pt-1" role="menu">
                      <div className="overflow-hidden rounded-card border border-line bg-paper py-1.5 shadow-lg animate-fade-in">
                        {item.children.map((child) => (
                          <Link
                            key={child.href}
                            role="menuitem"
                            to={child.href}
                            className="block px-4 py-2.5 text-sm text-muted hover:bg-canvas hover:text-ink"
                            onClick={() => setShopOpen(false)}
                          >
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <NavLink
                  key={item.label}
                  to={item.href}
                  className={({ isActive }) =>
                    cx(
                      'rounded-control px-3.5 py-2 text-sm font-medium transition-colors',
                      isActive ? 'text-ink' : 'text-muted hover:text-ink',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ),
            )}
          </nav>

          <div className="ml-auto flex items-center gap-0.5">
            <IconButton label="Search" onClick={() => ui.setSearchOpen(true)}>
              <Search className="size-5" />
            </IconButton>
            <AccountMenu />
            <IconButton label="Wishlist" count={wishlist.count} href="/wishlist">
              <Heart className="size-5" />
            </IconButton>
            <IconButton label="Cart" count={cart.count} onClick={() => ui.setCartOpen(true)}>
              <ShoppingBag className="size-5" />
            </IconButton>
          </div>
        </div>
      </header>
    </>
  )
}

export { shopCategories }
