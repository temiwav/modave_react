import { useMemo, useState } from 'react'
import { adminCustomers, type AdminCustomer } from '@/services/admin'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { formatDate, formatDateTime, formatNaira } from '@/lib/format'
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
  AdminPageHeader,
  DataTable,
  tdCls,
} from '@/components/admin/admin-ui'
import { Drawer } from '@/components/ui/overlay'
import { SearchInput, Toggle } from '@/components/ui/forms'
import { StatusBadge } from '@/components/ui/primitives'

export function AdminCustomersPage() {
  usePageMeta({ title: 'Customers', noIndex: true })
  const { toast } = useToast()
  const { data: rows, loading, error, reload } = useAsync('admin-customers', () =>
    adminCustomers.list(),
  )
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<AdminCustomer | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (rows ?? []).filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q),
    )
  }, [rows, query])

  const toggleStatus = async (c: AdminCustomer, active: boolean) => {
    const next = active ? 'active' : 'suspended'
    const res = await adminCustomers.setStatus(c.id, next)
    if (res.ok) {
      toast(`${c.name} ${active ? 'reactivated' : 'suspended'}.`, 'success')
      setSelected((s) => (s?.id === c.id ? { ...s, status: next } : s))
      reload()
    } else {
      toast(res.reason ?? 'Could not update the account.', 'error')
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Customers"
        subtitle={`${rows?.length ?? 0} customers`}
        breadcrumbs={[{ label: 'Admin' }, { label: 'Customers' }]}
      />

      {loading && <AdminLoading label="Loading customers" />}
      {error && <AdminError message={error} onRetry={reload} />}

      {rows && (
        <>
          <div className="mb-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Search name or email…" className="w-full sm:w-72" />
          </div>
          {filtered.length ? (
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
                    <p className="text-xs text-muted">{c.phone ?? '—'}</p>
                  </td>
                  <td className={tdCls}>{c.orderCount}</td>
                  <td className={tdCls + ' font-semibold'}>{formatNaira(c.totalSpent)}</td>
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
          ) : (
            <AdminEmpty
              title={rows.length ? 'No customers match the search' : 'No customers registered yet'}
              message={rows.length ? 'Try a different name or email.' : 'Registered accounts will appear here.'}
            />
          )}
        </>
      )}

      {/* Customer detail drawer */}
      <Drawer open={selected != null} onClose={() => setSelected(null)} title={selected?.name ?? ''}>
        {selected && <CustomerDetail customer={selected} onStatus={(v) => void toggleStatus(selected, v)} />}
      </Drawer>
    </>
  )
}

function CustomerDetail({ customer: selected, onStatus }: { customer: AdminCustomer; onStatus: (active: boolean) => void }) {
  const { data: history, loading } = useAsync(`customer-orders-${selected.id}`, () =>
    adminCustomers.listOrders(selected.id),
  )

  return (
    <div className="p-5">
      <div className="text-sm text-muted">
        <p>{selected.email}</p>
        <p className="mt-1">{selected.phone ?? '—'}</p>
        <p className="mt-3 text-xs">Customer since {selected.createdAt ? formatDate(selected.createdAt) : '—'}</p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-card border border-line bg-canvas p-4">
          <p className="text-xs text-muted">Orders</p>
          <p className="mt-1 font-display text-xl font-semibold">{selected.orderCount}</p>
        </div>
        <div className="rounded-card border border-line bg-canvas p-4">
          <p className="text-xs text-muted">Total spent</p>
          <p className="mt-1 font-display text-xl font-semibold">{formatNaira(selected.totalSpent)}</p>
        </div>
      </div>

      <div className="mt-5">
        <Toggle
          checked={selected.status === 'active'}
          onChange={onStatus}
          label="Account active"
          description="Suspended customers cannot sign in or order."
        />
      </div>

      <h3 className="mt-6 text-sm font-semibold">Order history</h3>
      {loading || !history ? (
        <p className="mt-3 text-sm text-muted">Loading…</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {history.map((o) => (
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
          {history.length === 0 && (
            <li className="py-3 text-sm text-muted">No orders found.</li>
          )}
        </ul>
      )}
    </div>
  )
}
