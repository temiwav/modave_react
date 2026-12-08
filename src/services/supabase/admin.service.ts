import { supabase } from '@/lib/supabase'
import type { Json } from '@/types/database.types'
import type {
  Brand,
  Category,
  Product,
  ProductSpecifications,
  StaffRole,
  StockStatus,
} from '@/types'
import { toBrand, toCategory, toProduct } from './mappers'
import type { BrandRow, CategoryRow, ProductRow } from './rows'

const PRODUCT_SELECT =
  '*, categories!products_category_id_fkey(slug), brands!products_brand_id_fkey(slug,name), product_images(url,sort_order,is_primary)'

export interface Taxonomy {
  categories: Array<Category & { uuid: string }>
  brands: Array<Brand & { uuid: string }>
}

export interface ProductInput {
  name: string
  slug: string
  description: string
  details: string[]
  brandUuid: string | null
  categoryUuid: string | null
  price: number
  originalPrice: number | null
  stock: number
  stockStatus: StockStatus
  sku: string | null
  tags: string[]
  featured: boolean
  specifications: ProductSpecifications
  active: boolean
}

export interface ProductImageRow {
  id: string
  url: string
  sort_order: number
  is_primary: boolean
}

export interface StaffMember {
  id: string
  full_name: string
  email: string
  role: StaffRole
  status: string
  created_at: string
}

export interface ProviderSecretInfo {
  key: string
  masked: string
  updated_at: string
}

export interface AdminCatalogService {
  listAllProducts(): Promise<Product[]>
  listTaxonomy(): Promise<Taxonomy>
  createProduct(input: ProductInput): Promise<{ ok: boolean; id?: string; reason?: string }>
  updateProduct(id: string, input: ProductInput): Promise<{ ok: boolean; reason?: string }>
  setProductActive(id: string, active: boolean): Promise<{ ok: boolean; reason?: string }>
  deleteProduct(id: string): Promise<{ ok: boolean; reason?: string }>
  listProductImages(productId: string): Promise<ProductImageRow[]>
  uploadProductImage(productId: string, file: File): Promise<{ ok: boolean; url?: string; reason?: string }>
  setPrimaryImage(productId: string, imageId: string, url: string): Promise<{ ok: boolean; reason?: string }>
  moveImage(productId: string, imageId: string, direction: -1 | 1): Promise<{ ok: boolean; reason?: string }>
  removeProductImage(productId: string, imageId: string, url: string): Promise<{ ok: boolean; reason?: string }>
}

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const errReason = (e: unknown, fallback: string) =>
  e instanceof Error ? e.message : fallback

/** Live admin catalogue — writes gated by RLS (is_staff() and above). */
export const supabaseAdminCatalog: AdminCatalogService = {
  async listAllProducts() {
    const { data, error } = await supabase()
      .from('products')
      .select(PRODUCT_SELECT)
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data as ProductRow[]).map(toProduct)
  },

  async listTaxonomy() {
    const [{ data: cats, error: ce }, { data: brs, error: be }] = await Promise.all([
      supabase().from('categories').select('*').order('sort_order'),
      supabase().from('brands').select('*').order('name'),
    ])
    if (ce) throw ce
    if (be) throw be
    return {
      categories: (cats as CategoryRow[]).map((r) => ({ ...toCategory(r), uuid: r.id })),
      brands: (brs as BrandRow[]).map((r) => ({ ...toBrand(r), uuid: r.id })),
    }
  },

  async createProduct(input) {
    const slug = input.slug || slugify(input.name)
    const { data, error } = await supabase()
      .from('products')
      .insert({
        slug,
        name: input.name,
        description: input.description,
        details: input.details,
        brand_id: input.brandUuid,
        category_id: input.categoryUuid,
        price: input.price,
        original_price: input.originalPrice,
        stock: input.stock,
        stock_status: input.stockStatus,
        sku: input.sku,
        tags: input.tags,
        featured: input.featured,
        specifications: input.specifications as unknown as Json,
        active: input.active,
      })
      .select('id')
      .single()
    if (error) return { ok: false, reason: errReason(error, 'Could not create the product.') }
    return { ok: true, id: data.id }
  },

  async updateProduct(id, input) {
    const { error } = await supabase()
      .from('products')
      .update({
        slug: input.slug || slugify(input.name),
        name: input.name,
        description: input.description,
        details: input.details,
        brand_id: input.brandUuid,
        category_id: input.categoryUuid,
        price: input.price,
        original_price: input.originalPrice,
        stock: input.stock,
        stock_status: input.stockStatus,
        sku: input.sku,
        tags: input.tags,
        featured: input.featured,
        specifications: input.specifications as unknown as Json,
        active: input.active,
      })
      .eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not update the product.') }
    return { ok: true }
  },

  async setProductActive(id, active) {
    const { error } = await supabase().from('products').update({ active }).eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not update the product.') }
    return { ok: true }
  },

  async deleteProduct(id) {
    // Products referenced by order_items keep their snapshot rows — the delete
    // fails with an FK error; callers should archive instead.
    const { error } = await supabase().from('products').delete().eq('id', id)
    if (error) {
      return {
        ok: false,
        reason:
          'This product is referenced by existing orders — archive it instead of deleting.',
      }
    }
    return { ok: true }
  },

  async listProductImages(productId) {
    const { data, error } = await supabase()
      .from('product_images')
      .select('id, url, sort_order, is_primary')
      .eq('product_id', productId)
      .order('sort_order')
    if (error) throw error
    return (data ?? []) as ProductImageRow[]
  },

  async uploadProductImage(productId, file) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
    const path = `products/${productId}/${crypto.randomUUID()}.${ext}`
    const { error: upErr } = await supabase().storage.from('media').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    })
    if (upErr) return { ok: false, reason: errReason(upErr, 'Image upload failed.') }
    const { data: pub } = supabase().storage.from('media').getPublicUrl(path)
    const url = pub.publicUrl

    const existing = await this.listProductImages(productId)
    const isPrimary = existing.length === 0
    const { error: insErr } = await supabase().from('product_images').insert({
      product_id: productId,
      url,
      sort_order: existing.length,
      is_primary: isPrimary,
    })
    if (insErr) {
      await supabase().storage.from('media').remove([path])
      return { ok: false, reason: errReason(insErr, 'Could not save the image record.') }
    }
    if (isPrimary) {
      await supabase().from('products').update({ thumbnail_url: url }).eq('id', productId)
    }
    return { ok: true, url }
  },

  async setPrimaryImage(productId, imageId, url) {
    const { error } = await supabase()
      .from('product_images')
      .update({ is_primary: false })
      .eq('product_id', productId)
    if (error) return { ok: false, reason: errReason(error, 'Could not update images.') }
    const { error: e2 } = await supabase()
      .from('product_images')
      .update({ is_primary: true })
      .eq('id', imageId)
    if (e2) return { ok: false, reason: errReason(e2, 'Could not update images.') }
    await supabase().from('products').update({ thumbnail_url: url }).eq('id', productId)
    return { ok: true }
  },

  async moveImage(productId, imageId, direction) {
    const images = await this.listProductImages(productId)
    const idx = images.findIndex((i) => i.id === imageId)
    const swap = idx + direction
    if (idx < 0 || swap < 0 || swap >= images.length) return { ok: true }
    const a = images[idx]!
    const b = images[swap]!
    const { error } = await supabase()
      .from('product_images')
      .update({ sort_order: b.sort_order })
      .eq('id', a.id)
    if (error) return { ok: false, reason: errReason(error, 'Could not reorder images.') }
    await supabase()
      .from('product_images')
      .update({ sort_order: a.sort_order })
      .eq('id', b.id)
    return { ok: true }
  },

  async removeProductImage(productId, imageId, url) {
    const { error } = await supabase().from('product_images').delete().eq('id', imageId)
    if (error) return { ok: false, reason: errReason(error, 'Could not delete the image.') }
    // Best-effort storage cleanup — derive the object path from the public URL.
    const marker = '/media/'
    const idx = url.indexOf(marker)
    if (idx > -1) {
      await supabase().storage.from('media').remove([url.slice(idx + marker.length)])
    }
    // Keep the thumbnail consistent if the primary image was removed.
    const remaining = await this.listProductImages(productId)
    if (!remaining.some((i) => i.is_primary)) {
      const first = remaining[0]
      if (first) await this.setPrimaryImage(productId, first.id, first.url)
      else await supabase().from('products').update({ thumbnail_url: null }).eq('id', productId)
    }
    return { ok: true }
  },
}

/** Edge Function callers — staff roles + provider credentials. */
async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T & { ok: boolean; reason?: string }> {
  const { data, error } = await supabase().functions.invoke(fn, { body })
  if (error) return { ok: false, reason: errReason(error, `${fn} failed.`) } as T & { ok: boolean; reason?: string }
  return data as T & { ok: boolean; reason?: string }
}

export const supabaseStaffService = {
  list: () => invoke<{ staff: StaffMember[] }>('manage-staff', { action: 'list' }),
  assign: (userId: string, role: StaffRole) =>
    invoke<{ role: StaffRole }>('manage-staff', { action: 'assign', userId, role }),
}

export const supabaseCredentialService = {
  list: () =>
    invoke<{ secrets: Record<string, ProviderSecretInfo[]> }>('manage-provider-credentials', {
      action: 'list',
    }),
  set: (provider: 'alatpay' | 'bachs', key: string, value: string) =>
    invoke('manage-provider-credentials', { action: 'set', provider, key, value }),
  remove: (provider: 'alatpay' | 'bachs', key: string) =>
    invoke('manage-provider-credentials', { action: 'delete', provider, key }),
}
