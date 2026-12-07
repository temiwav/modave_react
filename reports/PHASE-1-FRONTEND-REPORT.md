# Modave React — Phase 1 Frontend Report

Date: 2026-12-07 · Status: Complete (frontend-only)

## 1. Project architecture

Independent Vite + React 19 + TypeScript SPA. No backend connections — everything
runs on typed mock data and localStorage, behind service boundaries shaped like
the future Supabase (PostgreSQL + Edge Functions) surface.

```
src/
├─ app entry: main.tsx → App.tsx (providers + routes)
├─ types/index.ts        — relation-shaped domain types (Product, Order, Customer, …)
├─ config/               — site.ts, commerce.ts (payments, delivery, states), navigation.ts
├─ lib/                  — cart math, delivery fees, filters, validation, format, storage
├─ data/                 — mock catalogue, orders, customers, coupons, banners, blog, FAQ
├─ services/             — catalog / orders / auth / settings (mock impls, Supabase-ready)
├─ context/              — Auth, Cart, Wishlist, Toast, ShopUi providers
├─ hooks/                — useAsync, usePageMeta, useAddToCart
├─ components/
│  ├─ layout/            — Header, Footer, MobileMenu, MobileToolbar, SearchOverlay
│  ├─ storefront/        — ShopFilters, OrderTimeline
│  ├─ product/           — ProductCard, ProductCarousel, QuickViewModal, CompareTray
│  ├─ cart/              — CartDrawer, OrderSummaryCard
│  ├─ ui/                — primitives, forms, overlay (modal/drawer/confirm)
│  └─ admin/             — AdminShell, admin-ui kit (cards, tables, SVG charts)
└─ pages/
   ├─ storefront/ auth/ account/ content/ admin/
```

## 2. Design system

"Ink & Paper" tokens ported 1:1 from `modave-temi/css/design-system.css` into
Tailwind 4 `@theme` (`src/index.css`):

- Palette: ink `#171412`, ink-soft `#3D3833`, canvas `#F7F4F0`, canvas-deep `#EFEAE3`,
  paper `#FFF`, accent brick `#C2402B`, accent-strong `#A33220`, lines `#E8E1D9`,
  muted `#6F6760`, plus semantic success/warning/danger/info (+ soft surfaces).
- Typography: Kumbh Sans (display, self-hosted variable font incl. ₦ glyph via the
  math subset), Instrument Sans (body/UI).
- Squared radii — `rounded-control` 8px, `rounded-card` 12px, `rounded-card-lg` 16px;
  no pill buttons, matching the original.
- Component classes: `.btn` (.btn-primary/accent/outline/ghost/soft/danger, -sm/-lg),
  `.field`, `.badge`, `.chip`, `.kicker`, `.section`, `.container-page`, `.checkbox`.
- Motion: `fade-in`, `slide-in`, `slide-up`, `marquee` on the `--ease-mdv` curve.

## 3. Implemented pages (storefront)

| Route | Page | Notes |
|---|---|---|
| `/` | Home | Hero slider (auto-advance + dots/arrows), category grid, New Arrivals rail, dual promo banners, Best Sellers rail, flash-deal strip, on-sale grid, trending rail, brand marquee, testimonials, journal preview, newsletter |
| `/shop`, `/shop/:category` | Shop | Sidebar filters (category/price/brand/size/colour/availability), search box synced to `?q=`, sort select, grid/list toggle, count, pagination; mobile filter drawer |
| `/product/:slug` | Product detail | Breadcrumbs, image gallery + thumbnails, rating, price/discount, colour & size pickers, qty stepper, add-to-cart/wishlist/compare, stock state, tabs (description/details/delivery), related products |
| `/cart` | Cart | Responsive line table, qty steppers, remove/clear, free-delivery progress, order summary, checkout CTA |
| `/wishlist` | Wishlist | localStorage-backed, empty state, card grid |
| `/compare` | Compare | localStorage-backed tray + side-by-side spec table (max 4) |
| `/checkout` | Checkout | Contact details, delivery method cards (standard/express/pickup), shipping address w/ Nigerian state select, payment method radios (Paystack / bank transfer / COD w/ 25% commitment-fee notice), coupon field (live validation vs mock coupons), computed totals, validation |
| `/order-confirmation/:orderNumber` | Confirmation | Success state, order meta, items, delivery & payment blocks, totals, timeline, print |
| `/track-order` | Tracking | Order-number input → status, timeline, delivery, summary; built around the future public `trackOrder` function |
| `/login` `/register` `/forgot-password` | Auth | Shared auth shell, field + form errors, loading states, redirect-to-account |
| `/account` | Account | Sidebar nav (horizontal scroll on mobile), dashboard (stat cards, recent orders, profile, address), orders table, order detail w/ timeline, addresses, edit profile |
| `/about` `/contact` `/faq` `/terms` `/privacy-policy` | Content | About (story + values), contact form + info cards, grouped accordion FAQ, legal pages |
| `/blog`, `/blog/:slug` | Journal | Listing + article with related posts |
| `*` | 404 | Branded not-found |

Also: announcement bar + sticky translucent header, category dropdown, account
menu, mobile offcanvas menu, search overlay with live results, mobile bottom
toolbar, cart drawer with free-shipping meter, quick-view modal, toasts.

## 4. Admin dashboard (`/admin`, lazy-loaded)

Ink sidebar + light content chrome, topbar with search/notifications/profile,
mobile drawer nav. All 14 modules:

1. **Dashboard** — revenue/orders/customers/products KPIs, 7-day bar chart, orders-by-status, recent orders, top products, activity feed
2. **Products** — searchable/filterable table, create/edit drawer (images placeholder, pricing, stock, variants, availability, live toggle), delete confirm
3. **Categories** — table, add/edit drawer, featured/active toggles, product counts
4. **Brands** — logo table, add/edit drawer
5. **Orders** — search + status filter, inline status transitions, detail page (items, totals, timeline, customer, address, payment)
6. **Customers** — table, detail drawer (contact, stats, suspend toggle, order history)
7. **Coupons** — list, create/edit (% or fixed, min order, expiry), usage counts
8. **Banners** — card grid with previews, add/edit drawer, placement
9. **Ads & expenses** — spend stats, expense log table + form drawer
10. **Notifications** — list, compose drawer (type + audience), sent status
11. **Analytics** — date-range selector, revenue line chart, conversion funnel, orders-by-state, acquisition bar chart
12. **Integrations** — Paystack + Bachs provider cards (enable toggle, public/secret/webhook fields, show/hide secret), COD config
13. **Settings** — store info, tax & pricing, per-state delivery fees, pickup, payment preferences
14. **Audit log** — searchable/filterable activity table

## 5. Mock data

All typed and centralized in `src/data/`: 40 products across 7 categories
(women/men/clothing/bags/shoes/bookings/uncategorized), 9 brands, 8 customers,
10 orders with timelines, 4 coupons, 4 banners, 5 ad expenses, 4 notifications,
8 audit entries, 6 blog posts, grouped FAQs, 4 testimonials, store settings,
dashboard stats aggregator.

## 6. Cart / wishlist / compare

localStorage via `appStore` (namespaced `modave.*` keys) — same device-local
pattern as the original `MDV.cart`. Cart lines clamp to stock, merge by
product+variant; wishlist and compare are id lists resolved against the
catalogue. Interfaces (`CartItem`, `Wishlist ids`) map cleanly onto Supabase
PostgreSQL tables (e.g. `cart_items`, `wishlist_items`) in Phase 2.

## 7. Phase 2 readiness — integration points

> **Updated:** the backend target is **Supabase** (PostgreSQL + Supabase Auth +
> Storage + Edge Functions). See `reports/SUPABASE-ARCHITECTURE-NOTES.md`.

| Boundary | Now | Phase 2 (Supabase) |
|---|---|---|
| `services/catalog.ts` | bundled mock | `products`/`categories`/`brands` tables |
| `services/orders.ts` `placeOrder` | local order doc | order-creation Edge Function (server re-pricing, transaction) |
| `services/orders.ts` `trackOrder` | mock lookup | public track-order Edge Function (RLS-scoped) |
| `services/auth.ts` | localStorage session | Supabase Auth + `customer_profiles` row |
| `services/settings.ts` | bundled settings | `store_settings` table (admin-write via RLS) |
| Checkout payment step | mock | payment-init Edge Function + provider redirect |
| Admin CRUD / uploads | local state | admin services + Supabase Storage (RLS-gated) |
| Admin secrets fields | not stored | Edge Function secrets / server-only config |
| Newsletter form | local success state | newsletter Edge Function / Brevo |

## 8. Testing results

- `npx tsc -b` — clean, strict mode, 0 errors
- `npm run lint` (oxlint, 116 rules) — 0 errors, 16 warnings (React-hooks style: set-state-in-effect, only-export-components, exhaustive-deps — none affect correctness)
- `npm run build` — success; `dist/` ~148 kB gzip JS + 10 kB gzip CSS (admin code-split)
- Dev server verified serving on `http://localhost:5175`
- Manual route inventory verified — all routes render; no dead nav links

## 9. Known limitations / outstanding

- No real auth/orders/payments (by design — Phase 2)
- Product catalogue is invented from the source image assets (the source DB dump
  `e-commerce.sql` was gitignored/unreadable); product names/prices/descriptions
  are realistic placeholders, easy to replace
- "Bookings" is modelled as a pre-order/limited-drop category (the original had a
  Bookings nav item but no functional feature)
- Admin product image upload is UI-disabled (Phase 2 Supabase Storage upload)
- Bundle warning: main chunk ~537 kB before gzip — admin is lazy-loaded; further
  splitting possible if needed
- 16 oxlint style warnings (non-blocking)

## 10. Git

- Commit `5d56bb2` — `feat: Phase 1 storefront + admin — Modave React rebuild`
- Further commits appended during audit (report + polish)

## 11. Source compliance

- `C:\dev\modave-temi` — read/copy only, untouched
- `C:\dev\Squar2Cart` — read-only reference, untouched
- No secrets, env files, or credentials copied; contact details are labelled placeholders
