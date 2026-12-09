/** Storefront navigation — power-station catalogue. */

export interface NavLink {
  label: string
  href: string
  children?: Array<{ label: string; href: string }>
}

export const shopCategories = [
  { label: 'Power Stations', href: '/shop/power-stations' },
  { label: 'Solar & Charging', href: '/shop/solar-charging' },
  { label: 'Accessories', href: '/shop/accessories' },
] as const

export const mainNav: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop', children: [...shopCategories] },
  { label: 'Best Sellers', href: '/shop' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
  { label: 'Track Order', href: '/track-order' },
]

export const footerNav = {
  shop: [
    { label: 'All products', href: '/shop' },
    { label: 'Power Stations', href: '/shop/power-stations' },
    { label: 'Solar & Charging', href: '/shop/solar-charging' },
    { label: 'Accessories', href: '/shop/accessories' },
  ],
  support: [
    { label: 'Track your order', href: '/track-order' },
    { label: 'FAQs', href: '/faq' },
    { label: 'About us', href: '/about' },
    { label: 'Contact', href: '/contact' },
    { label: 'Terms of use', href: '/terms' },
    { label: 'Privacy policy', href: '/privacy-policy' },
  ],
  account: [
    { label: 'Sign in', href: '/login' },
    { label: 'Create account', href: '/register' },
    { label: 'My account', href: '/account' },
    { label: 'My orders', href: '/account/orders' },
    { label: 'Wishlist', href: '/wishlist' },
  ],
} as const

import type { StaffRole } from '@/types'

export const STAFF_ROLES: StaffRole[] = ['manager', 'content_manager', 'admin', 'super_admin']
export const ADMIN_ROLES: StaffRole[] = ['admin', 'super_admin']
export const isStaffRole = (role?: string) => STAFF_ROLES.includes(role as StaffRole)

/**
 * Admin sidebar navigation — `roles` restricts which staff tiers see the item.
 * The database enforces the same rules; this is presentation only.
 */
export const adminNav: ReadonlyArray<{
  href: string
  label: string
  icon: string
  roles?: readonly StaffRole[]
}> = [
  { href: '/admin', label: 'Dashboard', icon: 'LayoutDashboard' },
  { href: '/admin/products', label: 'Products', icon: 'Package' },
  { href: '/admin/categories', label: 'Categories', icon: 'FolderTree' },
  { href: '/admin/brands', label: 'Brands', icon: 'Tags' },
  { href: '/admin/orders', label: 'Orders', icon: 'ShoppingBag', roles: ['manager', 'admin', 'super_admin'] },
  { href: '/admin/customers', label: 'Customers', icon: 'Users', roles: ['manager', 'admin', 'super_admin'] },
  { href: '/admin/coupons', label: 'Coupons', icon: 'TicketPercent', roles: ['manager', 'admin', 'super_admin'] },
  { href: '/admin/banners', label: 'Banners', icon: 'Image' },
  { href: '/admin/ads', label: 'Ads & Expenses', icon: 'Megaphone', roles: ['manager', 'admin', 'super_admin'] },
  { href: '/admin/notifications', label: 'Notifications', icon: 'Bell', roles: ['manager', 'admin', 'super_admin'] },
  { href: '/admin/analytics', label: 'Analytics', icon: 'ChartLine', roles: ['manager', 'admin', 'super_admin'] },
  { href: '/admin/integrations', label: 'Payments', icon: 'CreditCard', roles: ADMIN_ROLES },
  { href: '/admin/staff', label: 'Staff & roles', icon: 'ShieldCheck', roles: ADMIN_ROLES },
  { href: '/admin/settings', label: 'Settings', icon: 'Settings', roles: ['manager', 'admin', 'super_admin'] },
  { href: '/admin/audit-logs', label: 'Audit log', icon: 'ScrollText', roles: ADMIN_ROLES },
]
