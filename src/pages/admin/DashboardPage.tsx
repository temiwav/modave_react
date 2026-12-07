import { Package, ShoppingBag, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getDashboardStats } from '@/data/admin'
import { usePageMeta } from '@/hooks/usePageMeta'
import { formatDateTime, formatNaira } from '@/lib/format'
import { AdminCard, AdminPageHeader, BarChart, DataTable, StatCard, tdCls } from '@/components/admin/admin-ui'
import { StatusBadge } from '@/components/ui/primitives'

export function AdminDashboardPage() {
  usePageMeta({ title: 'Dashboard', noIndex: true })
  const stats = getDashboardStats()
  const maxCount = Math.max(...stats.ordersByStatus.map((s) => s.count), 1)

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        subtitle="Store performance at a glance"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Dashboard' }]}
      />

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatNaira(stats.revenue)} delta={stats.revenueDelta} icon={<Wallet className="size-4 text-accent" />} />
        <StatCard label="Orders" value={stats.orders} delta={stats.ordersDelta} icon={<ShoppingBag className="size-4 text-accent" />} />
        <StatCard label="Customers" value={stats.customers} delta={stats.customersDelta} icon={<Users className="size-4 text-accent" />} />
        <StatCard label="Products" value={stats.products} delta={stats.productsDelta} icon={<Package className="size-4 text-accent" />} />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        <AdminCard title="Revenue — last 7 days">
          <BarChart data={stats.salesSeries} />
        </AdminCard>
        <AdminCard title="Orders by status">
          <ul className="flex flex-col gap-3">
            {stats.ordersByStatus.map((s) => (
              <li key={s.status} className="flex items-center gap-3 text-sm">
                <span className="w-24 capitalize text-muted">{s.status}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-canvas-deep">
                  <div className="h-full rounded-full bg-ink" style={{ width: `${(s.count / maxCount) * 100}%` }} />
                </div>
                <span className="w-6 text-right font-semibold">{s.count}</span>
              </li>
            ))}
          </ul>
        </AdminCard>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        {/* Recent orders */}
        <DataTable head={['Order', 'Customer', 'Status', 'Payment', 'Total', '']}>
          {stats.recentOrders.map((o) => (
            <tr key={o.id}>
              <td className={tdCls}>
                <Link to={`/admin/orders`} className="font-mono text-xs font-semibold text-accent hover:underline">
                  {o.orderNumber}
                </Link>
                <p className="text-xs text-muted">{formatDateTime(o.createdAt)}</p>
              </td>
              <td className={tdCls}>{o.customer.name}</td>
              <td className={tdCls}><StatusBadge status={o.orderStatus} /></td>
              <td className={tdCls}><StatusBadge status={o.paymentStatus} /></td>
              <td className={tdCls + ' font-semibold'}>{formatNaira(o.total)}</td>
              <td className={tdCls}>
                <Link to={`/admin/orders/${o.id}`} className="text-xs font-medium text-accent hover:underline">View</Link>
              </td>
            </tr>
          ))}
        </DataTable>

        {/* Top products + activity */}
        <div className="flex flex-col gap-6">
          <AdminCard title="Top products">
            <ul className="flex flex-col gap-3">
              {stats.topProducts.map((p) => (
                <li key={p.product} className="flex items-center justify-between gap-3 text-sm">
                  <span className="line-clamp-1 flex-1">{p.product}</span>
                  <span className="shrink-0 text-xs text-muted">{p.sold} sold</span>
                  <span className="shrink-0 font-semibold">{formatNaira(p.revenue)}</span>
                </li>
              ))}
            </ul>
          </AdminCard>
          <AdminCard title="Recent activity">
            <ul className="flex flex-col gap-3">
              {stats.recentActivity.map((a) => (
                <li key={a.id} className="text-sm">
                  <p className="font-medium">{a.action}</p>
                  <p className="text-xs text-muted">
                    {a.actor} · {formatDateTime(a.at)}
                  </p>
                </li>
              ))}
            </ul>
          </AdminCard>
        </div>
      </div>
    </>
  )
}
