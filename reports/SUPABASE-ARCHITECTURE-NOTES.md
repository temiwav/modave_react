# Modave React — Supabase Architecture Notes (Phase 2 Planning)

**Status:** planning document only. No tables, policies, buckets, Edge Functions or credentials are created here. Do not invent project IDs or secrets.

**Decisions already fixed:** Supabase PostgreSQL for data · Supabase Auth for identity · Supabase Storage for media · PostgreSQL RLS for access control · Edge Functions for server-side operations · existing React contexts/localStorage for client state. No Firebase anywhere.

---

## 1. Proposed entities and relationships

Relational model — not a document-to-table transliteration. `uuid` PKs (`gen_random_uuid()`), `timestamptz` `created_at`/`updated_at` throughout.

| Table | Key columns | Relationships / constraints |
|---|---|---|
| `profiles` | `id` (PK, **= `auth.users.id`**), `full_name`, `phone`, `role` (`customer`/`staff`/`admin` — default `customer`) | 1:1 with `auth.users`; created by an `on_auth_user_created` trigger. `role` writable only by service role |
| `addresses` | `id`, `user_id`, `label`, `line1`, `line2`, `city`, `state`, `phone`, `is_default` | FK → `profiles.id`, cascade |
| `categories` | `id`, `slug` unique, `name`, `description`, `image_url`, `sort_order`, `active` | — |
| `brands` | `id`, `slug` unique, `name`, `logo_url`, `active` | — |
| `products` | `id`, `slug` unique, `name`, `description`, `brand_id`, `category_id`, `price_kobo`/`price` (integer ₦), `original_price`, `stock`, `stock_status` enum, `sizes[]`, `colors[]`, `rating`, `review_count`, `flags` (`is_new`/`is_best_seller`/`is_trending`/`is_flash_deal`), `active` | FKs → `brands`, `categories`; check `price > 0`, `stock >= 0`; indexes on `category_id`, `slug`, `active`, flags |
| `product_images` | `id`, `product_id`, `url`, `sort_order`, `is_primary` | FK → `products`; or `products.images[]` text[] if kept flat — pick one (see §9) |
| `orders` | `id`, `order_number` unique (`MDV-…`), `user_id` **nullable** (guest checkout), `email`, `phone`, `status` enum, `payment_status` enum, `payment_method`, `delivery_method`, `delivery_estimate`, `subtotal`, `discount`, `delivery_fee`, `total`, `coupon_id` nullable, `shipping_address` jsonb, `notes` | FK → `profiles.id` (nullable), FK → `coupons`; index on `user_id`, `order_number`, `status` |
| `order_items` | `id`, `order_id`, `product_id` nullable (survives product deletion), `name`, `image_url`, `variation`, `unit_price`, `quantity`, `line_total` | FK → `orders` cascade; server writes **snapshot prices** — never client totals |
| `order_events` | `id`, `order_id`, `event`, `label`, `description`, `at` | FK → `orders`; replaces the embedded timeline array (or keep `orders.timeline` jsonb — see §9) |
| `coupons` | `id`, `code` unique citext, `description`, `discount_type`, `discount_value`, `minimum_purchase`, `maximum_discount`, `usage_limit`, `used_count`, `start_date`, `end_date`, `active` | check dates; `used_count` incremented server-side only |
| `banners` | `id`, `slot`, `title`, `subtitle`, `cta_label`, `cta_href`, `image_url`, `sort_order`, `active` | — |
| `ads_expenses` | `id`, `campaign`, `channel`, `amount`, `date`, `notes` | admin-only |
| `notifications` | `id`, `user_id` nullable (null = broadcast), `title`, `body`, `kind`, `read_at` | FK → `profiles` |
| `audit_logs` | `id`, `actor_id`, `action`, `entity`, `entity_id`, `metadata` jsonb, `at` | append-only; admin read |
| `store_settings` | singleton row: store name/contact/socials, `free_delivery_threshold`, COD config (`commitment_percent`, `eligible_states[]`), pickup address | one row enforced by PK constant or `id = true` check |
| `delivery_rates` | `state` PK, `standard_fee`; plus row for default/other-states | read by client for estimates; **authoritative fee still computed server-side** |
| `payment_transactions` | `id`, `order_id`, `provider` (`paystack`/`bachs`), `reference` unique, `amount`, `status`, `gateway_response` jsonb, `verified_at` | FK → `orders`; webhook idempotency via unique `reference`/`event_id` |
| `webhook_events` | `provider`, `event_id` (PK) | idempotency guard for webhooks |

## 2. Authentication and customer profiles

- Supabase Auth: email/password + (optional) Google OAuth. Session handled by `@supabase/supabase-js`; `AuthProvider` maps `session.user.id` → `profiles` row.
- `authService.signIn/signUp/signOut/requestPasswordReset` map 1:1 to `supabase.auth.*` — the service boundary already exists.
- `profiles` auto-created via DB trigger on `auth.users` insert; `role` defaults to `customer` and is **never set from the client**.
- Guest checkout stays supported: `orders.user_id` nullable + `email`/`phone` captured at checkout.

## 3. Admin roles and authorization

- `profiles.role ∈ {customer, staff, admin}` is the source of truth; `admin`/`staff` granted only by a super-admin via SQL/service-role script (like a bootstrap script), audited in `audit_logs`.
- Client checks (`/admin` nav, hidden UI) are **UX only** — authorization lives in RLS + Edge Function verification (`auth.getUser()` → check `profiles.role`).
- Optional later: custom access-token hook injecting `role` into JWT claims to avoid an extra lookup per request. Decision deferred (see §9).
- The Phase-1 mock admin login (localStorage) is replaced, not extended.

## 4. RLS requirements

- `profiles`: `select/update` own row; `role` column excluded from client updates (restrictive policy or column-level grant).
- `addresses`, `orders`, `order_items`, `order_events`, `payment_transactions`, `notifications`: owner-only `select`; client `insert` allowed only where the UI genuinely creates rows (addresses) — orders/payments are written **by Edge Functions with the service role**, so client insert can be denied outright.
- `categories`, `brands`, `products`, `product_images`, `banners`, `coupons` (active only, or validate server-side and hide from anon — prefer server validation so `used_count`/usage rules can't be probed), `store_settings`, `delivery_rates`: `select` for `anon`/`authenticated`; writes admin-only.
- `ads_expenses`, `audit_logs`, `webhook_events`: admin-only `select`; service-role writes; `audit_logs` deny client `insert/update/delete`.
- Helper: `is_admin()` security-definer function on `profiles.role` for policies.
- **Public tracking:** deny anon `select` on `orders` entirely; expose a `track-order` Edge Function (order number + email match → sanitized projection) to prevent enumeration and cross-customer leakage.

## 5. Storage

- `product-images` bucket — public read; writes only via an `admin-upload-image` Edge Function (auth + `is_admin()` + re-encode/validate + size cap + generated paths). No direct privileged client writes.
- `banners`/`category` images can share the bucket by prefix (`products/`, `banners/`); or a `media` bucket with path-scoped policies — pick in implementation.
- Any future user content (avatars) gets a separate private bucket.

## 6. Orders, payments, webhooks

- `create-order` Edge Function: validates lines against live `products` (price, stock, variants), re-computes subtotal/discount (`coupons` rules incl. limits)/delivery fee (`delivery_rates` + free-threshold)/total, inserts `orders` + `order_items` + `order_events` in one transaction, decrements `used_count`. Returns `{ orderNumber, totals }`.
- `initialize-payment` Edge Function: provider abstraction (Paystack live, Bachs slot ready); creates `payment_transactions` row, calls gateway with **secret key from Edge Function env**; returns authorization URL/reference.
- `<provider>-webhook` Edge Functions: verify signature (HMAC) → `webhook_events` idempotency → on success mark `orders.payment_status = 'paid'`, decrement stock once (idempotent flag), append order event.
- `verify-payment` Edge Function for the return/callback URL (client never trusts query params).
- COD: same flow with a 25% commitment payment via Paystack; `payment_status: 'part-paid'` until staff confirm balance (an `update-order-status` admin Edge Function with a transition map; no transition may set `paid`).
- Public `track-order` Edge Function: order number + email → sanitized order projection.
- Staff order transitions (pending → processing → shipped → delivered / cancelled / refunded) via `update-order-status`; cancellation restores stock exactly once.

## 7. Service boundaries → Supabase mapping

| `src/services/*` | Phase 2 implementation |
|---|---|
| `catalog.ts` | `supabase.from('products'|'categories'|'brands').select(…)` with the same list/get/filter/search signatures |
| `orders.ts` | `placeOrder` → `create-order` function; `trackOrder` → `track-order` function; `listUserOrders` → `orders` query (RLS-scoped) |
| `auth.ts` | `supabase.auth.*` + `profiles` fetch; `AuthSession` shape kept |
| `settings.ts` | `store_settings`/`delivery_rates` queries |
| `data/admin.ts` consumers | new `services/admin/*` (products, orders, customers, coupons, marketing, settings, audit) behind `is_admin()` |

- Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` in `.env` (gitignored; `.env.example` committed). Service-role key exists only in Edge Function secrets — never in `VITE_*`.
- localStorage stays for cart/wishlist/compare/recent-orders (guest UX); optional signed-in wishlist/address sync is a nice-to-have (see §9).

## 8. Frontend security checklist for Phase 2

- Never ship secret keys; never widen `VITE_*` scope.
- Treat every client-computed total as advisory — server re-prices.
- Admin gating in React stays cosmetic; RLS/functions enforce.
- Webhook verification only server-side; store raw event IDs for replay protection.
- Keep mock fallbacks working (unconfigured `VITE_SUPABASE_*` → bundled data) so the storefront never hard-fails — same pattern Squar2Cart uses.

## 9. Open decisions needing your approval

1. **Bookings category:** keep as a normal `preorder` category (recommended — zero extra schema), or remove before backend modelling. Audit report §11 has the findings.
2. **Guest checkout + tracking:** keep guest orders (nullable `user_id`) with tracking gated by order number + email — or require accounts? Recommendation: keep guest + email-gated tracking.
3. **`product_images` table vs `products.images[]` array:** table is more relational; array matches current `Product.images` shape and is simpler. Recommendation: table (proper FK/ordering, easier admin).
4. **`order_events` table vs `orders.timeline` jsonb:** same trade-off. Recommendation: table for admin/audit querying.
5. **Role in JWT via custom access-token hook:** cleaner RLS but adds a hook to maintain. Recommendation: `is_admin()` definer function first; revisit if lookups get hot.
6. **Stock decrement timing:** at order creation vs at paid (holds?). Recommendation: decrement on paid/confirmed via webhook (matches Squar2Cart's proven flow); COD commits on staff confirmation.
7. **`staff` role granularity:** single `admin` vs `staff`+`admin`. Recommendation: include `staff` in the enum now (cheap) even if unused.
8. **Currency storage:** integer ₦ (current convention everywhere) — recommended; only convert at gateway boundary (Paystack kobo).
9. **Coupon visibility:** expose `coupons` select to anon for client-side UX hints vs server-only validation (safer — prevents probing codes). Recommendation: server-only validation.
10. **Stray `product images/` folder** at repo root (unrelated "Ratel" assets, unreferenced): delete or move out — needs your confirmation since it may be intentional.
