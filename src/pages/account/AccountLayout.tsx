import { Heart, LogOut, MapPin, Package, User } from 'lucide-react'
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { cx } from '@/lib/format'

const NAV = [
  { href: '/account', label: 'Dashboard', icon: User, end: true },
  { href: '/account/orders', label: 'Orders', icon: Package },
  { href: '/account/addresses', label: 'Addresses', icon: MapPin },
  { href: '/wishlist', label: 'Wishlist', icon: Heart },
]

export function AccountLayout() {
  const { session, isSignedIn, signOut } = useAuth()
  const navigate = useNavigate()

  if (!isSignedIn) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-md rounded-card-lg border border-line bg-paper p-8 text-center">
          <h1 className="text-xl font-semibold">Sign in to view your account</h1>
          <p className="mt-2 text-sm text-muted">Your orders, addresses and wishlist live here.</p>
          <Link to="/login" state={{ from: '/account' }} className="btn btn-primary mt-5">
            Sign in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page py-8 sm:py-10">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">My account</h1>
      <p className="mt-2 text-sm text-muted">Welcome back, {session?.customer.name.split(' ')[0]}.</p>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[240px_1fr]">
        {/* Side nav — horizontal scroll on mobile */}
        <nav aria-label="Account" className="max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4">
          <ul className="flex gap-1 lg:flex-col">
            {NAV.map(({ href, label, icon: Icon, ...rest }) => (
              <li key={href} className="shrink-0">
                <NavLink
                  to={href}
                  end={'end' in rest}
                  className={({ isActive }) =>
                    cx(
                      'flex items-center gap-2.5 rounded-control px-4 py-2.5 text-sm font-medium transition-colors',
                      isActive ? 'bg-ink text-white' : 'text-muted hover:bg-canvas hover:text-ink',
                    )
                  }
                >
                  <Icon className="size-4" />
                  {label}
                </NavLink>
              </li>
            ))}
            <li className="shrink-0">
              <button
                type="button"
                className="flex w-full items-center gap-2.5 rounded-control px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-canvas hover:text-danger"
                onClick={() => void signOut().then(() => navigate('/'))}
              >
                <LogOut className="size-4" />
                Sign out
              </button>
            </li>
          </ul>
        </nav>

        <Outlet />
      </div>
    </div>
  )
}
