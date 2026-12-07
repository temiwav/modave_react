import { useState } from 'react'
import { customers } from '@/data/customers'
import { orders } from '@/data/orders'
import { usePageMeta } from '@/hooks/usePageMeta'
import { formatNaira } from '@/lib/format'
import { AdminCard, AdminPageHeader, BarChart, LineChart, StatCard } from '@/components/admin/admin-ui'
import { Select } from '@/components/ui/forms'

const RANGES = ['7d', '30d', '90d'] as const

export function AdminAnalyticsPage() {
  usePageMeta({ title: 'Analytics', noIndex: true })
  const [range, setRange] = useState<(typeof RANGES)[number]>('30d')

  const revenue = orders.filter((o) => ['paid', 'part-paid'].includes(o.paymentStatus)).reduce((s, o) => s + o.total, 0)
  const avgOrder = orders.length ? Math.round(revenue / orders.length) : 0
  const topStates = Object.entries(
    orders.reduce<Record<string, number>>((acc, o) => {
      const state = o.shippingAddress?.state ?? 'Pickup'
      acc[state] = (acc[state] ?? 0) + 1
      return acc
    }, {}),
  ).sort((a, b) => b[1] - a[1]).slice(0, 5)

  const salesSeries =
    range === '7d'
      ? [
          { label: 'Mon', value: 148000 }, { label: 'Tue', value: 172500 }, { label: 'Wed', value: 96000 },
          { label: 'Thu', value: 201500 }, { label: 'Fri', value: 235000 }, { label: 'Sat', value: 312400 },
          { label: 'Sun', value: 186000 },
        ]
      : range === '30d'
        ? [
            { label: 'W1', value: 820000 }, { label: 'W2', value: 1050000 },
            { label: 'W3', value: 964000 }, { label: 'W4', value: 1210400 },
          ]
        : [
            { label: 'Oct', value: 2880000 }, { label: 'Nov', value: 3420000 }, { label: 'Dec', value: 4045400 },
          ]

  const funnel = [
    { label: 'Visits', value: 12400 },
    { label: 'Product views', value: 8200 },
    { label: 'Add to cart', value: 1340 },
    { label: 'Checkout', value: 640 },
    { label: 'Orders', value: orders.length * 40 },
  ]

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

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatNaira(revenue)} delta={18.4} />
        <StatCard label="Orders" value={orders.length} delta={12.1} />
        <StatCard label="Avg. order value" value={formatNaira(avgOrder)} delta={4.2} />
        <StatCard label="Customers" value={customers.length} delta={6.3} />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <AdminCard title={`Revenue — last ${range}`}>
          <LineChart data={salesSeries} />
        </AdminCard>
        <AdminCard title="Conversion funnel">
          <ul className="flex flex-col gap-3">
            {funnel.map((f, i) => {
              const pct = Math.max(6, (f.value / funnel[0]!.value) * 100)
              return (
                <li key={f.label} className="text-sm">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">{f.label}</span>
                    <span className="text-muted">{f.value.toLocaleString()}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas-deep">
                    <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%`, opacity: 1 - i * 0.12 }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </AdminCard>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <AdminCard title="Orders by state">
          <ul className="flex flex-col gap-3">
            {topStates.map(([state, count]) => (
              <li key={state} className="flex items-center gap-3 text-sm">
                <span className="w-28 text-muted">{state}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-canvas-deep">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(count / topStates[0]![1]) * 100}%` }} />
                </div>
                <span className="w-6 text-right font-semibold">{count}</span>
              </li>
            ))}
          </ul>
        </AdminCard>
        <AdminCard title="Customer acquisition">
          <BarChart
            data={[
              { label: 'Oct', value: 3 }, { label: 'Nov', value: 4 }, { label: 'Dec', value: 5 },
            ]}
            format={(v) => `${v}`}
            height={140}
          />
          <p className="mt-3 text-xs text-muted">New sign-ups per month (mock).</p>
        </AdminCard>
      </div>
    </>
  )
}
