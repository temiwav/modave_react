import { supabase } from '@/lib/supabase'
import type { Database, Json } from '@/types/database.types'
import type {
  Brand,
  Category,
  Product,
  ProductSpecifications,
  StaffRole,
  StockStatus,
} from '@/types'
import { toBrand, toCategory, toCustomer, toOrder, toProduct } from './mappers'
import type {
  AdExpenseRow,
  AuditLogRow,
  BannerRow,
  BrandRow,
  CategoryRow,
  CouponRow,
  NotificationRow,
  OrderRow,
  ProductRow,
  ProfileRow,
} from './rows'

const PRODUCT_SELECT =
  '*, categories!products_category_id_fkey(slug), brands!products_brand_id_fkey(slug,name), product_images(url,sort_order,is_primary)'

export interface Taxonomy {
  categories: Array<Category & { uuid: string }>
  brands: Array<Brand & { uuid: string }>
  /** product counts keyed by category slug and brand slug */
  productCounts: Record<string, number>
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

export type OutboundWebhookEventType =
  | 'order_confirmation'
  | 'payment_successful'
  | 'payment_failed'
  | 'order_processing'
  | 'order_shipped'
  | 'order_delivered'
  | 'order_cancelled'
  | 'cod_commitment_paid'

export interface OutboundWebhookDestination {
  eventType: OutboundWebhookEventType
  configured: boolean
  enabled: boolean
  maskedUrl: string | null
  updatedAt: string | null
}

export interface OutboundWebhookDelivery {
  id: string
  event_type: OutboundWebhookEventType
  dedupe_key: string
  order_id: string
  order_number: string
  payment_transaction_id: string | null
  payment_reference: string | null
  payload: Record<string, unknown>
  status: 'pending' | 'processing' | 'delivered' | 'failed' | 'dead_letter'
  attempt_count: number
  last_attempt_at: string | null
  next_attempt_at: string | null
  delivered_at: string | null
  http_status: number | null
  response_summary: string | null
  last_error: string | null
  created_at: string
  updated_at: string
}

export interface OutboundWebhookTestResult {
  delivered: boolean
  httpStatus: number | null
  response: string | null
  error: string | null
  durationMs: number
}

export interface MissingPaymentEmail {
  paymentId: string
  orderId: string | null
  orderNumber: string
  customerName: string
  customerEmail: string
  orderDate: string
  orderTotal: number
  paymentKind: string
  paymentStatus: string
  amountReceived: number
  amountRemaining: number
  emailStatus: string
  paidAt: string
}

export interface TransactionalEmailDelivery {
  id: string
  order_id: string
  order_number: string
  customer_email: string
  email_type: string
  status: 'pending' | 'queued' | 'sending' | 'sent' | 'delivered' | 'delivery_delayed' | 'bounced' | 'complained' | 'failed' | 'skipped'
  resend_message_id: string | null
  attempt_count: number
  last_error: string | null
  sent_at: string | null
  created_at: string
  parent_delivery_id: string | null
  manual_resend_by_name: string | null
  manual_resend_at: string | null
  orders?: { customer_name: string; created_at: string } | null
}

export interface TransactionalEmailResult {
  action: 'sent' | 'skipped' | 'failed'
  deliveryId?: string
  messageId?: string
  reason?: string
  status?: number
}

export interface ResendConfigState {
  configured: Record<string, ProviderSecretInfo>
  settings: Record<string, string>
  defaults: Record<string, string>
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
    const [{ data: cats, error: ce }, { data: brs, error: be }, { data: prods, error: pe }] = await Promise.all([
      supabase().from('categories').select('*').order('sort_order'),
      supabase().from('brands').select('*').order('name'),
      supabase()
        .from('products')
        .select('categories!products_category_id_fkey(slug), brands!products_brand_id_fkey(slug)'),
    ])
    if (ce) throw ce
    if (be) throw be
    if (pe) throw pe
    const productCounts: Record<string, number> = {}
    for (const p of prods ?? []) {
      const cSlug = (p as { categories?: { slug: string } | null }).categories?.slug
      const bSlug = (p as { brands?: { slug: string } | null }).brands?.slug
      if (cSlug) productCounts[cSlug] = (productCounts[cSlug] ?? 0) + 1
      if (bSlug) productCounts[bSlug] = (productCounts[bSlug] ?? 0) + 1
    }
    return {
      categories: (cats as CategoryRow[]).map((r) => ({ ...toCategory(r), uuid: r.id })),
      brands: (brs as BrandRow[]).map((r) => ({ ...toBrand(r), uuid: r.id })),
      productCounts,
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

export const supabaseOutboundWebhookService = {
  listDestinations: () =>
    invoke<{ destinations: OutboundWebhookDestination[] }>('manage-outbound-webhooks', {
      action: 'list_destinations',
    }),
  setDestination: (eventType: OutboundWebhookEventType, url: string) =>
    invoke('manage-outbound-webhooks', { action: 'set_destination', eventType, url }),
  setEnabled: (eventType: OutboundWebhookEventType, enabled: boolean) =>
    invoke('manage-outbound-webhooks', { action: 'set_enabled', eventType, enabled }),
  clearDestination: (eventType: OutboundWebhookEventType) =>
    invoke('manage-outbound-webhooks', { action: 'clear_destination', eventType }),
  test: (eventType: OutboundWebhookEventType) =>
    invoke<OutboundWebhookTestResult>('manage-outbound-webhooks', { action: 'test', eventType }),
  listEvents: (limit = 25) =>
    invoke<{ events: OutboundWebhookDelivery[] }>('manage-outbound-webhooks', {
      action: 'list_events',
      limit,
    }),
  retry: (eventType: OutboundWebhookEventType, eventId: string) =>
    invoke('manage-outbound-webhooks', { action: 'retry_event', eventType, eventId }),
  dispatch: () =>
    invoke<{ claimed: number; delivered: number; failed: number; deadLetter: number }>(
      'manage-outbound-webhooks',
      { action: 'dispatch' },
    ),
}

export const supabaseResendConfigService = {
  get: () => invoke<ResendConfigState>('manage-resend-config', { action: 'get' }),
  save: (values: Record<string, string>) =>
    invoke('manage-resend-config', { action: 'save', values }),
  test: () =>
    invoke<{ connected: boolean; reason: string }>('manage-resend-config', { action: 'test' }),
}

export const supabaseTransactionalEmailService = {
  list: () =>
    invoke<{ missing: MissingPaymentEmail[]; deliveries: TransactionalEmailDelivery[] }>(
      'manage-transactional-emails',
      { action: 'list' },
    ),
  send: (paymentId: string) =>
    invoke<{ result: TransactionalEmailResult }>('manage-transactional-emails', {
      action: 'send_payment',
      paymentId,
    }),
  retry: (deliveryId: string) =>
    invoke<{ result: TransactionalEmailResult }>('manage-transactional-emails', {
      action: 'retry_delivery',
      deliveryId,
    }),
  sendMissing: (limit = 10) =>
    invoke<{
      processed: number
      sent: number
      skipped: number
      failed: number
      results: Array<{ orderNumber: string; customerEmail: string; paymentId: string; result: TransactionalEmailResult }>
    }>('manage-transactional-emails', { action: 'send_missing', limit }),
  resend: (deliveryId: string) =>
    invoke<{ result: TransactionalEmailResult }>('manage-transactional-emails', {
      action: 'resend_delivery',
      deliveryId,
    }),
  resendSelected: (deliveryIds: string[]) =>
    invoke<{
      processed: number
      sent: number
      skipped: number
      failed: number
      results: Array<{ deliveryId: string; result: TransactionalEmailResult }>
    }>('manage-transactional-emails', { action: 'resend_deliveries', deliveryIds }),
}

/* ============================ Ops modules ==================================
 * Real-data admin services for the remaining modules — orders, customers,
 * coupons, banners, ads, notifications, dashboard stats, audit log.
 * All reads/writes go through RLS; order status transitions go through the
 * update-order-status Edge Function so the server-side transition map,
 * stock restoration and audit journal always run.
 * ========================================================================== */

import type {
  AdExpense,
  AppNotification,
  AuditLog,
  Banner,
  Coupon,
  Customer,
  Order,
  OrderStatus,
} from '@/types'

const ORDER_SELECT = '*, order_items(*), order_events(*)'

export const supabaseAdminOrders = {
  async list(): Promise<Order[]> {
    const { data, error } = await supabase()
      .from('orders')
      .select(ORDER_SELECT)
      .order('created_at', { ascending: false })
      .limit(300)
    if (error) throw error
    return (data as OrderRow[]).map(toOrder)
  },

  async get(id: string): Promise<Order | undefined> {
    const { data, error } = await supabase()
      .from('orders')
      .select(ORDER_SELECT)
      .eq('id', id)
      .maybeSingle()
    if (error) throw error
    return data ? toOrder(data as OrderRow) : undefined
  },

  /** Status transition — Edge Function → update_order_status RPC. */
  async transition(id: string, status: OrderStatus, detail?: string) {
    return invoke('update-order-status', { orderId: id, status, detail })
  },

  /**
   * Fulfilment fields — direct row update. The protect_order_fields trigger
   * allows tracking/carrier/estimate/notes/address changes for staff but
   * blocks financial, payment and status fields.
   */
  async updateFulfilment(
    id: string,
    patch: {
      trackingNumber?: string | null
      carrierName?: string | null
      trackingUrl?: string | null
      deliveryEstimate?: string | null
      adminNotes?: string | null
    },
  ) {
    const row: Database['public']['Tables']['orders']['Update'] = {}
    if (patch.trackingNumber !== undefined) row.tracking_number = patch.trackingNumber
    if (patch.carrierName !== undefined) row.carrier_name = patch.carrierName
    if (patch.trackingUrl !== undefined) row.tracking_url = patch.trackingUrl
    if (patch.deliveryEstimate !== undefined) row.delivery_estimate = patch.deliveryEstimate
    if (patch.adminNotes !== undefined) row.admin_notes = patch.adminNotes
    const { error } = await supabase().from('orders').update(row).eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not update the order.') }
    return { ok: true }
  },
}

export interface AdminCustomer extends Customer {
  orderCount: number
  totalSpent: number
  lastOrderAt?: string
}

export const supabaseAdminCustomers = {
  async list(): Promise<AdminCustomer[]> {
    const [{ data: profiles, error: pe }, { data: orders, error: oe }] = await Promise.all([
      supabase()
        .from('profiles')
        .select('*')
        .eq('role', 'customer')
        .order('created_at', { ascending: false })
        .limit(500),
      supabase()
        .from('orders')
        .select('user_id, total, payment_status, created_at')
        .limit(2000),
    ])
    if (pe) throw pe
    if (oe) throw oe
    const stats = new Map<string, { count: number; spent: number; last: string }>()
    for (const o of orders ?? []) {
      if (!o.user_id) continue
      const s = stats.get(o.user_id) ?? { count: 0, spent: 0, last: '' }
      s.count += 1
      if (o.payment_status === 'paid' || o.payment_status === 'part-paid') s.spent += o.total
      if (o.created_at > s.last) s.last = o.created_at
      stats.set(o.user_id, s)
    }
    return (profiles as ProfileRow[]).map((p) => {
      const s = stats.get(p.id)
      return {
        ...toCustomer(p),
        orderCount: s?.count ?? 0,
        totalSpent: s?.spent ?? 0,
        lastOrderAt: s?.last || undefined,
      }
    })
  },

  async listOrders(userId: string): Promise<Order[]> {
    const { data, error } = await supabase()
      .from('orders')
      .select(ORDER_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) throw error
    return (data as OrderRow[]).map(toOrder)
  },

  /** Suspend/reactivate — manage-staff Edge Function (ops roles, customers only). */
  async setStatus(userId: string, status: 'active' | 'suspended') {
    return invoke('manage-staff', { action: 'set_status', userId, status })
  },
}

/* ---------- coupons / banners / ads / notifications ---------- */

const toCoupon = (r: CouponRow): Coupon => ({
  id: r.id,
  code: r.code,
  description: r.description ?? undefined,
  discountType: r.discount_type,
  discountValue: r.discount_value,
  minimumPurchase: r.minimum_purchase ?? undefined,
  maximumDiscount: r.maximum_discount ?? undefined,
  usageLimit: r.usage_limit ?? undefined,
  usedCount: r.used_count,
  startDate: r.start_date ?? undefined,
  endDate: r.end_date ?? undefined,
  active: r.active,
})

const toBanner = (r: BannerRow): Banner => ({
  id: r.id,
  title: r.title,
  subtitle: r.subtitle ?? undefined,
  image: r.image_url,
  linkUrl: r.link_url ?? undefined,
  placement: r.placement,
  order: r.sort_order,
  active: r.active,
})

export const supabaseAdminCoupons = {
  async list(): Promise<Coupon[]> {
    const { data, error } = await supabase()
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data as CouponRow[]).map(toCoupon)
  },
  async upsert(c: Partial<Coupon> & Pick<Coupon, 'code' | 'discountType' | 'discountValue'>, id?: string) {
    const row = {
      code: c.code,
      description: c.description ?? null,
      discount_type: c.discountType,
      discount_value: c.discountValue,
      minimum_purchase: c.minimumPurchase ?? null,
      maximum_discount: c.maximumDiscount ?? null,
      usage_limit: c.usageLimit ?? null,
      start_date: c.startDate ?? null,
      end_date: c.endDate ?? null,
      active: c.active ?? true,
    }
    const q = id
      ? supabase().from('coupons').update(row).eq('id', id)
      : supabase().from('coupons').insert(row)
    const { error } = await q
    if (error) return { ok: false, reason: errReason(error, 'Could not save the coupon.') }
    return { ok: true }
  },
  async remove(id: string) {
    const { error } = await supabase().from('coupons').delete().eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not delete the coupon.') }
    return { ok: true }
  },
}

export const supabaseAdminBanners = {
  async list(): Promise<Banner[]> {
    const { data, error } = await supabase()
      .from('banners')
      .select('*')
      .order('sort_order')
    if (error) throw error
    return (data as BannerRow[]).map(toBanner)
  },
  async upsert(
    b: Partial<Banner> & Pick<Banner, 'title' | 'image' | 'placement'>,
    id?: string,
  ) {
    const row = {
      title: b.title,
      subtitle: b.subtitle ?? null,
      image_url: b.image,
      link_url: b.linkUrl ?? null,
      placement: b.placement,
      sort_order: b.order ?? 0,
      active: b.active ?? true,
    }
    const q = id
      ? supabase().from('banners').update(row).eq('id', id)
      : supabase().from('banners').insert(row)
    const { error } = await q
    if (error) return { ok: false, reason: errReason(error, 'Could not save the banner.') }
    return { ok: true }
  },
  async remove(id: string) {
    const { error } = await supabase().from('banners').delete().eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not delete the banner.') }
    return { ok: true }
  },
  async uploadImage(file: File): Promise<{ ok: boolean; url?: string; reason?: string }> {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
    const path = `banners/${crypto.randomUUID()}.${ext}`
    const { error } = await supabase().storage.from('media').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    })
    if (error) return { ok: false, reason: errReason(error, 'Image upload failed.') }
    const { data: pub } = supabase().storage.from('media').getPublicUrl(path)
    return { ok: true, url: pub.publicUrl }
  },
}

export const supabaseAdminAds = {
  async list(): Promise<AdExpense[]> {
    const { data, error } = await supabase()
      .from('ad_expenses')
      .select('*')
      .order('spent_on', { ascending: false })
      .limit(300)
    if (error) throw error
    return (data as AdExpenseRow[]).map((r) => ({
      id: r.id,
      campaign: r.campaign,
      channel: r.channel,
      amount: r.amount,
      date: r.spent_on,
      notes: r.notes ?? undefined,
    }))
  },
  async create(a: { campaign: string; channel: string; amount: number; date: string; notes?: string }) {
    const { error } = await supabase().from('ad_expenses').insert({
      campaign: a.campaign,
      channel: a.channel,
      amount: a.amount,
      spent_on: a.date || new Date().toISOString().slice(0, 10),
      notes: a.notes ?? null,
    })
    if (error) return { ok: false, reason: errReason(error, 'Could not log the expense.') }
    return { ok: true }
  },
  async remove(id: string) {
    const { error } = await supabase().from('ad_expenses').delete().eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not remove the expense.') }
    return { ok: true }
  },
}

export const supabaseAdminNotifications = {
  async list(): Promise<AppNotification[]> {
    const { data, error } = await supabase()
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) throw error
    return (data as NotificationRow[]).map((r) => ({
      id: r.id,
      title: r.title,
      message: r.message,
      type: r.type,
      audience: r.audience,
      sent: r.sent,
      createdAt: r.created_at,
    }))
  },
  /** Broadcast/audience notifications are stored with user_id = null. */
  async create(n: { title: string; message: string; type: AppNotification['type']; audience: AppNotification['audience'] }) {
    const { error } = await supabase().from('notifications').insert({
      title: n.title,
      message: n.message,
      type: n.type,
      audience: n.audience,
      user_id: null,
      sent: true,
    })
    if (error) return { ok: false, reason: errReason(error, 'Could not send the notification.') }
    return { ok: true }
  },
  async remove(id: string) {
    const { error } = await supabase().from('notifications').delete().eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not delete the notification.') }
    return { ok: true }
  },
}

/* ---------- dashboard stats + audit ---------- */

export interface AdminDashboardData {
  revenue: number
  revenueDelta: number | null
  orders: number
  pendingOrders: number
  customers: number
  products: number
  salesSeries: Array<{ label: string; value: number }>
  ordersByStatus: Array<{ status: OrderStatus; count: number }>
  topProducts: Array<{ product: string; sold: number; revenue: number }>
  recentOrders: Order[]
  recentActivity: AuditLog[]
}

const PAID_STATUSES = new Set(['paid', 'part-paid'])

export const supabaseAdminStats = {
  async dashboard(): Promise<AdminDashboardData> {
    const [ordersRes, itemsRes, custRes, prodRes, auditRes] = await Promise.all([
      supabase()
        .from('orders')
        .select('id, order_status, payment_status, total, created_at')
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase()
        .from('order_items')
        .select('name, quantity, line_total, orders!inner(order_status)')
        .limit(2000),
      supabase().from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer'),
      supabase().from('products').select('id', { count: 'exact', head: true }),
      // Audit log is admin-only — managers get a denied result we tolerate.
      supabase()
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5),
    ])
    if (ordersRes.error) throw ordersRes.error
    if (itemsRes.error) throw itemsRes.error
    if (custRes.error) throw custRes.error
    if (prodRes.error) throw prodRes.error

    const rows = ordersRes.data ?? []
    const revenue = rows
      .filter((o) => PAID_STATUSES.has(o.payment_status))
      .reduce((s, o) => s + o.total, 0)

    // Week-over-week revenue delta (real, computed — null when no baseline).
    const weekMs = 7 * 24 * 60 * 60 * 1000
    const now = Date.now()
    const thisWeek = rows
      .filter((o) => PAID_STATUSES.has(o.payment_status) && now - new Date(o.created_at).getTime() < weekMs)
      .reduce((s, o) => s + o.total, 0)
    const lastWeek = rows
      .filter((o) => {
        const t = new Date(o.created_at).getTime()
        return PAID_STATUSES.has(o.payment_status) && t <= now - weekMs && now - t < 2 * weekMs
      })
      .reduce((s, o) => s + o.total, 0)
    const revenueDelta = lastWeek > 0 ? Math.round(((thisWeek - lastWeek) / lastWeek) * 1000) / 10 : null

    // Last-7-days sales series from real timestamps.
    const dayMs = 24 * 60 * 60 * 1000
    const salesSeries = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(now - (6 - i) * dayMs)
      const key = day.toISOString().slice(0, 10)
      const label = day.toLocaleDateString('en-NG', { weekday: 'short' })
      const value = rows
        .filter((o) => o.created_at.slice(0, 10) === key && PAID_STATUSES.has(o.payment_status))
        .reduce((s, o) => s + o.total, 0)
      return { label, value }
    })

    const statusOrder: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']
    const ordersByStatus = statusOrder
      .map((status) => ({ status, count: rows.filter((o) => o.order_status === status).length }))
      .filter((s) => s.count > 0)

    const top = new Map<string, { sold: number; revenue: number }>()
    for (const i of (itemsRes.data ?? []) as Array<{
      name: string; quantity: number; line_total: number; orders: { order_status: string }
    }>) {
      if (i.orders.order_status === 'cancelled') continue
      const t = top.get(i.name) ?? { sold: 0, revenue: 0 }
      t.sold += i.quantity
      t.revenue += i.line_total
      top.set(i.name, t)
    }
    const topProducts = [...top.entries()]
      .map(([product, v]) => ({ product, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)

    const { data: recent } = await supabase()
      .from('orders')
      .select(ORDER_SELECT)
      .order('created_at', { ascending: false })
      .limit(6)
    const recentOrders = ((recent ?? []) as OrderRow[]).map(toOrder)

    const recentActivity = auditRes.error
      ? []
      : ((auditRes.data ?? []) as AuditLogRow[]).map(toAuditLog)

    return {
      revenue,
      revenueDelta,
      orders: rows.length,
      pendingOrders: rows.filter((o) => o.order_status === 'pending').length,
      customers: custRes.count ?? 0,
      products: prodRes.count ?? 0,
      salesSeries,
      ordersByStatus,
      topProducts,
      recentOrders,
      recentActivity,
    }
  },
}

const toAuditLog = (r: AuditLogRow): AuditLog => ({
  id: r.id,
  actor: r.actor_name,
  actorRole: r.actor_role ?? undefined,
  action: r.action,
  target: r.entity_id ?? undefined,
  detail: r.detail ?? undefined,
  at: r.created_at,
})

export const supabaseAdminAudit = {
  async list(): Promise<AuditLog[]> {
    const { data, error } = await supabase()
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300)
    if (error) throw error
    return (data as AuditLogRow[]).map(toAuditLog)
  },
}

/* ---------- taxonomy (categories + brands) ---------- */

export const supabaseAdminTaxonomy = {
  async upsertCategory(c: { name: string; slug?: string; description?: string; featured?: boolean; active?: boolean }, id?: string) {
    const row = {
      name: c.name,
      slug: c.slug || slugify(c.name),
      description: c.description ?? null,
      featured: c.featured ?? false,
      active: c.active ?? true,
    }
    const q = id
      ? supabase().from('categories').update(row).eq('id', id)
      : supabase().from('categories').insert(row)
    const { error } = await q
    if (error) return { ok: false, reason: errReason(error, 'Could not save the category.') }
    return { ok: true }
  },
  async removeCategory(id: string) {
    // Products keep their row — category_id goes null via on delete set null.
    const { error } = await supabase().from('categories').delete().eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not delete the category.') }
    return { ok: true }
  },
  async upsertBrand(b: { name: string; slug?: string; logo?: string; active?: boolean }, id?: string) {
    const row = {
      name: b.name,
      slug: b.slug || slugify(b.name),
      logo_url: b.logo ?? null,
      active: b.active ?? true,
    }
    const q = id
      ? supabase().from('brands').update(row).eq('id', id)
      : supabase().from('brands').insert(row)
    const { error } = await q
    if (error) return { ok: false, reason: errReason(error, 'Could not save the brand.') }
    return { ok: true }
  },
  async removeBrand(id: string) {
    const { error } = await supabase().from('brands').delete().eq('id', id)
    if (error) return { ok: false, reason: errReason(error, 'Could not delete the brand.') }
    return { ok: true }
  },
}
