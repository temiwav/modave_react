import { useMemo, useState } from 'react'
import { customers as seedCustomers } from '@/data/customers'
import { ordersByCustomer } from '@/data/orders'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { formatDate, formatDateTime, formatNaira } from '@/lib/format'
import type { Customer } from '@/types'
import { AdminPageHeader, DataTable, tdCls } from '@/components/admin/admin-ui'
import { Drawer } from '@/components/ui/overlay'
import { SearchInput, Toggle } from '@/components/ui/forms'
import { StatusBadge } from '@/components/ui/primitives'

export function AdminCustomersPage() {
  usePageMeta({ title: 'Customers', noIndex: true })
  const { toast } = useToast()
  const [rows, setRows] = useState<Customer[]>(seedCustomers)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Customer | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q))
  }, [rows, query])

  const toggleStatus = (c: Customer, active: boolean) => {
    const next = active ? 'active' : 'suspended'
    setRows((r) => r.map((x) => (x.id === c.id ? { ...x, status: next } : x)))
    setSelected((s) => (s?.id === c.id ? { ...s, status: next } : s))
    toast(`${c.name} ${active ? 'reactivated' : 'suspended'}.`, 'success')
  }

  return (
    <>
      <AdminPageHeader title="Customers" subtitle={`${rows.length} customers`} breadcrumbs={[{ label: 'Admin' }, { label: 'Customers' }]} />
      <div className="mb-4">
        <SearchInput value={query} onChange={setQuery} placeholder="Search name or email…" className="w-full sm:w-72" />
      </div>
      <DataTable head={['Customer', 'Contact', 'Orders', 'Total spent', 'Joined', 'Status', '']}>
        {filtered.map((c) => (
          <tr key={c.id}>
            <td className={tdCls}>
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                  {c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                </span>
                <span className="font-medium">{c.name}</span>
              </div>
            </td>
            <td className={tdCls}>
              <p>{c.email}</p>
              <p className="text-xs text-muted">{c.phone}</p>
            </td>
            <td className={tdCls}>{c.orderCount ?? ordersByCustomer(c.id).length}</td>
            <td className={tdCls + ' font-semibold'}>{formatNaira(c.totalSpent ?? 0)}</td>
            <td className={tdCls + ' text-muted'}>{c.createdAt ? formatDate(c.createdAt) : '—'}</td>
            <td className={tdCls}><StatusBadge status={c.status} /></td>
            <td className={tdCls}>
              <button type="button" className="text-xs font-medium text-accent hover:underline" onClick={() => setSelected(c)}>
                View
              </button>
            </td>
          </tr>
        ))}
      </DataTable>

      {/* Customer detail drawer */}
      <Drawer open={selected != null} onClose={() => setSelected(null)} title={selected?.name ?? ''}>
        {selected && (
          <div className="p-5">
            <div className="text-sm text-muted">
              <p>{selected.email}</p>
              <p className="mt-1">{selected.phone}</p>
              <p className="mt-3 text-xs">Customer since {selected.createdAt ? formatDate(selected.createdAt) : '—'}</p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-card border border-line bg-canvas p-4">
                <p className="text-xs text-muted">Orders</p>
                <p className="mt-1 font-display text-xl font-semibold">{selected.orderCount ?? 0}</p>
              </div>
              <div className="rounded-card border border-line bg-canvas p-4">
                <p className="text-xs text-muted">Total spent</p>
                <p className="mt-1 font-display text-xl font-semibold">{formatNaira(selected.totalSpent ?? 0)}</p>
              </div>
            </div>

            <div className="mt-5">
              <Toggle checked={selected.status === 'active'} onChange={(v) => toggleStatus(selected, v)} label="Account active" description="Suspended customers cannot sign in or order." />
            </div>

            <h3 className="mt-6 text-sm font-semibold">Order history</h3>
            <ul className="mt-3 divide-y divide-line">
              {ordersByCustomer(selected.id).map((o) => (
                <li key={o.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-mono text-xs font-semibold">{o.orderNumber}</p>
                    <p className="text-xs text-muted">{formatDateTime(o.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={o.orderStatus} />
                    <span className="font-semibold">{formatNaira(o.total)}</span>
                  </div>
                </li>
              ))}
              {ordersByCustomer(selected.id).length === 0 && (
                <li className="py-3 text-sm text-muted">No orders found.</li>
              )}
            </ul>
          </div>
        )}
      </Drawer>
    </>
  )
}
