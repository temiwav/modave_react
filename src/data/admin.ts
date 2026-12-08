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
  { id: 'cp-3', code: 'FREESHIP', description: 'Free standard delivery, no minimum', discountType: 'fixed', discountValue: 3500, minimumPurchase: 0, usedCount: 311, active: true },
]

export const banners: Banner[] = [
  { id: 'bn-1', title: 'Reliable backup power', subtitle: 'Portable power stations for home, office and travel', image: '/images/products/hithium-heroee-light-1-portable-power-station.jpeg', linkUrl: '/shop/power-stations', placement: 'hero', active: true, order: 1 },
  { id: 'bn-2', title: 'Go solar', subtitle: 'Panels and charging gear for off-grid power', image: '/images/products/ratel-base-external-solar-panel.jpeg', linkUrl: '/shop/solar-charging', placement: 'hero', active: true, order: 2 },
  { id: 'bn-3', title: 'Under ₦100k', subtitle: 'Entry-level backup for phones, routers and laptops', image: '/images/products/itel-energy-power-go-standard-edition.jpeg', linkUrl: '/shop', placement: 'promo', active: true, order: 1 },
  { id: 'bn-4', title: 'Complete your setup', subtitle: 'Inverter sockets, lighting and accessories', image: '/images/products/ratel-power-inverter-socket-rpi-500.jpeg', linkUrl: '/shop/accessories', placement: 'promo', active: true, order: 2 },
]

export const adExpenses: AdExpense[] = [
  { id: 'ad-1', campaign: 'Power stations launch', channel: 'Instagram Ads', amount: 85000, date: '2026-12-08', notes: 'Story + reel placements' },
  { id: 'ad-2', campaign: 'Solar accessories push', channel: 'Google Ads', amount: 60000, date: '2026-12-08', notes: 'Search campaigns' },
]

export const adminNotifications: AppNotification[] = [
  { id: 'nt-2', title: 'Order shipped', message: 'Your order MDV-261204-M3NR2 is on the way.', type: 'order', audience: 'customers', createdAt: '2026-12-06T09:10:00Z', sent: true },
  { id: 'nt-4', title: 'Welcome to Modave', message: 'Thanks for creating an account — enjoy 10% off with WELCOME10.', type: 'account', audience: 'customers', createdAt: '2026-12-05T08:00:00Z', sent: true },
]

export const auditLogs: AuditLog[] = [
  { id: 'al-1', actor: 'Admin User', actorRole: 'admin', action: 'order.status_changed', target: 'MDV-261205-K7QX9', detail: 'shipped → delivered', at: '2026-12-07T10:20:00Z' },
  { id: 'al-2', actor: 'Admin User', actorRole: 'admin', action: 'product.updated', target: 'p-w11', detail: 'Stock 8 → 6', at: '2026-12-06T17:45:00Z' },
  { id: 'al-3', actor: 'Admin User', actorRole: 'admin', action: 'coupon.created', target: 'DETTY25', detail: '25% off, min ₦50,000', at: '2026-12-01T08:30:00Z' },
  { id: 'al-4', actor: 'System', actorRole: 'system', action: 'payment.verified', target: 'MDV_261205K7QX9_1733401200', detail: 'ALATPay transaction verified', at: '2026-12-05T09:13:00Z' },
  { id: 'al-5', actor: 'Admin User', actorRole: 'admin', action: 'customer.status_changed', target: 'cu-006', detail: 'active → suspended', at: '2026-11-29T15:10:00Z' },
  { id: 'al-6', actor: 'Admin User', actorRole: 'admin', action: 'banner.updated', target: 'bn-3', detail: 'New creative uploaded', at: '2026-11-28T11:00:00Z' },
  { id: 'al-7', actor: 'Admin User', actorRole: 'admin', action: 'settings.updated', target: 'delivery', detail: 'Lagos fee ₦2,500', at: '2026-11-20T14:30:00Z' },
  { id: 'al-8', actor: 'Admin User', actorRole: 'admin', action: 'product.created', target: 'p-k01', detail: 'Limited drop: utility set', at: '2026-12-01T09:15:00Z' },
]

export const storeSettings: StoreSettings = {
  storeName: 'Modave',
  supportEmail: 'hello@modave.shop',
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
    locationName: 'Modave, Lagos',
    address: 'Placeholder address, Lagos',
    phone: '+234 (0) 000 000 0000',
    instructions: 'Bring your order number and a valid ID.',
  },
  payments: {
    alatpayEnabled: true,
    bachsEnabled: true,
    codEnabled: true,
    codAllowedStates: ['Lagos', 'Ogun', 'FCT (Abuja)'],
    codCommitmentPercent: 25,
    preferredProvider: 'alatpay',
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
      { product: 'EcoFlow RIVER 2 Portable Power Station', sold: 14, revenue: 3484376 },
      { product: 'Ratel RP300 Power Station', sold: 22, revenue: 3834050 },
      { product: 'itel Energy Power Go Pro', sold: 18, revenue: 2610000 },
      { product: 'VANPA 400W 1000Wh Power Station', sold: 7, revenue: 1526000 },
      { product: 'oraimo PowerJet 801', sold: 11, revenue: 1824900 },
    ],
    recentOrders: orders.slice(0, 6),
    recentActivity: auditLogs.slice(0, 5),
  }
}
