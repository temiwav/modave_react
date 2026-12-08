import { categories } from '@/data/categories'
import { brands } from '@/data/brands'
import { products as seedProducts } from '@/data/products'
import { withFallback } from '@/lib/supabase'
import {
  supabaseAdminCatalog,
  supabaseCredentialService,
  supabaseStaffService,
  type AdminCatalogService,
  type ProductImageRow,
  type Taxonomy,
} from '@/services/supabase/admin.service'
import type { Product } from '@/types'

const delay = (ms = 60) => new Promise((r) => setTimeout(r, ms))

/** In-memory mock catalogue for unconfigured (demo) mode. */
let mockRows: Product[] = [...seedProducts]

const mockAdminCatalog: AdminCatalogService = {
  async listAllProducts() {
    await delay()
    return mockRows
  },
  async listTaxonomy(): Promise<Taxonomy> {
    await delay()
    return {
      categories: categories.map((c) => ({ ...c, uuid: c.id })),
      brands: brands.map((b) => ({ ...b, uuid: b.id })),
    }
  },
  async createProduct(input) {
    await delay()
    const id = `p-${Math.random().toString(36).slice(2, 8)}`
    mockRows = [
      {
        id,
        name: input.name,
        slug: input.slug,
        brand: brands.find((b) => b.id === input.brandUuid)?.name,
        brandId: input.brandUuid ?? undefined,
        categoryId: input.categoryUuid ?? 'uncategorized',
        price: input.price,
        originalPrice: input.originalPrice ?? undefined,
        description: input.description,
        details: input.details,
        images: [],
        stock: input.stock,
        stockStatus: input.stockStatus,
        sku: input.sku ?? undefined,
        tags: input.tags as Product['tags'],
        featured: input.featured,
        specifications: input.specifications,
        active: input.active,
        createdAt: new Date().toISOString(),
      },
      ...mockRows,
    ]
    return { ok: true, id }
  },
  async updateProduct(id, input) {
    await delay()
    mockRows = mockRows.map((p) =>
      p.id === id
        ? {
            ...p,
            name: input.name,
            slug: input.slug,
            brand: brands.find((b) => b.id === input.brandUuid)?.name,
            brandId: input.brandUuid ?? undefined,
            categoryId: input.categoryUuid ?? 'uncategorized',
            price: input.price,
            originalPrice: input.originalPrice ?? undefined,
            description: input.description,
            details: input.details,
            stock: input.stock,
            stockStatus: input.stockStatus,
            sku: input.sku ?? undefined,
            tags: input.tags as Product['tags'],
            featured: input.featured,
            specifications: input.specifications,
            active: input.active,
          }
        : p,
    )
    return { ok: true }
  },
  async setProductActive(id, active) {
    await delay()
    mockRows = mockRows.map((p) => (p.id === id ? { ...p, active } : p))
    return { ok: true }
  },
  async deleteProduct(id) {
    await delay()
    mockRows = mockRows.filter((p) => p.id !== id)
    return { ok: true }
  },
  async listProductImages(productId): Promise<ProductImageRow[]> {
    await delay()
    const p = mockRows.find((r) => r.id === productId)
    return (p?.images ?? []).map((url, i) => ({
      id: `${productId}-${i}`,
      url,
      sort_order: i,
      is_primary: i === 0,
    }))
  },
  async uploadProductImage() {
    return { ok: false, reason: 'Image upload requires the live Supabase backend.' }
  },
  async setPrimaryImage() {
    return { ok: true }
  },
  async moveImage() {
    return { ok: true }
  },
  async removeProductImage() {
    return { ok: true }
  },
}

/** Admin catalogue service — Supabase-backed when configured, else in-memory. */
export const adminCatalog: AdminCatalogService = {
  listAllProducts: () =>
    withFallback(() => supabaseAdminCatalog.listAllProducts(), () => mockAdminCatalog.listAllProducts()),
  listTaxonomy: () =>
    withFallback(() => supabaseAdminCatalog.listTaxonomy(), () => mockAdminCatalog.listTaxonomy()),
  createProduct: (input) =>
    withFallback(() => supabaseAdminCatalog.createProduct(input), () => mockAdminCatalog.createProduct(input)),
  updateProduct: (id, input) =>
    withFallback(() => supabaseAdminCatalog.updateProduct(id, input), () => mockAdminCatalog.updateProduct(id, input)),
  setProductActive: (id, active) =>
    withFallback(() => supabaseAdminCatalog.setProductActive(id, active), () => mockAdminCatalog.setProductActive(id, active)),
  deleteProduct: (id) =>
    withFallback(() => supabaseAdminCatalog.deleteProduct(id), () => mockAdminCatalog.deleteProduct(id)),
  listProductImages: (id) =>
    withFallback(() => supabaseAdminCatalog.listProductImages(id), () => mockAdminCatalog.listProductImages(id)),
  uploadProductImage: (id, file) =>
    withFallback(
      () => supabaseAdminCatalog.uploadProductImage(id, file),
      () => mockAdminCatalog.uploadProductImage(id, file),
    ),
  setPrimaryImage: (id, imageId, url) =>
    withFallback(() => supabaseAdminCatalog.setPrimaryImage(id, imageId, url), () => mockAdminCatalog.setPrimaryImage(id, imageId, url)),
  moveImage: (id, imageId, dir) =>
    withFallback(() => supabaseAdminCatalog.moveImage(id, imageId, dir), () => mockAdminCatalog.moveImage(id, imageId, dir)),
  removeProductImage: (id, imageId, url) =>
    withFallback(() => supabaseAdminCatalog.removeProductImage(id, imageId, url), () => mockAdminCatalog.removeProductImage(id, imageId, url)),
}

/** Staff role management — Edge Function only (no mock staff list). */
export const staffService = {
  list: () =>
    withFallback(
      () => supabaseStaffService.list(),
      async () => ({ ok: false as const, reason: 'Staff management requires the live Supabase backend.', staff: [] }),
    ),
  assign: (userId: string, role: Parameters<typeof supabaseStaffService.assign>[1]) =>
    withFallback(
      () => supabaseStaffService.assign(userId, role),
      async () => ({ ok: false as const, reason: 'Staff management requires the live Supabase backend.', role }),
    ),
}

/** Provider credential management — Edge Function only, never readable client-side. */
export const credentialService = {
  list: () =>
    withFallback(
      () => supabaseCredentialService.list(),
      async () => ({ ok: false as const, reason: 'Credential management requires the live Supabase backend.', secrets: {} }),
    ),
  set: (provider: 'alatpay' | 'bachs', key: string, value: string) =>
    withFallback(
      () => supabaseCredentialService.set(provider, key, value),
      async () => ({ ok: false as const, reason: 'Credential management requires the live Supabase backend.' }),
    ),
  remove: (provider: 'alatpay' | 'bachs', key: string) =>
    withFallback(
      () => supabaseCredentialService.remove(provider, key),
      async () => ({ ok: false as const, reason: 'Credential management requires the live Supabase backend.' }),
    ),
}
