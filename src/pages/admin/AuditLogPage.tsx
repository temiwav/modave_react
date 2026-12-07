import { useMemo, useState } from 'react'
import { auditLogs } from '@/data/admin'
import { usePageMeta } from '@/hooks/usePageMeta'
import { formatDateTime } from '@/lib/format'
import { AdminPageHeader, DataTable, tdCls } from '@/components/admin/admin-ui'
import { SearchInput, Select } from '@/components/ui/forms'

export function AdminAuditLogPage() {
  usePageMeta({ title: 'Audit log', noIndex: true })
  const [query, setQuery] = useState('')
  const [actionFilter, setActionFilter] = useState('')

  const actions = useMemo(() => [...new Set(auditLogs.map((l) => l.action.split('.')[0]!))], [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return auditLogs.filter(
      (l) =>
        (!q || l.action.toLowerCase().includes(q) || l.actor.toLowerCase().includes(q) || (l.target ?? '').toLowerCase().includes(q)) &&
        (!actionFilter || l.action.startsWith(actionFilter)),
    )
  }, [query, actionFilter])

  return (
    <>
      <AdminPageHeader title="Audit log" subtitle="Every admin action, recorded" breadcrumbs={[{ label: 'Admin' }, { label: 'Audit log' }]} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search actor, action, target…" className="w-full sm:w-72" />
        <Select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="h-10 w-auto text-xs" aria-label="Filter by action type">
          <option value="">All actions</option>
          {actions.map((a) => (
            <option key={a} value={a} className="capitalize">{a}</option>
          ))}
        </Select>
        <span className="text-sm text-muted">{filtered.length} entries</span>
      </div>

      <DataTable head={['When', 'Actor', 'Action', 'Target', 'Detail']}>
        {filtered.map((l) => (
          <tr key={l.id}>
            <td className={tdCls + ' whitespace-nowrap text-muted'}>{formatDateTime(l.at)}</td>
            <td className={tdCls}>
              <p className="font-medium">{l.actor}</p>
              <p className="text-xs text-muted capitalize">{l.actorRole}</p>
            </td>
            <td className={tdCls}><code className="rounded-control bg-canvas px-2 py-0.5 text-xs">{l.action}</code></td>
            <td className={tdCls}>{l.target ?? '—'}</td>
            <td className={tdCls + ' max-w-64 text-muted'}>{l.detail ?? '—'}</td>
          </tr>
        ))}
      </DataTable>
    </>
  )
}
