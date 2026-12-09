import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthProvider'
import { CartProvider } from '@/context/CartProvider'
import { ShopUiProvider } from '@/context/ShopUiProvider'
import { ToastProvider } from '@/context/ToastProvider'
import { WishlistProvider } from '@/context/WishlistProvider'
import { CompareTray } from '@/components/product/CompareTray'
import { AdminShell, RequireAdmin } from '@/components/admin/AdminShell'
import { StorefrontLayout } from '@/components/layout/StorefrontLayout'

// Storefront
import { HomePage } from '@/pages/storefront/HomePage'
import { ShopPage } from '@/pages/storefront/ShopPage'
import { ProductDetailPage } from '@/pages/storefront/ProductDetailPage'
import { CartPage } from '@/pages/storefront/CartPage'
import { WishlistPage } from '@/pages/storefront/WishlistPage'
import { ComparePage } from '@/pages/storefront/ComparePage'
import { CheckoutPage } from '@/pages/storefront/CheckoutPage'
import { OrderConfirmationPage } from '@/pages/storefront/OrderConfirmationPage'
import { TrackOrderPage } from '@/pages/storefront/TrackOrderPage'

// Auth + account
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { AccountLayout } from '@/pages/account/AccountLayout'
import { AccountDashboard } from '@/pages/account/AccountDashboard'
import { AddressesPage, OrderDetailPage, OrdersPage } from '@/pages/account/AccountPages'
import { ProfilePage } from '@/pages/account/ProfilePage'

// Content
import {
  AboutPage,
  BlogDetailPage,
  BlogPage,
  ContactPage,
  FaqPage,
  NotFoundPage,
  PrivacyPage,
  TermsPage,
} from '@/pages/content/ContentPages'

// Admin — lazy-loaded so storefront visitors don't download it
const AdminLoginPage = lazy(() => import('@/pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })))
const AdminDashboardPage = lazy(() => import('@/pages/admin/DashboardPage').then((m) => ({ default: m.AdminDashboardPage })))
const AdminProductsPage = lazy(() => import('@/pages/admin/ProductsPage').then((m) => ({ default: m.AdminProductsPage })))
const AdminBrandsPage = lazy(() => import('@/pages/admin/TaxonomyPages').then((m) => ({ default: m.AdminBrandsPage })))
const AdminCategoriesPage = lazy(() => import('@/pages/admin/TaxonomyPages').then((m) => ({ default: m.AdminCategoriesPage })))
const AdminOrdersPage = lazy(() => import('@/pages/admin/OrdersPage').then((m) => ({ default: m.AdminOrdersPage })))
const AdminOrderDetailPage = lazy(() => import('@/pages/admin/OrdersPage').then((m) => ({ default: m.AdminOrderDetailPage })))
const AdminCustomersPage = lazy(() => import('@/pages/admin/CustomersPage').then((m) => ({ default: m.AdminCustomersPage })))
const AdminAdsPage = lazy(() => import('@/pages/admin/MarketingPages').then((m) => ({ default: m.AdminAdsPage })))
const AdminBannersPage = lazy(() => import('@/pages/admin/MarketingPages').then((m) => ({ default: m.AdminBannersPage })))
const AdminCouponsPage = lazy(() => import('@/pages/admin/MarketingPages').then((m) => ({ default: m.AdminCouponsPage })))
const AdminNotificationsPage = lazy(() => import('@/pages/admin/MarketingPages').then((m) => ({ default: m.AdminNotificationsPage })))
const AdminAnalyticsPage = lazy(() => import('@/pages/admin/AnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage })))
const AdminIntegrationsPage = lazy(() => import('@/pages/admin/IntegrationsPage').then((m) => ({ default: m.AdminIntegrationsPage })))
const AdminSettingsPage = lazy(() => import('@/pages/admin/SettingsPage').then((m) => ({ default: m.AdminSettingsPage })))
const AdminStaffPage = lazy(() => import('@/pages/admin/StaffPage').then((m) => ({ default: m.AdminStaffPage })))
const AdminAuditLogPage = lazy(() => import('@/pages/admin/AuditLogPage').then((m) => ({ default: m.AdminAuditLogPage })))

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <ShopUiProvider>
                <Suspense fallback={null}>
                <Routes>
                  {/* Admin — separate chrome from the storefront */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/admin" element={<RequireAdmin><AdminShell /></RequireAdmin>}>
                    <Route index element={<AdminDashboardPage />} />
                    <Route path="products" element={<AdminProductsPage />} />
                    <Route path="categories" element={<AdminCategoriesPage />} />
                    <Route path="brands" element={<AdminBrandsPage />} />
                    <Route path="orders" element={<AdminOrdersPage />} />
                    <Route path="orders/:orderId" element={<AdminOrderDetailPage />} />
                    <Route path="customers" element={<AdminCustomersPage />} />
                    <Route path="coupons" element={<AdminCouponsPage />} />
                    <Route path="banners" element={<AdminBannersPage />} />
                    <Route path="ads" element={<AdminAdsPage />} />
                    <Route path="notifications" element={<AdminNotificationsPage />} />
                    <Route path="analytics" element={<AdminAnalyticsPage />} />
                    <Route path="integrations" element={<AdminIntegrationsPage />} />
                    <Route path="staff" element={<AdminStaffPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                    <Route path="audit-logs" element={<AdminAuditLogPage />} />
                  </Route>

                  {/* Storefront chrome */}
                  <Route element={<StorefrontLayout />}>
                    <Route index element={<HomePage />} />
                    <Route path="shop" element={<ShopPage />} />
                    <Route path="shop/:category" element={<ShopPage />} />
                    <Route path="product/:slug" element={<ProductDetailPage />} />
                    <Route path="cart" element={<CartPage />} />
                    <Route path="wishlist" element={<WishlistPage />} />
                    <Route path="compare" element={<ComparePage />} />
                    <Route path="checkout" element={<CheckoutPage />} />
                    <Route path="order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
                    <Route path="track-order" element={<TrackOrderPage />} />

                    <Route path="login" element={<LoginPage />} />
                    <Route path="register" element={<RegisterPage />} />
                    <Route path="forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="reset-password" element={<ResetPasswordPage />} />

                    <Route path="account" element={<AccountLayout />}>
                      <Route index element={<AccountDashboard />} />
                      <Route path="orders" element={<OrdersPage />} />
                      <Route path="orders/:orderNumber" element={<OrderDetailPage />} />
                      <Route path="addresses" element={<AddressesPage />} />
                      <Route path="profile" element={<ProfilePage />} />
                    </Route>

                    <Route path="about" element={<AboutPage />} />
                    <Route path="contact" element={<ContactPage />} />
                    <Route path="faq" element={<FaqPage />} />
                    <Route path="terms" element={<TermsPage />} />
                    <Route path="privacy-policy" element={<PrivacyPage />} />
                    <Route path="blog" element={<BlogPage />} />
                    <Route path="blog/:slug" element={<BlogDetailPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                </Routes>
                </Suspense>
                <CompareTray />
              </ShopUiProvider>
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
