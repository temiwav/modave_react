import { useMemo, useState } from 'react'
import { adminCustomers, adminOrders } from '@/services/admin'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { formatNaira } from '@/lib/format'
import type { OrderStatus, PaymentStatus } from '@/types'
import { AdminCard, AdminEmpty, AdminError, AdminLoading, AdminPageHeader, BarChart, LineChart, StatCard } from '@/components/admin/admin-ui'
import { Select } from '@/components/ui/forms'

const RANGES = ['7d', '30d', '90d'] as const
const RANGE_DAYS: Record<(typeof RANGES)[number], number> = { '7d': 7, '30d': 30, '90d': 90 }
const PAID = new Set<PaymentStatus>(['paid', 'part-paid'])

export function AdminAnalyticsPage() {
  usePageMeta({ title: 'Analytics', noIndex: true })
  const [range, setRange] = useState<(typeof RANGES)[number]>('30d')
  const ordersQ = useAsync('admin-analytics-orders', () => adminOrders.list())
  const customersQ = useAsync('admin-analytics-customers', () => adminCustomers.list())

  const loading = ordersQ.loading || customersQ.loading
  const error = ordersQ.error ?? customersQ.error
  const orders = ordersQ.data ?? []
  const customers = customersQ.data ?? []

  const days = RANGE_DAYS[range]
  const since = useMemo(() => Date.now() - days * 24 * 60 * 60 * 1000, [days])
  const inRange = useMemo(
    () => orders.filter((o) => new Date(o.createdAt).getTime() >= since),
    [orders, since],
  )

  const revenue = inRange.filter((o) => PAID.has(o.paymentStatus)).reduce((s, o) => s + o.total, 0)
  const avgOrder = inRange.length ? Math.round(revenue / Math.max(1, inRange.length)) : 0
  const newCustomers = customers.filter((c) => c.createdAt && new Date(c.createdAt).getTime() >= since).length

  // Real series: daily for 7d, weekly for 30d, monthly-ish for 90d.
  const salesSeries = useMemo(() => {
    if (range === '7d') {
      return Array.from({ length: 7 }, (_, i) => {
        const day = new Date(Date.now() - (6 - i) * 86400000)
        const key = day.toISOString().slice(0, 10)
        return {
          label: day.toLocaleDateString('en-NG', { weekday: 'short' }),
          value: inRange.filter((o) => o.createdAt.slice(0, 10) === key && PAID.has(o.paymentStatus)).reduce((s, o) => s + o.total, 0),
        }
      })
    }
    const buckets = range === '30d' ? 5 : 9
    const span = days * 86400000
    return Array.from({ length: buckets }, (_, i) => {
      const start = since + (i * span) / buckets
      const end = since + ((i + 1) * span) / buckets
      return {
        label: new Date(start).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }),
        value: inRange
          .filter((o) => {
            const t = new Date(o.createdAt).getTime()
            return t >= start && t < end && PAID.has(o.paymentStatus)
          })
          .reduce((s, o) => s + o.total, 0),
      }
    })
  }, [inRange, range, since, days])

  const payBreakdown = useMemo(() => {
    const order: PaymentStatus[] = ['paid', 'part-paid', 'pending', 'processing', 'failed', 'cancelled', 'refunded', 'expired']
    return order
      .map((status) => ({ status, count: inRange.filter((o) => o.paymentStatus === status).length }))
      .filter((s) => s.count > 0)
  }, [inRange])
  const maxPay = Math.max(...payBreakdown.map((s) => s.count), 1)

  const topStates = useMemo(
    () =>
      Object.entries(
        inRange.reduce<Record<string, number>>((acc, o) => {
          const state = o.shippingAddress?.state ?? 'Pickup'
          acc[state] = (acc[state] ?? 0) + 1
          return acc
        }, {}),
      )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [inRange],
  )
  const maxState = topStates[0]?.[1] ?? 1

  const signups = useMemo(() => {
    const months = new Map<string, number>()
    for (const c of customers) {
      if (!c.createdAt) continue
      const key = c.createdAt.slice(0, 7)
      months.set(key, (months.get(key) ?? 0) + 1)
    }
    return [...months.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([k, v]) => ({
        label: new Date(`${k}-02`).toLocaleDateString('en-NG', { month: 'short' }),
        value: v,
      }))
  }, [customers])

  const orderStatusList = useMemo(() => {
    const order: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']
    return order
      .map((status) => ({ status, count: inRange.filter((o) => o.orderStatus === status).length }))
      .filter((s) => s.count > 0)
  }, [inRange])

  return (
    <>
      <AdminPageHeader
        title="Analytics"
        subtitle="Sales, orders and customer trends"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Analytics' }]}
        actions={
          <Select value={range} onChange={(e) => setRange(e.target.value as (typeof RANGES)[number])} className="h-10 w-auto text-xs" aria-label="Date range">
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </Select>
        }
      />

      {loading && <AdminLoading label="Loading analytics" />}
      {error && <AdminError message={error} />}

      {!loading && !error && (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Revenue" value={formatNaira(revenue)} />
            <StatCard label="Orders" value={inRange.length} />
            <StatCard label="Avg. order value" value={formatNaira(avgOrder)} />
            <StatCard label="New customers" value={newCustomers} />
          </div>

          <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
            <AdminCard title={`Revenue — last ${range}`}>
              {salesSeries.some((d) => d.value > 0) ? (
                <LineChart data={salesSeries} />
              ) : (
                <p className="py-8 text-center text-sm text-muted">No paid revenue in this range.</p>
              )}
            </AdminCard>
            <AdminCard title="Payment status breakdown">
              {payBreakdown.length ? (
                <ul className="flex flex-col gap-3">
                  {payBreakdown.map((f, i) => {
                    const pct = Math.max(6, (f.count / maxPay) * 100)
                    return (
                      <li key={f.status} className="text-sm">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium capitalize">{f.status}</span>
                          <span className="text-muted">{f.count.toLocaleString()}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas-deep">
                          <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%`, opacity: 1 - i * 0.1 }} />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="py-8 text-center text-sm text-muted">No orders in this range.</p>
              )}
            </AdminCard>
          </div>

          <div className="mt-6 grid items-start gap-6 xl:grid-cols-3">
            <AdminCard title="Orders by state">
              {topStates.length ? (
                <ul className="flex flex-col gap-3">
                  {topStates.map(([state, count]) => (
                    <li key={state} className="flex items-center gap-3 text-sm">
                      <span className="w-28 truncate text-muted">{state}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-canvas-deep">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${(count / maxState) * 100}%` }} />
                      </div>
                      <span className="w-6 text-right font-semibold">{count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-8 text-center text-sm text-muted">No delivery data in this range.</p>
              )}
            </AdminCard>
            <AdminCard title="Order status">
              {orderStatusList.length ? (
                <BarChart data={orderStatusList.map((s) => ({ label: s.status, value: s.count }))} format={(v) => `${v}`} height={140} />
              ) : (
                <p className="py-8 text-center text-sm text-muted">No orders in this range.</p>
              )}
            </AdminCard>
            <AdminCard title="Customer sign-ups">
              {signups.length ? (
                <BarChart data={signups} format={(v) => `${v}`} height={140} />
              ) : (
                <AdminEmpty title="No customers registered yet" />
              )}
            </AdminCard>
          </div>
        </>
      )}
    </>
  )
}
