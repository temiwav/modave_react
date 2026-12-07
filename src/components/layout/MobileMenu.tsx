import { ChevronDown, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { footerNav, mainNav, shopCategories } from '@/config/navigation'
import { site } from '@/config/site'
import { useAuth } from '@/context/AuthProvider'
import { useShopUi } from '@/context/ShopUiProvider'
import { cx } from '@/lib/format'

function Accordion({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-line">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center justify-between py-3.5 text-sm font-medium text-ink"
        onClick={() => setOpen((v) => !v)}
      >
        {title}
        <ChevronDown className={cx('size-4 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="pb-3">{children}</div>}
    </div>
  )
}

/** Offcanvas mobile menu — mirrors mobile-menu(-login).php. */
export function MobileMenu() {
  const { menuOpen, setMenuOpen } = useShopUi()
  const { isSignedIn, session, signOut } = useAuth()
  const navigate = useNavigate()
  const close = () => setMenuOpen(false)

  if (!menuOpen) return null

  const linkCls = 'block py-2 text-sm text-muted hover:text-ink'

  return (
    <div className="fixed inset-0 z-[210] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" aria-label="Close menu" className="absolute inset-0 cursor-default bg-ink/50 animate-fade-in" onClick={close} />
      <div className="absolute top-0 left-0 flex h-full w-[min(88vw,360px)] flex-col bg-paper animate-slide-in">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <img src="/images/logo/logo.svg" alt="Modave" className="h-5 w-auto" />
          <button type="button" aria-label="Close menu" onClick={close} className="text-muted hover:text-ink">
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              const q = new FormData(e.currentTarget).get('q')
              close()
              navigate(`/shop?q=${encodeURIComponent(String(q ?? ''))}`)
            }}
          >
            <input type="search" name="q" placeholder="Search products…" className="field" aria-label="Search products" />
          </form>

          <nav className="mt-4" aria-label="Mobile">
            <Link to="/" className="block border-b border-line py-3.5 text-sm font-medium" onClick={close}>
              Home
            </Link>
            <Accordion title="Shop">
              {shopCategories.map((c) => (
                <Link key={c.href} to={c.href} className={linkCls} onClick={close}>
                  {c.label}
                </Link>
              ))}
            </Accordion>
            {mainNav
              .filter((i) => !i.children && i.href !== '/')
              .map((i) => (
                <Link key={i.label} to={i.href} className="block border-b border-line py-3.5 text-sm font-medium" onClick={close}>
                  {i.label}
                </Link>
              ))}
            <Accordion title="Account">
              {isSignedIn ? (
                <>
                  <Link to="/account" className={linkCls} onClick={close}>Dashboard</Link>
                  <Link to="/account/orders" className={linkCls} onClick={close}>Orders</Link>
                  <Link to="/account/addresses" className={linkCls} onClick={close}>Addresses</Link>
                  <Link to="/wishlist" className={linkCls} onClick={close}>Wishlist</Link>
                  <button
                    type="button"
                    className={cx(linkCls, 'w-full text-left')}
                    onClick={() => {
                      close()
                      void signOut().then(() => navigate('/'))
                    }}
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className={linkCls} onClick={close}>Sign in</Link>
                  <Link to="/register" className={linkCls} onClick={close}>Create account</Link>
                  <Link to="/track-order" className={linkCls} onClick={close}>Track order</Link>
                </>
              )}
            </Accordion>
            <Accordion title="Help">
              {footerNav.support.map((l) => (
                <Link key={l.href} to={l.href} className={linkCls} onClick={close}>
                  {l.label}
                </Link>
              ))}
            </Accordion>
          </nav>
        </div>

        <div className="border-t border-line px-5 py-4 text-xs text-muted">
          <p>{site.email}</p>
          <p className="mt-1">{site.phone}</p>
          {isSignedIn && <p className="mt-2 font-medium text-ink">Hi, {session?.customer.name.split(' ')[0]}</p>}
        </div>
      </div>
    </div>
  )
}
