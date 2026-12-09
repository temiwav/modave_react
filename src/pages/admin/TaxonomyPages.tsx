import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { adminCatalog, adminTaxonomy } from '@/services/admin'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import type { Brand, Category } from '@/types'
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
  AdminPageHeader,
  DataTable,
  tdCls,
} from '@/components/admin/admin-ui'
import { ConfirmDialog, Drawer } from '@/components/ui/overlay'
import { Field, TextArea, TextInput, Toggle } from '@/components/ui/forms'
import { StatusBadge } from '@/components/ui/primitives'

type CatRow = Category & { uuid: string }
type BrandRow = Brand & { uuid: string }

function useTaxonomy() {
  const { data, loading, error, reload } = useAsync('admin-taxonomy', () =>
    adminCatalog.listTaxonomy(),
  )
  return { data, loading, error, reload }
}

/* ---------- Categories ---------- */

export function AdminCategoriesPage() {
  usePageMeta({ title: 'Categories', noIndex: true })
  const { toast } = useToast()
  const { data, loading, error, reload } = useTaxonomy()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<CatRow | null>(null)
  const [deleting, setDeleting] = useState<CatRow | null>(null)
  const [form, setForm] = useState({ name: '', description: '', featured: false, active: true })
  const [busy, setBusy] = useState(false)

  const openEdit = (c: CatRow) => {
    setEditing(c)
    setForm({ name: c.name, description: c.description ?? '', featured: !!c.featured, active: c.active !== false })
    setDrawerOpen(true)
  }
  const openCreate = () => {
    setEditing(null)
    setForm({ name: '', description: '', featured: false, active: true })
    setDrawerOpen(true)
  }

  const save = async () => {
    if (!form.name.trim()) {
      toast('Category name is required.', 'error')
      return
    }
    setBusy(true)
    const res = await adminTaxonomy.upsertCategory(
      {
        name: form.name.trim(),
        slug: editing?.slug,
        description: form.description.trim() || undefined,
        featured: form.featured,
        active: form.active,
      },
      editing?.uuid,
    )
    setBusy(false)
    if (res.ok) {
      toast(editing ? 'Category updated.' : 'Category created.', 'success')
      setDrawerOpen(false)
      reload()
    } else {
      toast(res.reason ?? 'Could not save the category.', 'error')
    }
  }

  const remove = async () => {
    if (!deleting) return
    setBusy(true)
    const res = await adminTaxonomy.removeCategory(deleting.uuid)
    setBusy(false)
    if (res.ok) {
      toast('Category deleted.', 'success')
      setDeleting(null)
      reload()
    } else {
      toast(res.reason ?? 'Could not delete the category.', 'error')
    }
  }

  const rows = data?.categories ?? []
  const productCount = data?.productCounts

  return (
    <>
      <AdminPageHeader
        title="Categories"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Categories' }]}
        actions={<button type="button" className="btn btn-primary btn-sm" onClick={openCreate}><Plus className="size-4" /> Add category</button>}
      />

      {loading && <AdminLoading label="Loading categories" />}
      {error && <AdminError message={error} onRetry={reload} />}

      {data && (rows.length ? (
        <DataTable head={['Category', 'Slug', 'Products', 'Featured', 'Status', '']}>
          {rows.map((c) => (
            <tr key={c.uuid}>
              <td className={tdCls}>
                <div className="flex items-center gap-3">
                  {c.image && <img src={c.image} alt="" className="size-10 rounded-control object-cover" />}
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="line-clamp-1 text-xs text-muted">{c.description}</p>
                  </div>
                </div>
              </td>
              <td className={tdCls}><code className="text-xs">{c.slug}</code></td>
              <td className={tdCls}>{productCount?.[c.slug] ?? '—'}</td>
              <td className={tdCls}>{c.featured ? 'Yes' : '—'}</td>
              <td className={tdCls}><StatusBadge status={c.active !== false ? 'active' : 'suspended'} /></td>
              <td className={tdCls}>
                <div className="flex justify-end gap-1">
                  <button type="button" aria-label="Edit" className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-ink" onClick={() => openEdit(c)}>
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" aria-label="Delete" className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-danger" onClick={() => setDeleting(c)}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <AdminEmpty title="No categories yet" message="Categories organise the catalogue." action={<button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>Add category</button>} />
      ))}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit category' : 'Add category'}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : editing ? 'Save' : 'Create'}</button>
          </div>
        }
      >
        <div className="grid gap-4 p-5">
          <Field label="Name" required>
            <TextInput value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field label="Description">
            <TextArea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </Field>
          <Toggle checked={form.featured} onChange={(v) => setForm((f) => ({ ...f, featured: v }))} label="Featured" description="Featured categories appear on the homepage." />
          <Toggle checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} label="Active" />
        </div>
      </Drawer>

      <ConfirmDialog
        open={deleting != null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        title="Delete category?"
        message={`Products in "${deleting?.name}" become uncategorised (their data is preserved).`}
        confirmLabel="Delete"
        danger
      />
    </>
  )
}

/* ---------- Brands ---------- */

export function AdminBrandsPage() {
  usePageMeta({ title: 'Brands', noIndex: true })
  const { toast } = useToast()
  const { data, loading, error, reload } = useTaxonomy()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<BrandRow | null>(null)
  const [deleting, setDeleting] = useState<BrandRow | null>(null)
  const [form, setForm] = useState({ name: '', active: true })
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (!form.name.trim()) {
      toast('Brand name is required.', 'error')
      return
    }
    setBusy(true)
    const res = await adminTaxonomy.upsertBrand(
      { name: form.name.trim(), active: form.active },
      editing?.uuid,
    )
    setBusy(false)
    if (res.ok) {
      toast(editing ? 'Brand updated.' : 'Brand created.', 'success')
      setDrawerOpen(false)
      reload()
    } else {
      toast(res.reason ?? 'Could not save the brand.', 'error')
    }
  }

  const remove = async () => {
    if (!deleting) return
    setBusy(true)
    const res = await adminTaxonomy.removeBrand(deleting.uuid)
    setBusy(false)
    if (res.ok) {
      toast('Brand deleted.', 'success')
      setDeleting(null)
      reload()
    } else {
      toast(res.reason ?? 'Could not delete the brand.', 'error')
    }
  }

  const rows = data?.brands ?? []

  return (
    <>
      <AdminPageHeader
        title="Brands"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Brands' }]}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setForm({ name: '', active: true }); setDrawerOpen(true) }}>
            <Plus className="size-4" /> Add brand
          </button>
        }
      />

      {loading && <AdminLoading label="Loading brands" />}
      {error && <AdminError message={error} onRetry={reload} />}

      {data && (rows.length ? (
        <DataTable head={['Brand', 'Slug', 'Status', '']}>
          {rows.map((b) => (
            <tr key={b.uuid}>
              <td className={tdCls}>
                <div className="flex items-center gap-3">
                  {b.logo ? <img src={b.logo} alt="" className="h-8 w-16 object-contain" /> : <span className="flex h-8 w-16 items-center justify-center rounded-control bg-canvas text-xs font-bold">{b.name.slice(0, 2).toUpperCase()}</span>}
                  <span className="font-medium">{b.name}</span>
                </div>
              </td>
              <td className={tdCls}><code className="text-xs">{b.id}</code></td>
              <td className={tdCls}><StatusBadge status={b.active !== false ? 'active' : 'suspended'} /></td>
              <td className={tdCls}>
                <div className="flex justify-end gap-1">
                  <button type="button" aria-label="Edit" className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-ink" onClick={() => { setEditing(b); setForm({ name: b.name, active: b.active !== false }); setDrawerOpen(true) }}>
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" aria-label="Delete" className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-danger" onClick={() => setDeleting(b)}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <AdminEmpty title="No brands yet" action={<button type="button" className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setForm({ name: '', active: true }); setDrawerOpen(true) }}>Add brand</button>} />
      ))}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit brand' : 'Add brand'}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : editing ? 'Save' : 'Create'}</button>
          </div>
        }
      >
        <div className="grid gap-4 p-5">
          <Field label="Name" required>
            <TextInput value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Toggle checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} label="Active" />
        </div>
      </Drawer>

      <ConfirmDialog
        open={deleting != null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        title="Delete brand?"
        message={`Products tagged "${deleting?.name}" keep their data but lose the brand link.`}
        confirmLabel="Delete"
        danger
      />
    </>
  )
}
