# Modave React — Phase 1 Acceptance Audit

**Date:** 2025-12-07
**Scope:** Full acceptance review of the Phase 1 frontend + Supabase readiness, per the Phase 1 Final Acceptance Audit brief.
**Backend decision:** Supabase is the sole backend target for Phase 2. Firebase is not an alternative or fallback.

---

## 1. Method

- Static inspection of every route, page component, provider, service, config and mock-data file under `src/`.
- Full-text scan of the repo for Firebase/Firestore/Cloud Functions terminology, packages and env vars.
- Functional trace of cart → checkout → order → tracking → account flows against the mock services.
- `npx tsc -b`, `npm run lint`, `npm run build`, plus an HTTP smoke test of the running dev server (`http://localhost:5175`) covering routes, images and fonts.
- Rendered-output review at code level (layout classes, responsive breakpoints, overlay/drawer mechanics, empty states). A live browser preview of the dev server remains available for visual spot-checking.

## 2. Page inventory inspected

**Storefront:** home (all sections — announcement bar, header, hero slider, category grid, carousels, promo banners, flash deal, brand marquee, testimonials, journal, newsletter, footer, mobile toolbar, offcanvas menu, search overlay); `/shop` + `/shop/:category` (filters, sort, pagination, grid/list, mobile filter drawer, `?q=` search); `/product/:slug` (gallery, variants, qty, tabs, related, stock states); `/cart`; `/wishlist`; `/compare`; `/checkout`; `/order-confirmation/:orderNumber`; `/track-order`.

**Auth/account:** `/login`, `/register`, `/forgot-password`, `/account` (dashboard, orders, order detail, addresses, profile).

**Admin (`/admin`, lazy-loaded):** login + dashboard, products, categories, brands, orders (+detail), customers, coupons, banners, ads & expenses, notifications, analytics, integrations, settings, audit log — all 14 modules.

**Content:** `/about`, `/contact`, `/faq`, `/terms`, `/privacy-policy`, `/blog`, `/blog/:slug`, catch-all 404.

## 3. Functional checks performed (mock data)

| Check | Result |
|---|---|
| Add to cart / update qty / remove / clear | Pass — `lib/cart` ops, persisted to localStorage, re-hydrated against catalogue on reload (drops deleted products, clamps to stock) |
| Cart totals & delivery | Pass after fix — see issue F3 (free-delivery threshold was not applied) |
| Wishlist add/remove | Pass — localStorage-backed |
| Compare add/remove (max 4) | Pass — tray + `/compare` table |
| Variant selection (size/colour) | Pass — chips on PDP and quick view feed into `CartItem` key |
| Coupon validation | Pass — active check, min purchase, %/fixed, max-discount cap, inline feedback |
| Delivery method change | Pass — standard/express(2×)/pickup(0), state-based fees |
| Payment method change | Pass — Paystack/Bank transfer/COD; COD 25% commitment notice shown |
| Checkout validation | Pass — `validateCheckout` field errors, toast summary |
| Mock order placement | Pass — pending order saved to localStorage, cart cleared, confirmation page |
| Order tracking | Pass — `MDV-…` numbers resolve from local + mock orders |
| Mock login / register / logout | Pass — localStorage session via `authService` |
| Signed-in orders appear in account | Pass after fix — see issue F1 |
| Admin navigation (14 modules) | Pass — sidebar, all routes lazy, responsive collapse |
| Admin mock CRUD | Pass — drawers/modals/forms update local state with toasts |

## 4. Issues discovered and fixes applied

| # | Severity | Issue | Fix |
|---|---|---|---|
| F1 | **Functional** | `CheckoutPage` hardcoded `userId: 'guest'` — orders placed while signed in never appeared under account order history | Wired `useAuth()`; passes `session?.uid ?? 'guest'` to `placeOrder` |
| F2 | **Visual** | Left-side drawers (mobile menu, mobile filters) opened with no slide animation — a stray arbitrary property cancelled it | Added `slide-in`/`slide-in-right` keyframes to `index.css`; `Drawer` uses `animate-slide-in` (left) / `animate-slide-in-right` (right) |
| F3 | **Functional** | Free delivery over ₦50,000 was advertised (announcement bar + cart progress meter) but `estimateDeliveryFee` always charged the standard fee | `estimateDeliveryFee` now returns 0 for standard delivery at/above `FREE_DELIVERY_THRESHOLD` (50,000, in `config/commerce.ts`); express stays 2×, pickup stays free |
| F4 | Code health | `CheckoutPage` computed `deliveryFee` twice and mutated `totals` | Replaced with a single `calculateTotals` call; removed the now-unused import |
| F5 | Lint | `useAsync` wrote a ref during render; `SearchOverlay`/`ShopPage` had `exhaustive-deps` gaps | Ref assignment moved into an effect; Escape handler uses the stable `setSearchOpen`; `ShopPage` deps corrected to `[cat, searchParams]` |

No placeholder/broken images found — all referenced assets exist under `public/images`. Fonts resolve (200s). Overlays lock body scroll and close on Escape/backdrop. Empty states exist for cart, wishlist, compare, search results, order history, and admin tables.

## 5. Outstanding issues (non-blocking)

- **Stray `product images/` directory** at repo root (9 "Ratel …" JPEGs — unrelated to Modave, unreferenced by any code). Left untracked/uncommitted; recommend deleting or relocating it outside the repo.
- `Footer` copyright year uses `new Date()` in render (lint `react(purity)` warning — harmless).
- Track-order is deliberately open in Phase 1 — anyone who knows an order number can view it. Phase 2 must gate this (see §10).
- `/shop/:category` with an unknown slug renders the full catalogue rather than a 404 — lenient, acceptable, noted.

## 6. Technical verification

| Command | Result |
|---|---|
| `npx tsc -b` | Clean — 0 errors (strict) |
| `npm run lint` (oxlint, 116 rules) | 0 errors, **13 warnings** (was 16; three fixed above) |
| `npm run build` | Clean — `index.js` 478.32 kB / 138.14 kB gzip, CSS 55.2 kB / 10.1 kB gzip; admin split into 13 lazy chunks (≈60 kB total, each 2–15 kB) |
| Dev-server smoke (`:5175`) | `/`, `/shop`, `/admin`, a PDP, logo SVG, product JPG and a font all return 200 |

### Lint-warning classification (13)

- **Safe to leave (12):**
  - 6 × `react(only-export-components)` — context files export provider + hook; Fast-Refresh DX only.
  - 5 × `react(set-state-in-effect)` — intentional sync-to-external-state patterns (`useAsync` loader, `SearchOverlay` result derivation, `ShopPage`/`ProductDetailPage`/`QuickViewModal` route-param sync). Correct as written; refactoring would add complexity for no functional gain.
  - 1 × `react(purity)` — `new Date().getFullYear()` in the footer copyright line; deterministic per render, harmless.
- **Fixed during this audit (3):** `react(refs)` in `useAsync`, 2 × `exhaustive-deps` (`SearchOverlay`, `ShopPage`).
- **Potential functional issues:** none remaining.

### Bundle notes

The 478 kB main chunk is dominated by React/ReactDOM, react-router and lucide-react icons shared across the storefront; admin is already code-split. Low-risk options for later (not done, per "no large changes for bundle size"):
- `manualChunks` to split `react`/`react-dom`/`react-router` into a vendor chunk (better caching).
- Route-level `lazy()` for heavy storefront pages (checkout, account) if the bundle grows.
- Lucide imports are already tree-shaken per-icon.

## 7. Firebase / Firestore reference audit

**Result: zero remaining references** (`firebase|firestore|cloud function` — case-insensitive, whole repo).

- No Firebase packages in `package.json`; no Firebase imports anywhere.
- No `.env` file, no `VITE_*` variables, no Firebase config.
- **12 files** contained comment/doc references; all were reworded to Supabase or backend-neutral language (not blind renames — e.g. `orders.ts` now describes an order-creation Edge Function with server re-pricing; `IntegrationsPage` shows a Supabase webhook URL shape; the Phase 2 readiness table in `PHASE-1-FRONTEND-REPORT.md` now lists PostgreSQL tables, RLS and Edge Functions).
- The `Order`/`Customer`/domain types were always backend-neutral TypeScript shapes — the "Firestore-shaped" phrasing only lived in comments, now corrected. No structural change needed.
- Nothing Firebase-specific was retained. Nothing depended on Firestore document semantics (flat `items` array on `Order` is equally valid as a Postgres JSONB/order_items projection — see the architecture notes).

## 8. Supabase readiness assessment

| Boundary | Current mock | Phase 2 target | Ready? |
|---|---|---|---|
| `services/catalog.ts` | Bundled data | `products`/`categories`/`brands` tables via supabase-js | Yes — list/get/filter/search API is source-agnostic |
| `services/orders.ts` | localStorage orders | `create-order` Edge Function (server re-pricing) + `orders`/`order_items` | Yes — `PlaceOrderInput` already carries everything a server function needs |
| `services/auth.ts` | localStorage session | Supabase Auth + `profiles` row | Yes — `AuthSession { uid, customer }` maps cleanly to `auth.users` + `profiles`; all auth calls go through this service |
| `services/settings.ts` | Bundled settings | `store_settings`/`delivery_rates`/`payment_settings` tables | Yes |
| Admin modules | In-memory mock CRUD | Authenticated Supabase queries behind RLS + admin Edge Functions | Yes — all admin data flows through `data/admin.ts` shaped objects; swap point identified |

- No component reads localStorage directly for domain data — everything is behind a service/context. UI rewrites are not required for the swap.
- Roles exist on the `Customer` type (`role: 'customer' | 'admin'`) but are **never trusted for authorization** in Phase 1 and must be enforced by RLS/Edge Functions in Phase 2 (see §10).

## 9. Admin dashboard review

All 14 modules inspected: navigation works, tables/filters/search render, drawers and modals open/close correctly (incl. Escape/backdrop), forms validate, and every mock CRUD action updates the UI with toast feedback. Sidebar collapses on small screens; a mobile top-bar menu is present.

**Integrations module (checked specifically):** Paystack and Bachs cards hold public/secret/webhook fields in **component state only** — nothing is written to localStorage or any persistence layer; save is an explicit mock toast. Secret inputs are password-masked with show/hide. The webhook field displays the future Supabase Edge Function URL shape (`…/functions/v1/<provider>-webhook`). No credentials exist in the repo.

## 10. Security considerations for Phase 2 (requirements, not implemented)

- **Auth/roles:** Supabase Auth is the identity source; a `profiles` table keyed to `auth.users.id` carries `role`. Admin access must be decided by RLS policies and server-side checks — never by client state. The current mock "admin session" in localStorage is UX-only.
- **Orders/payments:** `placeOrder` must become an Edge Function that re-prices server-side (product prices, coupon rules, delivery fees, totals) and inserts in a transaction. Paystack/Bachs **secret keys must never enter frontend code or `VITE_*` variables** — initialize via an Edge Function; verify via signed webhook Edge Function. Public tracking must not enumerate or leak other customers' orders (require order number + email, or scope via RLS to the owner).
- **RLS:** customers read/write only their own profile/orders/addresses; catalogue and public settings readable by `anon`; admin tables deny `anon` entirely; admin reads/writes gated by a `profiles.role` check helper.
- **Storage:** public-read product-images bucket; uploads only via an admin-authorized Edge Function (no direct privileged client writes).
- **Env:** `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` only. Service-role key lives exclusively in Edge Function secrets.

## 11. Bookings category findings

- **How it works:** `bookings` is a regular category ("Limited drops and pre-order pieces available to reserve") with 2 products flagged `stockStatus: 'preorder'`. They carry real stock counts, go through the identical cart/checkout/order flow, and show a "Pre-order" badge on cards/admin. Descriptions note the lead time.
- **Catalogue integration:** fully integrated — appears in `/shop/bookings`, shop filters, search, and admin products/categories. `preorder` is one variant of the shared `StockStatus` union, handled by existing badge mapping.
- **Special booking logic:** none — no reservation window, deposit, or capacity logic exists.
- **Complexity cost:** minimal — one category record, two products, one enum value. Removal would be trivial (delete category + 2 products + nav entry).
- **Recommendation:** retaining is harmless and keeps the original nav structure meaningful. **Awaiting your approval to keep or remove** — flagged as a decision, not changed.

## 12. Final recommendation

**Approved with minor issues.**

Phase 1 is functionally complete and stable: strict typecheck clean, lint clean of errors, build clean and code-split, all routes and flows verified against mock services, Ink & Paper design preserved. Four real defects were found and fixed during this audit (guest userId, left-drawer animation, free-delivery threshold, checkout totals cleanup). Remaining items are cosmetic or explicitly deferred to Phase 2 (server-side security, real persistence).

The codebase no longer contains any Firebase/Firestore/Cloud Functions references, packages or assumptions, and the service boundaries are ready for Supabase. Phase 2 may proceed per `reports/SUPABASE-ARCHITECTURE-NOTES.md` once outstanding decisions are approved.
