import { ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { formatDate } from '@/lib/format'
import { staffService } from '@/services/admin'
import type { StaffMember } from '@/services/supabase/admin.service'
import type { StaffRole } from '@/types'
import { AdminPageHeader, DataTable, tdCls } from '@/components/admin/admin-ui'
import { Select } from '@/components/ui/forms'
import { PageLoader } from '@/components/ui/primitives'

const ROLE_LABELS: Record<StaffRole, string> = {
  customer: 'Customer',
  content_manager: 'Content manager',
  manager: 'Manager',
  admin: 'Admin',
  super_admin: 'Super admin',
}

const ROLE_HINTS: Record<StaffRole, string> = {
  customer: 'Storefront account — no admin access.',
  content_manager: 'Products, images and content. No orders, payments or staff.',
  manager: 'Products, inventory and orders. No payments config or staff.',
  admin: 'Full admin access except super_admin role management.',
  super_admin: 'Full access including staff roles and provider credentials.',
}

const ASSIGNABLE: StaffRole[] = ['customer', 'content_manager', 'manager', 'admin', 'super_admin']

/** Staff & roles — assigns roles via the manage-staff Edge Function + assign_staff_role RPC. */
export function AdminStaffPage() {
  usePageMeta({ title: 'Staff & roles', noIndex: true })
  const { toast } = useToast()
  const [members, setMembers] = useState<StaffMember[]>()
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState<string>()

  const reload = async () => {
    const res = await staffService.list()
    if (res.ok) setMembers(res.staff)
    else setError(res.reason ?? 'Could not load staff.')
  }
  useEffect(() => {
    void reload()
  }, [])

  const assign = async (member: StaffMember, role: StaffRole) => {
    setPending(member.id)
    const res = await staffService.assign(member.id, role)
    setPending(undefined)
    if (res.ok) {
      toast(`${member.full_name || member.email} is now ${ROLE_LABELS[role]}.`, 'success')
      await reload()
    } else {
      toast(res.reason ?? 'Could not update the role.', 'error')
    }
  }

  if (error) {
    return (
      <>
        <AdminPageHeader title="Staff & roles" subtitle="Role-based access" breadcrumbs={[{ label: 'Admin' }, { label: 'Staff' }]} />
        <div className="rounded-card-lg border border-line bg-paper p-8 text-sm text-muted">{error}</div>
      </>
    )
  }
  if (!members) return <PageLoader label="Loading staff" />

  return (
    <>
      <AdminPageHeader
        title="Staff & roles"
        subtitle={`${members.filter((m) => m.role !== 'customer').length} staff · ${members.length} profiles`}
        breadcrumbs={[{ label: 'Admin' }, { label: 'Staff' }]}
      />

      <div className="mb-5 grid gap-3 rounded-card-lg border border-line bg-paper p-5 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(ROLE_HINTS) as StaffRole[])
          .filter((r) => r !== 'customer')
          .map((r) => (
            <div key={r} className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" />
              <div>
                <p className="text-xs font-semibold">{ROLE_LABELS[r]}</p>
                <p className="mt-0.5 text-xs text-muted">{ROLE_HINTS[r]}</p>
              </div>
            </div>
          ))}
      </div>

      <DataTable head={['Member', 'Email', 'Joined', 'Status', 'Role']}>
        {members.map((m) => (
          <tr key={m.id}>
            <td className={tdCls}><span className="font-medium">{m.full_name || '—'}</span></td>
            <td className={tdCls}>{m.email || '—'}</td>
            <td className={tdCls}>{formatDate(m.created_at)}</td>
            <td className={tdCls}>
              <span className={m.status === 'active' ? 'text-success' : 'text-danger'}>{m.status}</span>
            </td>
            <td className={tdCls}>
              <Select
                value={m.role}
                disabled={pending === m.id}
                onChange={(e) => void assign(m, e.target.value as StaffRole)}
                className="h-9 w-44 text-xs"
                aria-label={`Role for ${m.full_name || m.email}`}
              >
                {ASSIGNABLE.map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </Select>
            </td>
          </tr>
        ))}
      </DataTable>
      <p className="mt-3 text-xs text-muted">
        Role changes are audited and enforced by the database — admins cannot grant or revoke super_admin.
      </p>
    </>
  )
}
