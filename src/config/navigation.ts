/** Storefront navigation — mirrors app-header.php / mobile-menu.php links. */

export interface NavLink {
  label: string
  href: string
  children?: Array<{ label: string; href: string }>
}

export const shopCategories = [
  { label: 'Women', href: '/shop/women' },
  { label: 'Men', href: '/shop/men' },
  { label: 'Clothing', href: '/shop/clothing' },
  { label: 'Bags', href: '/shop/bags' },
  { label: 'Shoes', href: '/shop/shoes' },
  { label: 'Bookings', href: '/shop/bookings' },
  { label: 'Uncategorized', href: '/shop/uncategorized' },
] as const

export const mainNav: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop', children: [...shopCategories] },
  { label: 'Collections', href: '/shop' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
  { label: 'Track Order', href: '/track-order' },
]

export const footerNav = {
  shop: [
    { label: 'New Arrivals', href: '/shop' },
    { label: 'Women', href: '/shop/women' },
    { label: 'Men', href: '/shop/men' },
    { label: 'Bags', href: '/shop/bags' },
    { label: 'Shoes', href: '/shop/shoes' },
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

/** Admin sidebar navigation — permission-gated in Phase 2 (all shown now). */
export const adminNav = [
  { href: '/admin', label: 'Dashboard', icon: 'LayoutDashboard' },
  { href: '/admin/products', label: 'Products', icon: 'Package' },
  { href: '/admin/categories', label: 'Categories', icon: 'FolderTree' },
  { href: '/admin/brands', label: 'Brands', icon: 'Tags' },
  { href: '/admin/orders', label: 'Orders', icon: 'ShoppingBag' },
  { href: '/admin/customers', label: 'Customers', icon: 'Users' },
  { href: '/admin/coupons', label: 'Coupons', icon: 'TicketPercent' },
  { href: '/admin/banners', label: 'Banners', icon: 'Image' },
  { href: '/admin/ads', label: 'Ads & Expenses', icon: 'Megaphone' },
  { href: '/admin/notifications', label: 'Notifications', icon: 'Bell' },
  { href: '/admin/analytics', label: 'Analytics', icon: 'ChartLine' },
  { href: '/admin/integrations', label: 'Payments', icon: 'CreditCard' },
  { href: '/admin/settings', label: 'Settings', icon: 'Settings' },
  { href: '/admin/audit-logs', label: 'Audit log', icon: 'ScrollText' },
] as const
