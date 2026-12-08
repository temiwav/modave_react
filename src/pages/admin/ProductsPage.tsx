import { Archive, ArchiveRestore, ChevronDown, ChevronUp, ImagePlus, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { cx, formatNaira } from '@/lib/format'
import { adminCatalog } from '@/services/admin'
import type { ProductImageRow, ProductInput, Taxonomy } from '@/services/supabase/admin.service'
import type { Product, ProductSpecifications, StockStatus } from '@/types'
import { AdminPageHeader, DataTable, tdCls } from '@/components/admin/admin-ui'
import { ConfirmDialog, Drawer } from '@/components/ui/overlay'
import { Field, Select, TextArea, TextInput, SearchInput, Toggle } from '@/components/ui/forms'
import { PageLoader, StatusBadge } from '@/components/ui/primitives'

interface ProductForm {
  name: string
  slug: string
  brandUuid: string
  categoryUuid: string
  price: string
  originalPrice: string
  stock: string
  stockStatus: StockStatus
  sku: string
  description: string
  details: string
  tags: string
  featured: boolean
  active: boolean
  // specs
  model: string
  capacity: string
  outputPower: string
  batteryType: string
  ports: string
  inputs: string
  chargingTime: string
  weight: string
  dimensions: string
  warranty: string
  accessories: string
  otherSpecs: string
}

const emptyForm: ProductForm = {
  name: '', slug: '', brandUuid: '', categoryUuid: '', price: '', originalPrice: '',
  stock: '0', stockStatus: 'in_stock', sku: '', description: '', details: '', tags: '',
  featured: false, active: true,
  model: '', capacity: '', outputPower: '', batteryType: '', ports: '', inputs: '',
  chargingTime: '', weight: '', dimensions: '', warranty: '', accessories: '', otherSpecs: '',
}

function toForm(p: Product, taxonomy?: Taxonomy): ProductForm {
  const s = (p.specifications ?? {}) as ProductSpecifications
  return {
    name: p.name,
    slug: p.slug,
    brandUuid: taxonomy?.brands.find((b) => b.id === p.brandId || b.name === p.brand)?.uuid ?? '',
    categoryUuid: taxonomy?.categories.find((c) => c.id === p.categoryId)?.uuid ?? '',
    price: String(p.price),
    originalPrice: p.originalPrice ? String(p.originalPrice) : '',
    stock: String(p.stock),
    stockStatus: p.stockStatus,
    sku: p.sku ?? '',
    description: p.description,
    details: (p.details ?? []).join('\n'),
    tags: (p.tags ?? []).join(', '),
    featured: p.featured ?? false,
    active: p.active !== false,
    model: s.model ?? '',
    capacity: s.capacity ?? '',
    outputPower: s.outputPower ?? '',
    batteryType: s.batteryType ?? '',
    ports: (s.ports ?? []).join('\n'),
    inputs: (s.inputs ?? []).join('\n'),
    chargingTime: s.chargingTime ?? '',
    weight: s.weight ?? '',
    dimensions: s.dimensions ?? '',
    warranty: s.warranty ?? '',
    accessories: (s.accessories ?? []).join(', '),
    otherSpecs: (s.other ?? []).map((o) => `${o.label}=${o.value}`).join('\n'),
  }
}

const lines = (v: string) => v.split('\n').map((s) => s.trim()).filter(Boolean)
const list = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean)

function formToInput(form: ProductForm): ProductInput {
  const other = lines(form.otherSpecs)
    .map((l) => {
      const i = l.indexOf('=')
      return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : null
    })
    .filter((o): o is { label: string; value: string } => o != null && Boolean(o.label && o.value))

  const specifications: ProductSpecifications = {}
  if (form.model.trim()) specifications.model = form.model.trim()
  if (form.capacity.trim()) specifications.capacity = form.capacity.trim()
  if (form.outputPower.trim()) specifications.outputPower = form.outputPower.trim()
  if (form.batteryType.trim()) specifications.batteryType = form.batteryType.trim()
  const ports = lines(form.ports)
  if (ports.length) specifications.ports = ports
  const inputs = lines(form.inputs)
  if (inputs.length) specifications.inputs = inputs
  if (form.chargingTime.trim()) specifications.chargingTime = form.chargingTime.trim()
  if (form.weight.trim()) specifications.weight = form.weight.trim()
  if (form.dimensions.trim()) specifications.dimensions = form.dimensions.trim()
  if (form.warranty.trim()) specifications.warranty = form.warranty.trim()
  const accessories = list(form.accessories)
  if (accessories.length) specifications.accessories = accessories
  if (other.length) specifications.other = other

  return {
    name: form.name.trim(),
    slug: form.slug.trim() || form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
    description: form.description.trim(),
    details: lines(form.details),
    brandUuid: form.brandUuid || null,
    categoryUuid: form.categoryUuid || null,
    price: Number(form.price) || 0,
    originalPrice: form.originalPrice ? Number(form.originalPrice) : null,
    stock: Math.max(0, Number(form.stock) || 0),
    stockStatus: form.stockStatus,
    sku: form.sku.trim() || null,
    tags: list(form.tags),
    featured: form.featured,
    specifications,
    active: form.active,
  }
}

export function AdminProductsPage() {
  usePageMeta({ title: 'Products', noIndex: true })
  const { toast } = useToast()
  const [rows, setRows] = useState<Product[]>()
  const [taxonomy, setTaxonomy] = useState<Taxonomy>()
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [form, setForm] = useState<ProductForm>(emptyForm)
  const [editing, setEditing] = useState<Product | null>(null)
  const [images, setImages] = useState<ProductImageRow[]>([])
  const [busy, setBusy] = useState(false)
  const [archiving, setArchiving] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const reload = async () => {
    const [products, tax] = await Promise.all([adminCatalog.listAllProducts(), adminCatalog.listTaxonomy()])
    setRows(products)
    setTaxonomy(tax)
  }
  useEffect(() => {
    void reload()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (rows ?? []).filter(
      (p) =>
        (showArchived || p.active !== false) &&
        (!q || p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q)) &&
        (!categoryFilter || p.categoryId === categoryFilter),
    )
  }, [rows, query, categoryFilter, showArchived])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setImages([])
    setDrawerOpen(true)
  }
  const openEdit = async (p: Product) => {
    setEditing(p)
    setForm(toForm(p, taxonomy))
    setDrawerOpen(true)
    try {
      setImages(await adminCatalog.listProductImages(p.id))
    } catch {
      setImages([])
    }
  }

  const refreshImages = async () => {
    if (!editing) return
    setImages(await adminCatalog.listProductImages(editing.id))
  }

  const upload = async (file: File) => {
    if (!editing) {
      toast('Save the product first, then upload images.', 'warning')
      return
    }
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
      toast('Images must be JPG, PNG or WebP.', 'error')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('Images must be under 5 MB.', 'error')
      return
    }
    setBusy(true)
    const res = await adminCatalog.uploadProductImage(editing.id, file)
    setBusy(false)
    if (res.ok) {
      toast('Image uploaded.', 'success')
      await refreshImages()
      await reload()
    } else {
      toast(res.reason ?? 'Upload failed.', 'error')
    }
  }

  const save = async () => {
    if (!form.name.trim()) {
      toast('Product name is required.', 'error')
      return
    }
    const price = Number(form.price)
    if (!Number.isFinite(price) || price <= 0) {
      toast('Enter a valid price.', 'error')
      return
    }
    setBusy(true)
    const input = formToInput(form)
    const res = editing
      ? await adminCatalog.updateProduct(editing.id, input)
      : await adminCatalog.createProduct(input)
    setBusy(false)
    if (!res.ok) {
      toast(res.reason ?? 'Could not save the product.', 'error')
      return
    }
    toast(editing ? 'Product updated.' : 'Product created.', 'success')
    setDrawerOpen(false)
    await reload()
  }

  const archive = async (p: Product, active: boolean) => {
    const res = await adminCatalog.setProductActive(p.id, active)
    if (res.ok) {
      toast(active ? 'Product restored.' : 'Product archived.', 'success')
      await reload()
    } else {
      toast(res.reason ?? 'Could not update the product.', 'error')
    }
  }

  const set = (k: keyof ProductForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  if (!rows) return <PageLoader label="Loading products" />

  const categoryName = (id: string) =>
    taxonomy?.categories.find((c) => c.id === id || c.uuid === id)?.name ?? id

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
          {(taxonomy?.categories ?? []).map((c) => (
            <option key={c.uuid} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" className="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
        <span className="text-sm text-muted">{filtered.length} shown</span>
      </div>

      <DataTable head={['Product', 'Category', 'Price', 'Stock', 'Status', 'Live', '']}>
        {filtered.map((p) => (
          <tr key={p.id} className={cx(p.active === false && 'opacity-60')}>
            <td className={tdCls}>
              <div className="flex items-center gap-3">
                <img src={p.thumbnail ?? p.images[0]} alt="" className="size-11 rounded-control bg-canvas object-contain" />
                <div className="min-w-0">
                  <p className="line-clamp-1 font-medium">
                    {p.name}
                    {p.featured && <Star className="ml-1.5 inline size-3.5 fill-accent text-accent" aria-label="Featured" />}
                  </p>
                  <p className="text-xs text-muted">{p.sku ?? p.id} · {p.brand ?? '—'}{p.active === false ? ' · archived' : ''}</p>
                </div>
              </div>
            </td>
            <td className={tdCls}>{categoryName(String(p.categoryId))}</td>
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
                <button type="button" aria-label={`Edit ${p.name}`} className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-ink" onClick={() => void openEdit(p)}>
                  <Pencil className="size-4" />
                </button>
                <button type="button" aria-label={p.active !== false ? `Archive ${p.name}` : `Restore ${p.name}`} className="flex size-8 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-ink" onClick={() => void archive(p, p.active === false)}>
                  {p.active !== false ? <Archive className="size-4" /> : <ArchiveRestore className="size-4" />}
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
        title={editing ? 'Edit product' : 'Add product'}
        width="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setDrawerOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create product'}
            </button>
          </div>
        }
      >
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {/* Images */}
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium">Images</p>
            {editing ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  {images.map((img) => (
                    <div key={img.id} className={cx('relative overflow-hidden rounded-card border bg-canvas', img.is_primary ? 'border-accent' : 'border-line')}>
                      <img src={img.url} alt="" className="size-20 object-contain p-1.5" />
                      <div className="flex items-center justify-between gap-1 border-t border-line bg-paper px-1 py-0.5">
                        <button type="button" aria-label="Move up" className="p-1 text-muted hover:text-ink" onClick={() => void adminCatalog.moveImage(editing.id, img.id, -1).then(refreshImages)}>
                          <ChevronUp className="size-3.5" />
                        </button>
                        <button type="button" aria-label="Move down" className="p-1 text-muted hover:text-ink" onClick={() => void adminCatalog.moveImage(editing.id, img.id, 1).then(refreshImages)}>
                          <ChevronDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Set as main image"
                          className={cx('p-1', img.is_primary ? 'text-accent' : 'text-muted hover:text-ink')}
                          onClick={() => void adminCatalog.setPrimaryImage(editing.id, img.id, img.url).then(refreshImages)}
                        >
                          <Star className="size-3.5" />
                        </button>
                        <button type="button" aria-label="Remove image" className="p-1 text-muted hover:text-danger" onClick={() => void adminCatalog.removeProductImage(editing.id, img.id, img.url).then(refreshImages)}>
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="flex size-20 flex-col items-center justify-center gap-1 rounded-card border border-dashed border-line-strong text-xs text-muted hover:border-accent hover:text-accent"
                    onClick={() => fileRef.current?.click()}
                    disabled={busy}
                  >
                    <ImagePlus className="size-5" />
                    Upload
                  </button>
                </div>
                <p className="text-xs text-muted">Star sets the main image. JPG/PNG/WebP, up to 5 MB.</p>
              </div>
            ) : (
              <p className="rounded-control bg-canvas p-3 text-xs text-muted">
                Save the product first — you can then upload images and pick the main photo.
              </p>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void upload(f)
                e.target.value = ''
              }}
            />
          </div>

          <Field label="Name" required className="sm:col-span-2">
            <TextInput value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Slug" hint="Leave blank to generate from the name" className="sm:col-span-2">
            <TextInput value={form.slug} onChange={set('slug')} placeholder="product-slug" />
          </Field>
          <Field label="Category" required>
            <Select value={form.categoryUuid} onChange={set('categoryUuid')}>
              <option value="">Uncategorized</option>
              {(taxonomy?.categories ?? []).map((c) => (
                <option key={c.uuid} value={c.uuid}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Brand">
            <Select value={form.brandUuid} onChange={set('brandUuid')}>
              <option value="">None</option>
              {(taxonomy?.brands ?? []).map((b) => (
                <option key={b.uuid} value={b.uuid}>{b.name}</option>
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
          <Field label="SKU / model">
            <TextInput value={form.sku} onChange={set('sku')} placeholder="RT-RP600" />
          </Field>
          <Field label="Tags" hint="Comma-separated — new, best-seller">
            <TextInput value={form.tags} onChange={set('tags')} placeholder="best-seller, new" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <TextArea value={form.description} onChange={set('description')} />
          </Field>
          <Field label="Highlights" hint="One per line" className="sm:col-span-2">
            <TextArea value={form.details} onChange={set('details')} rows={3} placeholder={'Includes a free solar panel\nDigital LCD display'} />
          </Field>

          {/* Specifications */}
          <p className="text-sm font-semibold sm:col-span-2">Technical specifications</p>
          <Field label="Model"><TextInput value={form.model} onChange={set('model')} placeholder="RP600" /></Field>
          <Field label="Battery capacity"><TextInput value={form.capacity} onChange={set('capacity')} placeholder="256Wh / 80,000mAh" /></Field>
          <Field label="Rated output"><TextInput value={form.outputPower} onChange={set('outputPower')} placeholder="600W Pure Sine Wave" /></Field>
          <Field label="Battery type"><TextInput value={form.batteryType} onChange={set('batteryType')} placeholder="LiFePO4" /></Field>
          <Field label="Output ports" hint="One per line" className="sm:col-span-2">
            <TextArea value={form.ports} onChange={set('ports')} rows={2} placeholder={'2× AC sockets\nUSB-C PD 100W'} />
          </Field>
          <Field label="Charging inputs" hint="One per line" className="sm:col-span-2">
            <TextArea value={form.inputs} onChange={set('inputs')} rows={2} placeholder={'AC wall outlet\nSolar up to 110W'} />
          </Field>
          <Field label="Charging time"><TextInput value={form.chargingTime} onChange={set('chargingTime')} placeholder="0–100% in 60 minutes" /></Field>
          <Field label="Weight"><TextInput value={form.weight} onChange={set('weight')} placeholder="~3.5 kg" /></Field>
          <Field label="Dimensions"><TextInput value={form.dimensions} onChange={set('dimensions')} /></Field>
          <Field label="Warranty"><TextInput value={form.warranty} onChange={set('warranty')} placeholder="12 months" /></Field>
          <Field label="In the box" hint="Comma-separated" className="sm:col-span-2">
            <TextInput value={form.accessories} onChange={set('accessories')} placeholder="Free solar panel, cables" />
          </Field>
          <Field label="Other specs" hint="One per line — label=value" className="sm:col-span-2">
            <TextArea value={form.otherSpecs} onChange={set('otherSpecs')} rows={2} placeholder={'Protection=Overload circuit protection'} />
          </Field>

          <div className="flex flex-col gap-3 sm:col-span-2">
            <Toggle checked={form.featured} onChange={(v) => setForm((f) => ({ ...f, featured: v }))} label="Featured" description="Featured products appear on the homepage." />
            <Toggle checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} label="Live on storefront" description="Hidden products are not shown to customers." />
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        open={deleting != null}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          const res = await adminCatalog.deleteProduct(deleting.id)
          if (res.ok) {
            toast('Product deleted.', 'success')
            await reload()
          } else {
            toast(res.reason ?? 'Could not delete — archive it instead.', 'error')
            setArchiving(deleting)
          }
        }}
        title="Delete product?"
        message={`"${deleting?.name}" will be permanently removed. Products referenced by orders cannot be deleted — archive them instead.`}
        confirmLabel="Delete"
        danger
      />

      <ConfirmDialog
        open={archiving != null}
        onClose={() => setArchiving(null)}
        onConfirm={async () => {
          if (archiving) await archive(archiving, false)
          setArchiving(null)
        }}
        title="Archive product?"
        message={`"${archiving?.name}" will be hidden from the storefront but kept for order history.`}
        confirmLabel="Archive"
      />
    </>
  )
}
