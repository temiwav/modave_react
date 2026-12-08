import {
  Bell,
  ChartLine,
  CreditCard,
  FolderTree,
  Image,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tags,
  TicketPercent,
  Users,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { adminNav, isStaffRole } from '@/config/navigation'
import { useAuth } from '@/context/AuthProvider'
import { isSupabaseConfigured } from '@/lib/supabase'
import { cx } from '@/lib/format'
import type { StaffRole } from '@/types'
import { Spinner } from '@/components/ui/primitives'

const ICONS: Record<string, typeof Package> = {
  LayoutDashboard, Package, FolderTree, Tags, ShoppingBag, Users, TicketPercent,
  Image, Megaphone, Bell, ChartLine, CreditCard, Settings, ScrollText, ShieldCheck,
}

const ROLE_LABELS: Record<string, string> = {
  customer: 'Customer',
  manager: 'Manager',
  content_manager: 'Content manager',
  admin: 'Admin',
  super_admin: 'Super admin',
}

function NavItems({ onNavigate, role }: { onNavigate?: () => void; role?: StaffRole | string }) {
  const visible = adminNav.filter(
    (item) => !item.roles || (role != null && (item.roles as readonly string[]).includes(role)),
  )
  return (
    <ul className="flex flex-col gap-0.5">
      {visible.map((item) => {
        const Icon = ICONS[item.icon] ?? Package
        return (
          <li key={item.href}>
            <NavLink
              to={item.href}
              end={item.href === '/admin'}
              onClick={onNavigate}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white',
                )
              }
            >
              <Icon className="size-4.5 shrink-0" />
              {item.label}
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}

function SidebarContent({ onNavigate, role }: { onNavigate?: () => void; role?: StaffRole | string }) {
  const navigate = useNavigate()
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
        <img src="/images/logo/logo-white.svg" alt="Modave" className="h-5 w-auto" />
        <span className="badge bg-white/10 text-white/80">Admin</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Admin">
        <NavItems onNavigate={onNavigate} role={role} />
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-medium text-white/60 hover:bg-white/5 hover:text-white"
        >
          <Store className="size-4.5" /> View storefront
        </Link>
        <button
          type="button"
          onClick={() => navigate('/admin/login')}
          className="flex w-full items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-medium text-white/60 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="size-4.5" /> Sign out
        </button>
      </div>
    </div>
  )
}

export function AdminShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const name = session?.customer.name ?? 'Staff'
  const role = session?.customer.role
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'S'

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 bg-ink lg:block">
        <SidebarContent role={role} />
      </aside>

      {/* Mobile sidebar drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-[210] lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 cursor-default bg-ink/50 animate-fade-in" onClick={() => setMenuOpen(false)} />
          <div className="absolute top-0 left-0 h-full w-72 bg-ink animate-slide-in">
            <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="absolute top-4 right-4 z-10 text-white/60 hover:text-white">
              <X className="size-5" />
            </button>
            <SidebarContent onNavigate={() => setMenuOpen(false)} role={role} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-[80] flex h-16 items-center gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            aria-label="Open admin menu"
            className="flex size-10 items-center justify-center rounded-control text-ink hover:bg-canvas-deep lg:hidden"
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="size-5" />
          </button>

          <div className="relative hidden w-full max-w-sm sm:block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
            <input type="search" placeholder="Search…" aria-label="Search admin" className="field h-10 pl-10 text-xs" />
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" aria-label="Notifications" className="relative flex size-10 items-center justify-center rounded-control text-ink hover:bg-canvas-deep">
              <Bell className="size-5" />
              <span className="absolute top-2 right-2 size-2 rounded-full bg-accent" />
            </button>
            <div className="ml-1 flex items-center gap-2.5 rounded-control border border-line py-1.5 pr-3.5 pl-1.5">
              <span className="flex size-8 items-center justify-center rounded-full bg-ink font-display text-xs font-bold text-white">{initials}</span>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold leading-tight">{name}</p>
                <p className="text-[10px] text-muted">{role ? (ROLE_LABELS[role] ?? role) : 'Staff'}</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Sign out"
              className="flex size-10 items-center justify-center rounded-control text-ink hover:bg-canvas-deep"
              onClick={() => void signOut().then(() => navigate('/admin/login'))}
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/**
 * Route gate for /admin/* — UX only; the database enforces authorization via
 * RLS + is_staff()/is_admin(), and staff Edge Functions verify the role
 * server-side. With Supabase configured this requires a signed-in session
 * whose profile carries a staff/admin role; without it, the Phase-1 demo
 * admin stays open.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { session, isReady } = useAuth()
  if (!isSupabaseConfigured()) return <>{children}</>
  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <Spinner className="size-6 border-line border-t-accent" />
      </div>
    )
  }
  const role = session?.customer.role
  if (!session || !isStaffRole(role)) {
    return <Navigate to="/admin/login" replace />
  }
  return <>{children}</>
}
