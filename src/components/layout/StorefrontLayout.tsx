import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from './Footer'
import { Header } from './Header'
import { MobileMenu } from './MobileMenu'
import { MobileToolbar } from './MobileToolbar'
import { SearchOverlay } from './SearchOverlay'
import { CartDrawer } from '@/components/cart/CartDrawer'
import { QuickViewModal } from '@/components/product/QuickViewModal'

export function StorefrontLayout() {
  const { pathname } = useLocation()

  // Close overlays + scroll to top on navigation
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main" className="flex-1 pb-20 lg:pb-0">
        <Outlet />
      </main>
      <Footer />
      <MobileToolbar />
      <MobileMenu />
      <SearchOverlay />
      <CartDrawer />
      <QuickViewModal />
    </div>
  )
}
