import type {
  AdExpense,
  AppNotification,
  AuditLog,
  Banner,
  Coupon,
  DashboardStats,
  StoreSettings,
} from '@/types'
import { orders } from './orders'
import { products } from './products'
import { customers } from './customers'

export const coupons: Coupon[] = [
  { id: 'cp-1', code: 'WELCOME10', description: 'New customer welcome — 10% off first order', discountType: 'percentage', discountValue: 10, minimumPurchase: 20000, usageLimit: 500, usedCount: 187, endDate: '2026-12-31T23:59:59Z', active: true },
  { id: 'cp-2', code: 'DETTY25', description: 'Detty December — 25% off selected lines', discountType: 'percentage', discountValue: 25, minimumPurchase: 50000, maximumDiscount: 30000, usageLimit: 200, usedCount: 94, startDate: '2026-12-01T00:00:00Z', endDate: '2026-12-26T23:59:59Z', active: true },
  { id: 'cp-3', code: 'FREESHIP', description: 'Free standard delivery, no minimum', discountType: 'fixed', discountValue: 3500, minimumPurchase: 0, usedCount: 311, active: true },
  { id: 'cp-4', code: 'BLACKFRIDAY', description: 'Black Friday 2026 — expired', discountType: 'percentage', discountValue: 30, minimumPurchase: 40000, maximumDiscount: 50000, usageLimit: 1000, usedCount: 1000, startDate: '2026-11-24T00:00:00Z', endDate: '2026-11-30T23:59:59Z', active: false },
]

export const banners: Banner[] = [
  { id: 'bn-1', title: 'Flash Sale Madness', subtitle: 'Bikinis & swimsuits — up to 25% off', image: '/images/slider/slider-women1.jpg', linkUrl: '/shop', placement: 'hero', active: true, order: 1 },
  { id: 'bn-2', title: 'Find Your Signature Style', subtitle: 'New-season essentials', image: '/images/slider/slider-women2.jpg', linkUrl: '/shop/women', placement: 'hero', active: true, order: 2 },
  { id: 'bn-3', title: 'The Bag Edit', subtitle: 'Structured shapes for the season', image: '/images/banner/banner-w-text1.jpg', linkUrl: '/shop/bags', placement: 'promo', active: true, order: 1 },
  { id: 'bn-4', title: 'Menswear Refresh', subtitle: 'Tailoring and essentials', image: '/images/banner/banner-w-text2.jpg', linkUrl: '/shop/men', placement: 'promo', active: true, order: 2 },
]

export const adExpenses: AdExpense[] = [
  { id: 'ad-1', campaign: 'Detty December push', channel: 'Instagram Ads', amount: 85000, date: '2026-12-01', notes: 'Story + reel placements' },
  { id: 'ad-2', campaign: 'Bag edit launch', channel: 'TikTok Ads', amount: 60000, date: '2026-11-25', notes: '' },
  { id: 'ad-3', campaign: 'Black Friday', channel: 'Google Ads', amount: 120000, date: '2026-11-20', notes: 'Search + shopping' },
  { id: 'ad-4', campaign: 'Always-on retargeting', channel: 'Meta Ads', amount: 45000, date: '2026-11-15', notes: '' },
  { id: 'ad-5', campaign: 'Influencer seeding', channel: 'Gifting', amount: 150000, date: '2026-11-05', notes: '6 creators, Lagos' },
]

export const adminNotifications: AppNotification[] = [
  { id: 'nt-1', title: 'Detty December is live', message: 'Use code DETTY25 for 25% off selected lines — ends Dec 26.', type: 'promo', audience: 'customers', createdAt: '2026-12-01T09:00:00Z', sent: true },
  { id: 'nt-2', title: 'Order shipped', message: 'Your order MDV-261204-M3NR2 is on the way.', type: 'order', audience: 'customers', createdAt: '2026-12-06T09:10:00Z', sent: true },
  { id: 'nt-3', title: 'Low stock alert', message: 'Structured blazer (Black / M) is below the low-stock threshold.', type: 'system', audience: 'staff', createdAt: '2026-12-06T18:00:00Z', sent: true },
  { id: 'nt-4', title: 'Welcome to Modave', message: 'Thanks for creating an account — enjoy 10% off with WELCOME10.', type: 'account', audience: 'customers', createdAt: '2026-12-05T08:00:00Z', sent: true },
]

export const auditLogs: AuditLog[] = [
  { id: 'al-1', actor: 'Admin User', actorRole: 'admin', action: 'order.status_changed', target: 'MDV-261205-K7QX9', detail: 'shipped → delivered', at: '2026-12-07T10:20:00Z' },
  { id: 'al-2', actor: 'Admin User', actorRole: 'admin', action: 'product.updated', target: 'p-w11', detail: 'Stock 8 → 6', at: '2026-12-06T17:45:00Z' },
  { id: 'al-3', actor: 'Admin User', actorRole: 'admin', action: 'coupon.created', target: 'DETTY25', detail: '25% off, min ₦50,000', at: '2026-12-01T08:30:00Z' },
  { id: 'al-4', actor: 'System', actorRole: 'system', action: 'payment.verified', target: 'MDV_261205K7QX9_1733401200', detail: 'Paystack charge.success', at: '2026-12-05T09:13:00Z' },
  { id: 'al-5', actor: 'Admin User', actorRole: 'admin', action: 'customer.status_changed', target: 'cu-006', detail: 'active → suspended', at: '2026-11-29T15:10:00Z' },
  { id: 'al-6', actor: 'Admin User', actorRole: 'admin', action: 'banner.updated', target: 'bn-3', detail: 'New creative uploaded', at: '2026-11-28T11:00:00Z' },
  { id: 'al-7', actor: 'Admin User', actorRole: 'admin', action: 'settings.updated', target: 'delivery', detail: 'Lagos fee ₦2,500', at: '2026-11-20T14:30:00Z' },
  { id: 'al-8', actor: 'Admin User', actorRole: 'admin', action: 'product.created', target: 'p-k01', detail: 'Limited drop: utility set', at: '2026-12-01T09:15:00Z' },
]

export const storeSettings: StoreSettings = {
  storeName: 'Modave',
  supportEmail: 'hello@modave.example',
  supportPhone: '+234 (0) 000 000 0000',
  address: 'Lagos, Nigeria',
  currency: 'NGN',
  taxRate: 0,
  freeDeliveryThreshold: 50000,
  deliveryFees: {
    defaultFee: 3500,
    byState: { Lagos: 2500, Ogun: 3500, Oyo: 3500, Osun: 3500, Ondo: 3500, Ekiti: 3500, 'FCT (Abuja)': 4000 },
    otherStatesFee: 5000,
  },
  pickup: {
    enabled: true,
    locationName: 'Modave Studio, Lagos',
    address: 'Placeholder address, Lagos',
    phone: '+234 (0) 000 000 0000',
    instructions: 'Bring your order number and a valid ID.',
  },
  payments: {
    paystackEnabled: true,
    bankTransferEnabled: true,
    codEnabled: true,
    codAllowedStates: ['Lagos', 'Ogun', 'FCT (Abuja)'],
    codCommitmentPercent: 25,
    preferredProvider: 'paystack',
  },
  social: { instagram: '#', facebook: '#', x: '#', tiktok: '#' },
}

export function getDashboardStats(): DashboardStats {
  const revenue = orders.filter((o) => ['paid', 'part-paid'].includes(o.paymentStatus)).reduce((s, o) => s + o.total, 0)
  return {
    revenue,
    revenueDelta: 18.4,
    orders: orders.length,
    ordersDelta: 12.1,
    customers: customers.length,
    customersDelta: 6.3,
    products: products.length,
    productsDelta: 2.4,
    salesSeries: [
      { label: 'Mon', value: 148000 }, { label: 'Tue', value: 172500 },
      { label: 'Wed', value: 96000 }, { label: 'Thu', value: 201500 },
      { label: 'Fri', value: 235000 }, { label: 'Sat', value: 312400 },
      { label: 'Sun', value: 186000 },
    ],
    ordersByStatus: [
      { status: 'pending', count: 1 }, { status: 'processing', count: 1 },
      { status: 'shipped', count: 2 }, { status: 'delivered', count: 5 },
      { status: 'refunded', count: 1 },
    ],
    topProducts: [
      { product: 'Structured top-handle bag', sold: 14, revenue: 1330000 },
      { product: 'Ribbed midi dress', sold: 22, revenue: 924000 },
      { product: 'Oversized graphic tee', sold: 41, revenue: 635500 },
      { product: 'Bamboo-handle tote', sold: 7, revenue: 616000 },
      { product: 'Heavyweight crewneck tee', sold: 38, revenue: 551000 },
    ],
    recentOrders: orders.slice(0, 6),
    recentActivity: auditLogs.slice(0, 5),
  }
}
