import { Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { categories } from '@/data/categories'
import { brands } from '@/data/brands'
import { products as seedProducts } from '@/data/products'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { formatNaira } from '@/lib/format'
import type { Product, StockStatus } from '@/types'
import { AdminPageHeader, DataTable, tdCls } from '@/components/admin/admin-ui'
import { ConfirmDialog, Drawer } from '@/components/ui/overlay'
import { Field, Select, TextArea, TextInput, SearchInput, Toggle } from '@/components/ui/forms'
import { StatusBadge } from '@/components/ui/primitives'

interface ProductForm {
  name: string
  brand: string
  categoryId: string
  price: string
  originalPrice: string
  stock: string
  stockStatus: StockStatus
  sku: string
  description: string
  sizes: string
  colors: string
  active: boolean
}

const emptyForm: ProductForm = {
  name: '', brand: '', categoryId: 'women', price: '', originalPrice: '',
  stock: '0', stockStatus: 'in_stock', sku: '', description: '', sizes: '', colors: '', active: true,
}

function toForm(p: Product): ProductForm {
  return {
    name: p.name, brand: p.brand ?? '', categoryId: String(p.categoryId),
    price: String(p.price), originalPrice: p.originalPrice ? String(p.originalPrice) : '',
    stock: String(p.stock), stockStatus: p.stockStatus, sku: p.sku ?? '',
    description: p.description, sizes: (p.sizes ?? []).join(', '), colors: (p.colors ?? []).join(', '),
    active: p.active !== false,
  }
}

export function AdminProductsPage() {
  usePageMeta({ title: 'Products', noIndex: true })
  const { toast } = useToast()
  const [rows, setRows] = useState<Product[]>(seedProducts)
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [form, setForm] = useState<ProductForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q)) &&
        (!categoryFilter || p.categoryId === categoryFilter),
    )
  }, [rows, query, categoryFilter])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm)
    setDrawerOpen(true)
  }
  const openEdit = (p: Product) => {
    setEditingId(p.id)
    setForm(toForm(p))
    setDrawerOpen(true)
  }

  const save = () => {
    if (!form.name.trim()) {
      toast('Product name is required.', 'error')
      return
    }
    const price = Number(form.price)
    if (!Number.isFinite(price) || price <= 0) {
      toast('Enter a valid price.', 'error')
      return
    }
    if (editingId) {
      setRows((r) =>
        r.map((p) =>
          p.id === editingId
            ? {
                ...p,
                name: form.name.trim(),
                brand: form.brand || undefined,
                categoryId: form.categoryId,
                price,
                originalPrice: form.originalPrice ? Number(form.originalPrice) : undefined,
                stock: Math.max(0, Number(form.stock) || 0),
                stockStatus: form.stockStatus,
                sku: form.sku || undefined,
                description: form.description,
                sizes: form.sizes ? form.sizes.split(',').map((s) => s.trim()).filter(Boolean) : [],
                colors: form.colors ? form.colors.split(',').map((s) => s.trim()).filter(Boolean) : [],
                active: form.active,
              }
            : p,
        ),
      )
      toast('Product updated.', 'success')
    } else {
      const id = `p-${Math.random().toString(36).slice(2, 7)}`
      setRows((r) => [
        {
          id,
          name: form.name.trim(),
          slug: form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          brand: form.brand || undefined,
          categoryId: form.categoryId,
          price,
          originalPrice: form.originalPrice ? Number(form.originalPrice) : undefined,
          description: form.description,
          images: ['/images/products/womens/women-19.jpg'],
          thumbnail: '/images/products/womens/women-19.jpg',
          stock: Math.max(0, Number(form.stock) || 0),
          stockStatus: form.stockStatus,
          sku: form.sku || undefined,
          active: form.active,
          sizes: form.sizes ? form.sizes.split(',').map((s) => s.trim()).filter(Boolean) : [],
          colors: form.colors ? form.colors.split(',').map((s) => s.trim()).filter(Boolean) : [],
          createdAt: new Date().toISOString(),
        },
        ...r,
      ])
      toast('Product created.', 'success')
    }
    setDrawerOpen(false)
  }

  const set = (k: keyof ProductForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <>
      <AdminPageHeader
        title="Products"
        subtitle={`${rows.length} products in catalogue`}
        breadcrumbs={[{ label: 'Admin' }, { label: 'Products' }]}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <Plus className="size-4" /> Add product
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search name or SKU…" className="w-full sm:w-72" />
        <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-10 w-auto text-xs" aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <span className="text-sm text-muted">{filtered.length} shown</span>
      </div>

      <DataTable head={['Product', 'Category', 'Price', 'Stock', 'Status', 'Live', '']}>
        {filtered.map((p) => (
          <tr key={p.id}>
            <td className={tdCls}>
              <div className="flex items-center gap-3">
                <img src={p.thumbnail ?? p.images[0]} alt="" className="size-11 rounded-control object-cover" />
                <div className="min-w-0">
                  <p className="line-clamp-1 font-medium">{p.name}</p>
                  <p className="text-xs text-muted">{p.sku ?? p.id} · {p.brand ?? '—'}</p>
                </div>
              </div>
            </td>
            <td className={tdCls + ' capitalize'}>{p.categoryId}</td>
            <td className={tdCls}>
              <span className="font-semibold">{formatNaira(p.price)}</span>
              {p.originalPrice && <span className="ml-1.5 text-xs text-faint line-through">{formatNaira(p.originalPrice)}</span>}
            </td>
            <td className={tdCls}>{p.stock}</td>
            <td className={tdCls}><StatusBadge status={p.stockStatus} /></td>
            <td className={tdCls}>
              <span className={p.active !== false ? 'text-success' : 'text-faint'}>{p.active !== false ? '●' : '○'}</span>
            </td>
            <td className={tdCls}>
              <div className="flex justify-end gap-1">
                <button type="button" aria-label={`Edit ${p.name}`} className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-ink" onClick={() => openEdit(p)}>
                  <Pencil className="size-4" />
                </button>
                <button type="button" aria-label={`Delete ${p.name}`} className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-danger" onClick={() => setDeleting(p)}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>

      {/* Create / edit drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit product' : 'Add product'}
        width="max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={save}>{editingId ? 'Save changes' : 'Create product'}</button>
          </div>
        }
      >
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {/* Image upload UI */}
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium">Images</p>
            <div className="flex items-center gap-3">
              <div className="size-16 overflow-hidden rounded-control border border-line bg-canvas">
                {editingId && rows.find((r) => r.id === editingId)?.thumbnail ? (
                  <img src={rows.find((r) => r.id === editingId)!.thumbnail} alt="" className="size-full object-cover" />
                ) : null}
              </div>
              <button type="button" className="btn btn-outline btn-sm" disabled title="Phase 2 — adminUploadImage">
                <Upload className="size-4" /> Upload image
              </button>
              <span className="text-xs text-muted">Uploads enable in Phase 2.</span>
            </div>
          </div>
          <Field label="Name" required className="sm:col-span-2">
            <TextInput value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Category" required>
            <Select value={form.categoryId} onChange={set('categoryId')}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Brand">
            <Select value={form.brand} onChange={set('brand')}>
              <option value="">None</option>
              {brands.map((b) => (
                <option key={b.id} value={b.name}>{b.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Price (₦)" required>
            <TextInput type="number" min={0} value={form.price} onChange={set('price')} />
          </Field>
          <Field label="Compare-at price (₦)">
            <TextInput type="number" min={0} value={form.originalPrice} onChange={set('originalPrice')} />
          </Field>
          <Field label="Stock">
            <TextInput type="number" min={0} value={form.stock} onChange={set('stock')} />
          </Field>
          <Field label="Availability">
            <Select value={form.stockStatus} onChange={(e) => setForm((f) => ({ ...f, stockStatus: e.target.value as StockStatus }))}>
              <option value="in_stock">In stock</option>
              <option value="low_stock">Low stock</option>
              <option value="out_of_stock">Out of stock</option>
              <option value="preorder">Pre-order</option>
            </Select>
          </Field>
          <Field label="SKU">
            <TextInput value={form.sku} onChange={set('sku')} placeholder="MDV-…" />
          </Field>
          <Field label="Sizes" hint="Comma-separated, optional" className="sm:col-span-2">
            <TextInput value={form.sizes} onChange={set('sizes')} placeholder="S, M, L" />
          </Field>
          <Field label="Colours" hint="Comma-separated, optional" className="sm:col-span-2">
            <TextInput value={form.colors} onChange={set('colors')} placeholder="Black, White" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <TextArea value={form.description} onChange={set('description')} />
          </Field>
          <div className="sm:col-span-2">
            <Toggle checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} label="Live on storefront" description="Hidden products are not shown to customers." />
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        open={deleting != null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) setRows((r) => r.filter((p) => p.id !== deleting.id))
          toast('Product deleted.', 'success')
        }}
        title="Delete product?"
        message={`"${deleting?.name}" will be removed from the catalogue. This is a mock action in Phase 1.`}
        confirmLabel="Delete"
        danger
      />

    </>
  )
}
