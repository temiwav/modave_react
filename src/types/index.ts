/**
 * Modave domain types — shared by storefront, admin, mock data and the
 * service layer. Shapes are intentionally close to relational row models so
 * Phase 2 can swap mock services for Supabase/PostgreSQL-backed ones.
 */

export type CategoryId =
  | 'power-stations'
  | 'solar-charging'
  | 'accessories'
  | 'uncategorized'

export interface Category {
  id: CategoryId | string
  name: string
  slug: string
  description?: string
  image?: string
  productCount?: number
  featured?: boolean
  active?: boolean
}

export interface Brand {
  id: string
  name: string
  logo?: string
  productCount?: number
  active?: boolean
}

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'preorder'

/** Structured technical specifications — stored in products.specifications (jsonb). */
export interface ProductSpecifications {
  model?: string
  capacity?: string
  outputPower?: string
  batteryType?: string
  ports?: string[]
  inputs?: string[]
  chargingTime?: string
  weight?: string
  dimensions?: string
  warranty?: string
  accessories?: string[]
  /** Extra free-form spec rows shown in the specs table. */
  other?: Array<{ label: string; value: string }>
}

export type StaffRole = 'customer' | 'manager' | 'content_manager' | 'admin' | 'super_admin'

export interface Product {
  id: string
  name: string
  slug: string
  brand?: string
  brandId?: string
  categoryId: CategoryId | string
  price: number
  originalPrice?: number
  description: string
  details?: string[]
  images: string[]
  thumbnail?: string
  colors?: string[]
  sizes?: string[]
  stock: number
  stockStatus: StockStatus
  rating?: number
  reviewCount?: number
  tags?: Array<'new' | 'best-seller' | 'on-sale' | 'featured' | 'trending'>
  sku?: string
  specifications?: ProductSpecifications
  featured?: boolean
  active?: boolean
  createdAt?: string
}

export interface CartItem {
  productId: string
  quantity: number
  size?: string
  color?: string
}

export interface CartLine {
  product: Product
  quantity: number
  size?: string
  color?: string
  lineTotal: number
}

export type PaymentMethodId = 'alatpay' | 'bachs' | 'cash-on-delivery'

export type DeliveryMethodId = 'standard' | 'express' | 'pickup'

export interface Address {
  id?: string
  label?: string
  fullName: string
  phone: string
  line1: string
  line2?: string
  city: string
  state: string
  postalCode?: string
  country: string
  isDefault?: boolean
}

export interface Customer {
  id: string
  name: string
  email: string
  phone?: string
  status: 'active' | 'suspended'
  role?: StaffRole
  orderCount?: number
  totalSpent?: number
  createdAt?: string
  lastOrderAt?: string
  address?: Address
}

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'

export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'part-paid'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'refunded'
  | 'expired'

export interface OrderItem {
  productId: string
  name: string
  image?: string
  variation?: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface OrderTimelineEntry {
  event: string
  label: string
  description?: string | null
  at: string
}

export interface Order {
  id: string
  orderNumber: string
  userId?: string
  customer: { name: string; email: string; phone?: string }
  items: OrderItem[]
  subtotal: number
  discount: number
  deliveryFee: number
  tax: number
  total: number
  paymentMethod: PaymentMethodId | string
  paymentStatus: PaymentStatus
  paymentReference?: string
  orderStatus: OrderStatus
  deliveryMethod?: DeliveryMethodId | string
  deliveryEstimate?: string
  shippingAddress?: Address
  couponCode?: string
  notes?: string
  adminNotes?: string
  trackingNumber?: string
  carrierName?: string
  trackingUrl?: string
  codCommitmentFee?: number
  codBalance?: number
  commitmentFeeStatus?: 'pending' | 'paid' | 'waived'
  timeline?: OrderTimelineEntry[]
  createdAt: string
  updatedAt?: string
}

export interface Coupon {
  id: string
  code: string
  description?: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  minimumPurchase?: number
  maximumDiscount?: number
  usageLimit?: number
  usedCount?: number
  startDate?: string
  endDate?: string
  active: boolean
}

export interface Banner {
  id: string
  title: string
  subtitle?: string
  image: string
  linkUrl?: string
  placement: 'hero' | 'promo' | 'category' | 'footer'
  active: boolean
  order?: number
}

export interface AdExpense {
  id: string
  campaign: string
  channel: string
  amount: number
  date: string
  notes?: string
}

export interface AppNotification {
  id: string
  title: string
  message: string
  type: 'order' | 'promo' | 'system' | 'wishlist' | 'account'
  audience: 'all' | 'customers' | 'staff'
  createdAt: string
  sent?: boolean
  read?: boolean
}

export interface AuditLog {
  id: string
  actor: string
  actorRole?: string
  action: string
  target?: string
  detail?: string
  at: string
}

export interface Review {
  id: string
  productId: string
  author: string
  rating: number
  title?: string
  comment: string
  date: string
}

export interface BlogPost {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string[]
  image: string
  author: string
  category: string
  date: string
  readMinutes?: number
}

export interface FaqItem {
  question: string
  answer: string
  group?: string
}

export interface StoreSettings {
  storeName: string
  supportEmail: string
  supportPhone: string
  address?: string
  currency: 'NGN'
  taxRate: number
  freeDeliveryThreshold?: number
  deliveryFees: {
    defaultFee: number
    byState: Record<string, number>
    otherStatesFee: number
  }
  pickup: {
    enabled: boolean
    locationName: string
    address: string
    phone: string
    instructions?: string
  }
  payments: {
    alatpayEnabled: boolean
    bachsEnabled: boolean
    codEnabled: boolean
    codAllowedStates: string[]
    codCommitmentPercent: number
    preferredProvider: 'alatpay' | 'bachs'
  }
  social?: {
    facebook?: string
    instagram?: string
    x?: string
    tiktok?: string
    youtube?: string
  }
  contact?: {
    businessEmail?: string
    whatsapp?: string
    supportHours?: string
  }
  branding?: {
    tagline?: string
    description?: string
    logoUrl?: string
    faviconUrl?: string
  }
}

export interface DashboardStats {
  revenue: number
  revenueDelta: number
  orders: number
  ordersDelta: number
  customers: number
  customersDelta: number
  products: number
  productsDelta: number
  salesSeries: Array<{ label: string; value: number }>
  ordersByStatus: Array<{ status: OrderStatus; count: number }>
  topProducts: Array<{ product: string; sold: number; revenue: number }>
  recentOrders: Order[]
  recentActivity: AuditLog[]
}
