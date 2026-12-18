import { categories } from '@/data/categories'
import { brands } from '@/data/brands'
import { products as seedProducts } from '@/data/products'
import { isSupabaseConfigured, withFallback } from '@/lib/supabase'
import {
  supabaseAdminAds,
  supabaseAdminAudit,
  supabaseAdminBanners,
  supabaseAdminCatalog,
  supabaseAdminCoupons,
  supabaseAdminCustomers,
  supabaseAdminNotifications,
  supabaseAdminOrders,
  supabaseAdminStats,
  supabaseAdminTaxonomy,
  supabaseCredentialService,
  supabaseOutboundWebhookService,
  supabaseResendConfigService,
  supabaseStaffService,
  supabaseTransactionalEmailService,
  type AdminCatalogService,
  type AdminDashboardData,
  type AdminCustomer,
  type ProductImageRow,
  type Taxonomy,
} from '@/services/supabase/admin.service'
import type { Product } from '@/types'

export type { AdminCustomer }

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
      productCounts: {},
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

/** Resend configuration — Edge Function + Vault; secrets never return to the browser. */
export const resendConfigService = {
  get: () => (requireBackend(), supabaseResendConfigService.get()),
  save: (values: Record<string, string>) =>
    (requireBackend(), supabaseResendConfigService.save(values)),
  test: () => (requireBackend(), supabaseResendConfigService.test()),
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

/**
 * Ops modules — strict: these never fall back to mock data. In demo mode
 * (Supabase unconfigured) they fail honestly; when configured, RLS errors
 * surface to the page instead of being masked by fake rows.
 */
const requireBackend = () => {
  if (!isSupabaseConfigured()) throw new Error('This module requires the live Supabase backend.')
}

/** Make.com outbound webhooks — Edge Function only; URLs stay server-side. */
export const outboundWebhookService = {
  listDestinations: () => (requireBackend(), supabaseOutboundWebhookService.listDestinations()),
  setDestination: (
    eventType: Parameters<typeof supabaseOutboundWebhookService.setDestination>[0],
    url: string,
  ) => (requireBackend(), supabaseOutboundWebhookService.setDestination(eventType, url)),
  setEnabled: (
    eventType: Parameters<typeof supabaseOutboundWebhookService.setEnabled>[0],
    enabled: boolean,
  ) => (requireBackend(), supabaseOutboundWebhookService.setEnabled(eventType, enabled)),
  clearDestination: (
    eventType: Parameters<typeof supabaseOutboundWebhookService.clearDestination>[0],
  ) => (requireBackend(), supabaseOutboundWebhookService.clearDestination(eventType)),
  test: (eventType: Parameters<typeof supabaseOutboundWebhookService.test>[0]) =>
    (requireBackend(), supabaseOutboundWebhookService.test(eventType)),
  listEvents: (limit?: number) => (requireBackend(), supabaseOutboundWebhookService.listEvents(limit)),
  retry: (
    eventType: Parameters<typeof supabaseOutboundWebhookService.retry>[0],
    eventId: string,
  ) => (requireBackend(), supabaseOutboundWebhookService.retry(eventType, eventId)),
  dispatch: () => (requireBackend(), supabaseOutboundWebhookService.dispatch()),
}

/** Resend transactional email recovery — Edge Function only. */
export const transactionalEmailService = {
  list: () => (requireBackend(), supabaseTransactionalEmailService.list()),
  send: (paymentId: string) => (requireBackend(), supabaseTransactionalEmailService.send(paymentId)),
  retry: (deliveryId: string) => (requireBackend(), supabaseTransactionalEmailService.retry(deliveryId)),
  sendMissing: (limit?: number) => (requireBackend(), supabaseTransactionalEmailService.sendMissing(limit)),
  resend: (deliveryId: string) => (requireBackend(), supabaseTransactionalEmailService.resend(deliveryId)),
  resendSelected: (deliveryIds: string[]) =>
    (requireBackend(), supabaseTransactionalEmailService.resendSelected(deliveryIds)),
}

export const adminOrders = {
  list: () => (requireBackend(), supabaseAdminOrders.list()),
  get: (id: string) => (requireBackend(), supabaseAdminOrders.get(id)),
  transition: (id: string, status: Parameters<typeof supabaseAdminOrders.transition>[1], detail?: string) =>
    (requireBackend(), supabaseAdminOrders.transition(id, status, detail)),
  updateFulfilment: (id: string, patch: Parameters<typeof supabaseAdminOrders.updateFulfilment>[1]) =>
    (requireBackend(), supabaseAdminOrders.updateFulfilment(id, patch)),
}

export const adminCustomers = {
  list: (): Promise<AdminCustomer[]> => (requireBackend(), supabaseAdminCustomers.list()),
  listOrders: (userId: string) => (requireBackend(), supabaseAdminCustomers.listOrders(userId)),
  setStatus: (userId: string, status: 'active' | 'suspended') =>
    (requireBackend(), supabaseAdminCustomers.setStatus(userId, status)),
}

export const adminCoupons = {
  list: () => (requireBackend(), supabaseAdminCoupons.list()),
  upsert: (c: Parameters<typeof supabaseAdminCoupons.upsert>[0], id?: string) =>
    (requireBackend(), supabaseAdminCoupons.upsert(c, id)),
  remove: (id: string) => (requireBackend(), supabaseAdminCoupons.remove(id)),
}

export const adminBanners = {
  list: () => (requireBackend(), supabaseAdminBanners.list()),
  upsert: (b: Parameters<typeof supabaseAdminBanners.upsert>[0], id?: string) =>
    (requireBackend(), supabaseAdminBanners.upsert(b, id)),
  remove: (id: string) => (requireBackend(), supabaseAdminBanners.remove(id)),
  uploadImage: (file: File) => (requireBackend(), supabaseAdminBanners.uploadImage(file)),
}

export const adminAds = {
  list: () => (requireBackend(), supabaseAdminAds.list()),
  create: (a: Parameters<typeof supabaseAdminAds.create>[0]) => (requireBackend(), supabaseAdminAds.create(a)),
  remove: (id: string) => (requireBackend(), supabaseAdminAds.remove(id)),
}

export const adminNotifications = {
  list: () => (requireBackend(), supabaseAdminNotifications.list()),
  create: (n: Parameters<typeof supabaseAdminNotifications.create>[0]) =>
    (requireBackend(), supabaseAdminNotifications.create(n)),
  remove: (id: string) => (requireBackend(), supabaseAdminNotifications.remove(id)),
}

export const adminStats = {
  dashboard: (): Promise<AdminDashboardData> => (requireBackend(), supabaseAdminStats.dashboard()),
}

export const adminAudit = {
  list: () => (requireBackend(), supabaseAdminAudit.list()),
}

export const adminTaxonomy = {
  upsertCategory: (c: Parameters<typeof supabaseAdminTaxonomy.upsertCategory>[0], id?: string) =>
    (requireBackend(), supabaseAdminTaxonomy.upsertCategory(c, id)),
  removeCategory: (id: string) => (requireBackend(), supabaseAdminTaxonomy.removeCategory(id)),
  upsertBrand: (b: Parameters<typeof supabaseAdminTaxonomy.upsertBrand>[0], id?: string) =>
    (requireBackend(), supabaseAdminTaxonomy.upsertBrand(b, id)),
  removeBrand: (id: string) => (requireBackend(), supabaseAdminTaxonomy.removeBrand(id)),
}
