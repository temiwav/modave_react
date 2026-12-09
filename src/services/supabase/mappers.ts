import type { Brand, Category, Customer, Order, Product, StoreSettings } from '@/types'
import type { BrandRow, CategoryRow, OrderRow, ProductRow, ProfileRow, SettingsRow } from './rows'

/** DB row → domain mappers. Services stay the only boundary — pages never see snake_case. */

export const toCategory = (r: CategoryRow): Category => ({
  id: r.slug,
  slug: r.slug,
  name: r.name,
  description: r.description ?? undefined,
  image: r.image_url ?? undefined,
  featured: r.featured,
  active: r.active,
})

export const toBrand = (r: BrandRow): Brand => ({
  id: r.slug,
  name: r.name,
  logo: r.logo_url ?? undefined,
  active: r.active,
})

export const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  description: r.description,
  details: r.details ?? [],
  brand: r.brands?.name,
  brandId: r.brands?.slug,
  categoryId: r.categories?.slug ?? 'uncategorized',
  price: r.price,
  originalPrice: r.original_price ?? undefined,
  stock: r.stock,
  stockStatus: r.stock_status,
  colors: r.colors ?? [],
  sizes: r.sizes ?? [],
  rating: r.rating ?? undefined,
  reviewCount: r.review_count,
  tags: (r.tags ?? []) as Product['tags'],
  sku: r.sku ?? undefined,
  specifications: (r.specifications ?? undefined) as Product['specifications'],
  featured: r.featured,
  thumbnail: r.thumbnail_url ?? undefined,
  images: (r.product_images ?? [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((i) => i.url),
  active: r.active,
  createdAt: r.created_at,
})

export const toCustomer = (r: ProfileRow, email?: string): Customer => ({
  id: r.id,
  name: r.full_name || (email ?? r.email).split('@')[0] || 'Customer',
  email: email ?? r.email,
  phone: r.phone ?? undefined,
  status: r.status,
  role: r.role,
  createdAt: r.created_at,
})

export const toStoreSettings = (r: SettingsRow): StoreSettings => ({
  storeName: r.store_name,
  supportEmail: r.support_email,
  supportPhone: r.support_phone,
  address: r.address ?? undefined,
  currency: r.currency,
  taxRate: Number(r.tax_rate),
  freeDeliveryThreshold: r.free_delivery_threshold,
  deliveryFees: {
    defaultFee: r.delivery_fees?.defaultFee ?? 3500,
    byState: r.delivery_fees?.byState ?? {},
    otherStatesFee: r.delivery_fees?.otherStatesFee ?? 5000,
  },
  pickup: {
    enabled: r.pickup?.enabled ?? false,
    locationName: r.pickup?.locationName ?? '',
    address: r.pickup?.address ?? '',
    phone: r.pickup?.phone ?? '',
    instructions: r.pickup?.instructions,
  },
  payments: {
    alatpayEnabled: r.payments?.alatpayEnabled ?? true,
    bachsEnabled: r.payments?.bachsEnabled ?? true,
    codEnabled: r.payments?.codEnabled ?? false,
    codAllowedStates: r.payments?.codAllowedStates ?? [],
    codCommitmentPercent: r.payments?.codCommitmentPercent ?? 25,
    preferredProvider: r.payments?.preferredProvider === 'bachs' ? 'bachs' : 'alatpay',
  },
  social: r.social ?? undefined,
  contact: {
    businessEmail: r.contact?.businessEmail,
    whatsapp: r.contact?.whatsapp,
    supportHours: r.contact?.supportHours,
  },
  branding: {
    tagline: r.branding?.tagline,
    description: r.branding?.description,
    logoUrl: r.branding?.logoUrl,
    faviconUrl: r.branding?.faviconUrl,
  },
})

export const toOrder = (r: OrderRow): Order => ({
  id: r.id,
  orderNumber: r.order_number,
  userId: r.user_id ?? undefined,
  customer: {
    name: r.customer_name,
    email: r.customer_email,
    phone: r.customer_phone ?? undefined,
  },
  items: (r.order_items ?? []).map((i) => ({
    productId: i.product_id ?? '',
    name: i.name,
    image: i.image_url ?? undefined,
    variation: i.variation ?? undefined,
    unitPrice: i.unit_price,
    quantity: i.quantity,
    lineTotal: i.line_total,
  })),
  subtotal: r.subtotal,
  discount: r.discount,
  deliveryFee: r.delivery_fee,
  tax: r.tax,
  total: r.total,
  paymentMethod: r.payment_method,
  paymentStatus: r.payment_status as Order['paymentStatus'],
  paymentReference: r.payment_reference ?? undefined,
  orderStatus: r.order_status as Order['orderStatus'],
  deliveryMethod: r.delivery_method,
  deliveryEstimate: r.delivery_estimate ?? undefined,
  shippingAddress: r.shipping_address ?? undefined,
  couponCode: r.coupon_code ?? undefined,
  notes: r.notes ?? undefined,
  adminNotes: r.admin_notes ?? undefined,
  trackingNumber: r.tracking_number ?? undefined,
  carrierName: r.carrier_name ?? undefined,
  trackingUrl: r.tracking_url ?? undefined,
  codCommitmentFee: r.cod_commitment_fee ?? undefined,
  codBalance: r.cod_balance ?? undefined,
  commitmentFeeStatus: r.commitment_fee_status ?? undefined,
  timeline: (r.order_events ?? [])
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((e) => ({ event: e.event, label: e.label, description: e.description, at: e.created_at })),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})
