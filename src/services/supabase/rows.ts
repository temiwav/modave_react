import type { Address } from '@/types'

/**
 * Row shapes returned by PostgREST for the tables the frontend reads.
 * These mirror supabase/migrations/* and are replaced by generated types
 * where the column set overlaps — kept explicit so mappers stay honest.
 */

export interface CategoryRow {
  id: string
  slug: string
  name: string
  description: string | null
  image_url: string | null
  sort_order: number
  featured: boolean
  active: boolean
}

export interface BrandRow {
  id: string
  slug: string
  name: string
  logo_url: string | null
  active: boolean
}

export interface ProductRow {
  id: string
  slug: string
  name: string
  description: string
  details: string[]
  price: number
  original_price: number | null
  stock: number
  stock_status: 'in_stock' | 'low_stock' | 'out_of_stock' | 'preorder'
  colors: string[]
  sizes: string[]
  rating: number | null
  review_count: number
  tags: string[]
  sku: string | null
  specifications: Record<string, unknown> | null
  featured: boolean
  thumbnail_url: string | null
  active: boolean
  created_at: string
  categories: { slug: string } | null
  brands: { slug: string; name: string } | null
  product_images: Array<{ url: string; sort_order: number; is_primary: boolean }>
}

export interface SettingsRow {
  store_name: string
  support_email: string
  support_phone: string
  address: string | null
  currency: 'NGN'
  tax_rate: number
  free_delivery_threshold: number
  delivery_fees: { defaultFee?: number; byState?: Record<string, number>; otherStatesFee?: number }
  pickup: {
    enabled?: boolean; locationName?: string; address?: string;
    phone?: string; instructions?: string
  }
  payments: {
    alatpayEnabled?: boolean; bachsEnabled?: boolean; codEnabled?: boolean;
    codAllowedStates?: string[]; codCommitmentPercent?: number; preferredProvider?: string
  }
  social: {
    facebook?: string; instagram?: string; x?: string; tiktok?: string; youtube?: string
  } | null
  contact: {
    businessEmail?: string; whatsapp?: string; supportHours?: string
  } | null
  branding: {
    tagline?: string; description?: string; logoUrl?: string; faviconUrl?: string
  } | null
}

export interface ProfileRow {
  id: string
  full_name: string
  email: string
  phone: string | null
  role: 'customer' | 'manager' | 'content_manager' | 'admin' | 'super_admin'
  status: 'active' | 'suspended'
  created_at: string
}

export interface OrderRow {
  id: string
  order_number: string
  user_id: string | null
  customer_name: string
  customer_email: string
  customer_phone: string | null
  order_status: string
  payment_status: string
  payment_method: string
  payment_reference: string | null
  delivery_method: string
  delivery_estimate: string | null
  shipping_address: Address | null
  subtotal: number
  discount: number
  delivery_fee: number
  tax: number
  total: number
  coupon_code: string | null
  notes: string | null
  admin_notes: string | null
  cod_commitment_fee: number | null
  cod_balance: number | null
  commitment_fee_status: 'pending' | 'paid' | 'waived' | null
  tracking_number: string | null
  carrier_name: string | null
  tracking_url: string | null
  created_at: string
  updated_at: string
  order_items: Array<{
    product_id: string | null
    name: string
    image_url: string | null
    variation: string | null
    unit_price: number
    quantity: number
    line_total: number
  }>
  order_events: Array<{
    event: string
    label: string
    description: string | null
    created_at: string
  }>
}

export interface CouponRow {
  id: string
  code: string
  description: string | null
  discount_type: 'percentage' | 'fixed'
  discount_value: number
  minimum_purchase: number | null
  maximum_discount: number | null
  usage_limit: number | null
  used_count: number
  start_date: string | null
  end_date: string | null
  active: boolean
}

export interface BlogPostRow {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string[]
  image_url: string | null
  author: string
  category: string | null
  read_minutes: number | null
  published_at: string | null
  active: boolean
}

export interface FaqRow {
  id: string
  question: string
  answer: string
  group_name: string | null
  sort_order: number
  active: boolean
}

export interface BannerRow {
  id: string
  title: string
  subtitle: string | null
  image_url: string
  link_url: string | null
  placement: 'hero' | 'promo' | 'category' | 'footer'
  sort_order: number
  active: boolean
}

export interface AdExpenseRow {
  id: string
  campaign: string
  channel: string
  amount: number
  spent_on: string
  notes: string | null
  created_at: string
}

export interface NotificationRow {
  id: string
  user_id: string | null
  title: string
  message: string
  type: 'order' | 'promo' | 'system' | 'wishlist' | 'account'
  audience: 'all' | 'customers' | 'staff'
  sent: boolean
  created_at: string
}

export interface AuditLogRow {
  id: string
  actor_id: string | null
  actor_name: string
  actor_role: string | null
  action: string
  entity: string | null
  entity_id: string | null
  detail: string | null
  created_at: string
}
