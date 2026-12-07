import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { brands as seedBrands } from '@/data/brands'
import { categories as seedCategories } from '@/data/categories'
import { products } from '@/data/products'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import type { Brand, Category } from '@/types'
import { AdminPageHeader, DataTable, tdCls } from '@/components/admin/admin-ui'
import { ConfirmDialog, Drawer } from '@/components/ui/overlay'
import { Field, TextArea, TextInput, Toggle } from '@/components/ui/forms'
import { StatusBadge } from '@/components/ui/primitives'

/* ---------- Categories ---------- */

export function AdminCategoriesPage() {
  usePageMeta({ title: 'Categories', noIndex: true })
  const { toast } = useToast()
  const [rows, setRows] = useState<Category[]>(seedCategories)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [form, setForm] = useState({ name: '', description: '', featured: false, active: true })

  const countFor = (id: string) => products.filter((p) => p.categoryId === id).length

  const openEdit = (c: Category) => {
    setEditing(c)
    setForm({ name: c.name, description: c.description ?? '', featured: !!c.featured, active: c.active !== false })
    setDrawerOpen(true)
  }
  const openCreate = () => {
    setEditing(null)
    setForm({ name: '', description: '', featured: false, active: true })
    setDrawerOpen(true)
  }

  const save = () => {
    if (!form.name.trim()) {
      toast('Category name is required.', 'error')
      return
    }
    if (editing) {
      setRows((r) => r.map((c) => (c.id === editing.id ? { ...c, ...form, name: form.name.trim() } : c)))
      toast('Category updated.', 'success')
    } else {
      const slug = form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
      setRows((r) => [...r, { id: slug, slug, name: form.name.trim(), description: form.description, featured: form.featured, active: form.active }])
      toast('Category created.', 'success')
    }
    setDrawerOpen(false)
  }

  return (
    <>
      <AdminPageHeader
        title="Categories"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Categories' }]}
        actions={<button type="button" className="btn btn-primary btn-sm" onClick={openCreate}><Plus className="size-4" /> Add category</button>}
      />
      <DataTable head={['Category', 'Slug', 'Products', 'Featured', 'Status', '']}>
        {rows.map((c) => (
          <tr key={c.id}>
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
            <td className={tdCls}>{countFor(String(c.id))}</td>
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

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit category' : 'Add category'}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={save}>{editing ? 'Save' : 'Create'}</button>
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
        onConfirm={() => {
          if (deleting) setRows((r) => r.filter((c) => c.id !== deleting.id))
          toast('Category deleted.', 'success')
        }}
        title="Delete category?"
        message={`Products in "${deleting?.name}" will become uncategorised.`}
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
  const [rows, setRows] = useState<Brand[]>(seedBrands)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Brand | null>(null)
  const [deleting, setDeleting] = useState<Brand | null>(null)
  const [form, setForm] = useState({ name: '', active: true })

  const countFor = (name: string) => products.filter((p) => p.brand === name).length

  const save = () => {
    if (!form.name.trim()) {
      toast('Brand name is required.', 'error')
      return
    }
    if (editing) {
      setRows((r) => r.map((b) => (b.id === editing.id ? { ...b, ...form, name: form.name.trim() } : b)))
      toast('Brand updated.', 'success')
    } else {
      const id = form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
      setRows((r) => [...r, { id, name: form.name.trim(), active: form.active }])
      toast('Brand created.', 'success')
    }
    setDrawerOpen(false)
  }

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
      <DataTable head={['Brand', 'ID', 'Products', 'Status', '']}>
        {rows.map((b) => (
          <tr key={b.id}>
            <td className={tdCls}>
              <div className="flex items-center gap-3">
                {b.logo ? <img src={b.logo} alt="" className="h-8 w-16 object-contain" /> : <span className="flex h-8 w-16 items-center justify-center rounded-control bg-canvas text-xs font-bold">{b.name.slice(0, 2).toUpperCase()}</span>}
                <span className="font-medium">{b.name}</span>
              </div>
            </td>
            <td className={tdCls}><code className="text-xs">{b.id}</code></td>
            <td className={tdCls}>{countFor(b.name)}</td>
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

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit brand' : 'Add brand'}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={save}>{editing ? 'Save' : 'Create'}</button>
          </div>
        }
      >
        <div className="grid gap-4 p-5">
          <Field label="Name" required>
            <TextInput value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field label="Logo" hint="Upload UI enables in Phase 2">
            <TextInput placeholder="Logo image URL" disabled />
          </Field>
          <Toggle checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} label="Active" />
        </div>
      </Drawer>

      <ConfirmDialog
        open={deleting != null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) setRows((r) => r.filter((b) => b.id !== deleting.id))
          toast('Brand deleted.', 'success')
        }}
        title="Delete brand?"
        message={`Products tagged "${deleting?.name}" keep their data but lose the brand link.`}
        confirmLabel="Delete"
        danger
      />
    </>
  )
}
