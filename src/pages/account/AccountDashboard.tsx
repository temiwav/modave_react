import { ArrowRight, Heart, MapPin, Package, Pencil, User } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { useWishlist } from '@/context/WishlistProvider'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { orderService } from '@/services/orders'
import { formatDate, formatNaira } from '@/lib/format'
import { StatusBadge } from '@/components/ui/primitives'

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function AccountDashboard() {
  usePageMeta({ title: 'My account' })
  const { session } = useAuth()
  const wishlist = useWishlist()
  const customer = session?.customer
  const { data: orders } = useAsync(`account-orders:${customer?.id}`, () =>
    orderService.listUserOrders(customer?.id ?? ''),
  )
  const recent = orders?.slice(0, 3) ?? []

  const stats = [
    { label: 'Orders', value: orders?.length ?? 0, icon: Package },
    { label: 'Wishlist', value: wishlist.count, icon: Heart },
    { label: 'Total spent', value: formatNaira(orders?.reduce((s, o) => s + o.total, 0) ?? 0), icon: User },
  ]

  return (
    <div className="flex flex-col gap-6">
      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-card-lg border border-line bg-paper p-4 sm:p-5">
            <Icon className="size-4 text-accent" />
            <p className="mt-3 font-display text-xl font-semibold sm:text-2xl">{value}</p>
            <p className="mt-0.5 text-xs text-muted">{label}</p>
          </div>
        ))}
      </div>

      <Card
        title="Recent orders"
        action={
          <Link to="/account/orders" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
            View all <ArrowRight className="size-3.5" />
          </Link>
        }
      >
        {recent.length === 0 ? (
          <p className="text-sm text-muted">
            No orders yet.{' '}
            <Link to="/shop" className="font-medium text-accent underline-offset-2 hover:underline">Start shopping</Link>
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-medium">{o.orderNumber}</p>
                  <p className="text-xs text-muted">{formatDate(o.createdAt)} · {o.items.length} items</p>
                </div>
                <StatusBadge status={o.orderStatus} />
                <span className="text-sm font-semibold">{formatNaira(o.total)}</span>
                <Link to={`/account/orders/${o.orderNumber}`} className="text-sm font-medium text-accent hover:underline">
                  View
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        <Card
          title="Profile"
          action={<Link to="/account/profile" className="text-muted hover:text-ink"><Pencil className="size-4" /></Link>}
        >
          <div className="text-sm text-muted">
            <p className="font-medium text-ink">{customer?.name}</p>
            <p className="mt-1">{customer?.email}</p>
            {customer?.phone && <p className="mt-1">{customer.phone}</p>}
          </div>
        </Card>
        <Card
          title="Default address"
          action={<Link to="/account/addresses" className="text-muted hover:text-ink"><MapPin className="size-4" /></Link>}
        >
          {customer?.address ? (
            <address className="text-sm not-italic text-muted">
              <p className="font-medium text-ink">{customer.address.fullName}</p>
              <p>{customer.address.line1}, {customer.address.city}</p>
              <p>{customer.address.state}, {customer.address.country}</p>
            </address>
          ) : (
            <p className="text-sm text-muted">No saved address yet — it will be filled in at checkout.</p>
          )}
        </Card>
      </div>
    </div>
  )
}
