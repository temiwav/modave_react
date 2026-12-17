# PROJECT ANALYSIS REPORT

**Project:** Modave (`modavereact`)  
**Repository:** `temiwav/modave_react`  
**Analysis date:** 2026-12-16  
**Scope:** Analysis-only audit of the checked-out repository. No application files were modified.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Repository Overview](#2-repository-overview)
3. [Tech Stack](#3-tech-stack)
4. [Application Architecture](#4-application-architecture)
5. [Folder and File Structure](#5-folder-and-file-structure)
6. [Routing and Pages](#6-routing-and-pages)
7. [Core User Flows](#7-core-user-flows)
8. [Admin Functionality](#8-admin-functionality)
9. [Data Model and Database](#9-data-model-and-database)
10. [Supabase Architecture](#10-supabase-architecture)
11. [Authentication and Authorization](#11-authentication-and-authorization)
12. [Security Audit](#12-security-audit)
13. [Payment and Checkout](#13-payment-and-checkout)
14. [Dependency and Package Analysis](#14-dependency-and-package-analysis)
15. [Testing and Quality](#15-testing-and-quality)
16. [Deployment and Infrastructure](#16-deployment-and-infrastructure)
17. [Documentation Review](#17-documentation-review)
18. [Code Quality and Maintainability](#18-code-quality-and-maintainability)
19. [Known Issues and Risks](#19-known-issues-and-risks)
20. [Missing Features and Incomplete Areas](#20-missing-features-and-incomplete-areas)
21. [Recommended Roadmap](#21-recommended-roadmap)
22. [Project Questions and Unknowns](#22-project-questions-and-unknowns)
23. [Final Project Health Assessment](#23-final-project-health-assessment)

---

## Evidence and Verification Standard

| Term used in this report | Meaning |
|---|---|
| **Verified by source** | Confirmed by reading source code, migrations, configuration, package files, or scripts in this checkout. |
| **Executed locally** | A command was run in this workspace and its result is recorded exactly. |
| **Historical evidence** | A report or document claims something was tested earlier; useful context, but not treated as current verification. |
| **Unverified** | Deployment/runtime behavior that could not be confirmed without installing dependencies or calling live services. |
| **Assumption / unknown** | A business or operational requirement not conclusively established by the repository. |

This report intentionally avoids credentials, tokens, secret values, private keys, and full private configuration. Hosted project identifiers and webhook URLs are treated as operational configuration rather than copied unnecessarily.

---

## 1. Executive Summary

Modave is a React single-page ecommerce application for a Nigerian portable-power business. It contains a customer-facing storefront, customer accounts, order tracking, checkout, online payments, cash-on-delivery commitment fees, and a substantial staff administration console.

The project is materially more advanced than the README suggests. The README still describes a Phase-1 mock-data frontend, while the repository now contains Supabase migrations, RLS policies, storage policies, Edge Functions, live service adapters, provider credential management, admin workflows, and payment reconciliation code. See `README.md:5-113`, `supabase/migrations/`, `supabase/functions/`, and `src/services/supabase/`.

### Current state

| Area | Assessment |
|---|---|
| Storefront | Mostly implemented and structurally complete. |
| Authentication | Implemented for email/password, profile hydration, password reset, and optional Google OAuth. |
| Database | Broad schema and migrations exist; substantial security controls are encoded in SQL. |
| Admin | Broadly implemented across catalogue, orders, customers, marketing, analytics, integrations, staff, settings, and audit logs. |
| Payments | Implemented for ALATPay and Bachs, but several deployment/lifecycle gaps need resolution before production. |
| Tests | Dedicated verification scripts exist, but there is no normal unit-test framework or CI-visible test command. |
| Deployment | Vercel SPA configuration exists; hosted Supabase deployment is documented but not verified in this audit. |

### Principal strengths

- Clear frontend service boundaries with strict live-mode order creation.
- Authoritative database-side pricing, stock validation, idempotency, and payment finalization.
- Strong use of PostgreSQL transactions, RLS, protected update triggers, provider-side verification, and webhook deduplication.
- Broad admin module coverage rather than placeholder screens.
- Secrets are kept out of browser configuration and provider credentials are intended to live in Supabase Vault.
- The lockfile audit reported zero known vulnerabilities.

### Principal risks

- Several Edge Functions that must be publicly reachable are absent from the repository's `functions.verify_jwt` map. If the committed configuration is the deployment source, guest payment initialization/verification and provider webhooks may fail before reaching function code. See `supabase/config.jsonc:452-460` and the comments in the payment/webhook function files.
- A paid payment can reactivate an order that staff already cancelled or refunded because `initialize-payment` and `finalize_payment_success` do not reject terminal order states. Evidence: `supabase/functions/initialize-payment/index.ts:160-210`, `supabase/migrations/20261209000000_payments.sql:301-400`.
- Stock is checked at order creation but reserved only after payment verification. Concurrent orders can oversell the same remaining stock, and a later payment may fail internal finalization after the provider has collected money.
- Some live service failures silently fall back to mock data or fake success, especially catalogue/admin/settings paths. `src/lib/supabase.ts:36-47`, `src/services/admin.ts:136-163`, `src/services/settings.ts:24-34`.
- The public tracking endpoint intentionally returns delivery metadata, including tracking number and tracking URL, without email verification. That is a privacy and support-risk trade-off that needs product approval.
- There is no current build/lint verification in this workspace because `node_modules` is absent; historical reports should not be treated as proof of the current tree.

### Immediate priorities

1. Reconcile Edge Function JWT/public-access configuration and redeploy in a controlled environment.
2. Add terminal-state guards to payment initialization and payment finalization.
3. Decide and implement a defensible stock reservation model for pending paid orders.
4. Remove or narrow live-error fallbacks so authorized users never see fake state after a backend failure.
5. Run the documented local Supabase smoke suite and a clean install/build in a disposable environment before production release.

---

## 2. Repository Overview

### Purpose

The application is an ecommerce web application for selling portable power stations, solar/charging products, and accessories in Nigeria. The business domain includes:

- Product catalogue and rich product specifications.
- Nationwide Nigerian delivery and local pickup.
- Online card/bank-transfer payments through ALATPay and Bachs.
- Cash-on-delivery with an upfront commitment fee.
- Guest and signed-in checkout.
- Order tracking, fulfilment metadata, and customer order history.
- Staff operations for catalogue, orders, customers, marketing, settings, staff roles, and provider credentials.

### Application type

- Frontend: browser SPA built with React, TypeScript, Vite, and Tailwind CSS.
- Backend: Supabase PostgreSQL, Auth, Storage, and Edge Functions.
- API boundary: Supabase PostgREST plus custom HTTPS Edge Functions.
- Deployment target: Vercel static SPA hosting plus hosted Supabase.

### Maturity

The project is best classified as **late development / pre-production beta**, not early scaffolding and not fully production-ready:

- Large portions of real backend functionality are implemented.
- The service and database design is sophisticated.
- Documentation and migration history suggest rapid iteration.
- Critical operational and payment-edge-case validation remains outstanding.
- Automated testing is script-based rather than a conventional repeatable test suite.

### Target users and roles

| User | Access model |
|---|---|
| Guest | Browse, cart, checkout, guest order, public tracking. |
| Customer | Guest capabilities plus account, orders, profile. |
| `content_manager` | Catalogue/content management according to permission matrix. |
| `manager` | Catalogue plus orders/settings-level operational capabilities. |
| `admin` | Broad admin access, but not `super_admin` assignment. |
| `super_admin` | Full access including staff role and credential management. |

Role helpers and the matrix are implemented in `supabase/migrations/20261210000000_power_station_rebuild.sql:23-77` and documented in `docs/ADMIN-BOOTSTRAP.md:16-25`.

---

## 3. Tech Stack

### Frontend

| Technology | Evidence | Purpose |
|---|---|---|
| TypeScript | `tsconfig.app.json` | Static typing. |
| React 19.3.1 | `package.json:12-30`, `package-lock.json:2741-2757` | UI framework. |
| React Router 7 | `package.json`, `src/App.tsx:64-140` | SPA routing. |
| Vite 8.4.1 | `vite.config.ts:7-11`, `package-lock.json:2967-2985` | Dev/build tooling; requires Node `^20.19` or `>=22.12`. |
| Tailwind CSS 4.3.5 | `package.json`, `vite.config.ts` | Styling through the Vite plugin. |
| Lucide React | `package.json`, widespread page imports | Icons. |
| Custom context providers | `src/context/` | Auth, cart, wishlist, toast, storefront UI state. |
| `@/` path alias | `vite.config.ts:7-11`, `tsconfig.app.json` | Internal imports. |

### Backend and infrastructure

| Technology | Evidence | Purpose |
|---|---|---|
| Supabase PostgreSQL | `supabase/migrations/*` | Persistence and business logic. |
| Supabase Auth | `src/services/supabase/auth.service.ts`, `docs/GOOGLE-OAUTH.md` | Email/password, sessions, Google OAuth. |
| Supabase Storage | `supabase/migrations/20261208000002_storage.sql`, `src/services/supabase/admin.service.ts:213-240` | Public media bucket. |
| Supabase Edge Functions / Deno | `supabase/functions/*/index.ts` | Trusted order, tracking, payment, webhook, upload, staff, and credential operations. |
| Supabase Vault | `supabase/migrations/20261210000000_power_station_rebuild.sql:138-240` | Provider credential storage/retrieval. |
| Vercel | `vercel.json` | SPA rewrite and hosting. |

### Payment integrations

| Provider | Frontend | Backend | Flow |
|---|---|---|---|
| ALATPay | Hosted popup and bank-transfer virtual accounts | `initialize-payment`, `verify-payment`, `alatpay-webhook` | Popup callback or VA → server verification → order finalization. |
| Bachs | Hosted checkout redirect | `initialize-payment`, `verify-payment`, `bachs-webhook` | Redirect checkout → provider verification/webhook → finalization. |
| COD | Order total + commitment percentage | `create-order`, `finalize_payment_success`, `update-order-status` | Commitment fee collected online; balance expected on delivery. |

### Development and quality tooling

| Tool | Evidence | Status |
|---|---|---|
| npm / package-lock | `package.json`, `package-lock.json` | Lockfile present. |
| Oxlint | `package.json`, `.oxlintrc.json` | Configured; current run blocked by absent dependencies. |
| TypeScript project refs | `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | `tsc -b` in build. |
| esbuild | `package.json` | Present as a dev dependency and Vite peer. |
| Supabase CLI | `package.json` | Dev dependency for local backend work. |
| Custom smoke/E2E scripts | `scripts/*.mjs` | Present; remote/payment scripts not executed in this audit. |

---

## 4. Application Architecture

### Architectural pattern

The repository uses a **modular SPA + backend-for-frontend Edge Functions** pattern rather than MVC or a traditional monolith:

- React pages and components form the presentation layer.
- Context providers hold client-side session, cart, wishlist, and UI state.
- `src/services/*` expose stable domain APIs.
- `src/services/supabase/*` implement those APIs against Supabase.
- Mock implementations remain for unconfigured/demo mode.
- Supabase PostgreSQL functions enforce trusted commerce and payment rules.
- Edge Functions isolate service-role operations and provider secrets from the browser.

### Two runtime modes

| Mode | Trigger | Behavior |
|---|---|---|
| Configured live mode | `VITE_SUPABASE_URL` starts with `http` and `VITE_SUPABASE_PUBLISHABLE_KEY` exists | Uses Supabase Auth, database tables, Edge Functions, and provider-backed flows. |
| Demo/mock mode | Public Supabase env missing | Uses bundled data and `localStorage`; admin stays open as a UX demo. |

Detection and the lazy singleton are in `src/lib/supabase.ts:9-28`. The demo/open admin gate is explicit in `src/components/admin/AdminShell.tsx:187-209`.

### Important boundary distinction

There are two fallback styles:

- `catalogService` chooses mock only when Supabase is unconfigured; configured failures do **not** silently use mock data (`src/services/catalog.ts:15-20`, `:85-104`).
- `withFallback()` catches **any** remote error, not only missing-backend errors, and invokes the mock path (`src/lib/supabase.ts:36-47`). Admin catalogue and settings use this wider fallback, which can mask real authorization/network failures.

### Request/data flow

```mermaid
flowchart LR
    UI[React pages/components] --> CTX[Context providers]
    UI --> SVC[Domain services<br/>src/services]
    CTX --> SVC
    SVC -->|Supabase configured| SB[S/Supabase services]
    SVC -->|Unconfigured| MOCK[Mock services/data/localStorage]
    SB --> DB[(PostgreSQL + RLS + RPC)]
    SB --> EF[Edge Functions]
    EF --> DB
    EF --> VAULT[(Supabase Vault)]
    EF --> PAY[Payment providers]
    PAY --> WH[Provider webhooks]
    WH --> EF
```

### Trust boundary

The browser is intentionally not trusted for pricing, payment completion, staff authorization, or provider credentials:

- `create_order` re-prices products, checks stock, validates coupons and delivery fields inside a PostgreSQL transaction (`supabase/migrations/20261209000000_payments.sql:51-300`).
- Payment success is finalized only by `finalize_payment_success`, which checks amount/currency/provider and deduplicates events (`supabase/migrations/20261209000000_payments.sql:301-421`).
- Role changes are protected by profile triggers and service-side functions.

---

## 5. Folder and File Structure

```text
Modave Shop/
├── docs/                    # Operational/setup documentation
├── public/                  # Static assets served by Vite
├── reports/                 # Historical phase/audit reports
├── scripts/                 # Smoke, E2E, payment and seed-generation scripts
├── src/
│   ├── components/          # Reusable storefront/admin/layout/product/UI components
│   ├── config/              # Site identity, commerce rules, navigation
│   ├── context/             # React state providers
│   ├── data/                # Bundled mock catalogue/content/admin data
│   ├── hooks/               # Async/page/settings helpers
│   ├── lib/                 # Cart math, delivery fees, validation, storage, Supabase client
│   ├── pages/
│   │   ├── account/         # Customer account pages
│   │   ├── admin/           # Staff administration pages
│   │   ├── auth/            # Login/register/password flows
│   │   ├── content/         # Informational/legal/blog/404 pages
│   │   └── storefront/      # Storefront shopping/checkout/tracking pages
│   ├── services/
│   │   └── supabase/        # Live service adapters and row/domain mappers
│   └── types/               # Domain types and generated database types
├── supabase/
│   ├── functions/           # Edge Functions
│   ├── migrations/          # Ordered SQL migrations
│   ├── config.jsonc         # Local Supabase config
│   └── seed.sql             # Generated non-auth seed data
├── package.json             # Dependencies and scripts
├── vite.config.ts           # Vite/Tailwind/alias config
├── vercel.json              # SPA rewrite
└── README.md                # Stale Phase-1-oriented overview
```

### Important directories

| Path | Responsibility |
|---|---|
| `src/services` | Stable application service boundaries. |
| `src/services/supabase` | Live implementations; pages should not call Supabase directly. |
| `src/context` | Session/cart/wishlist/toast/UI hydration and actions. |
| `src/config` | Commerce constants, delivery fees, payment method labels, navigation. |
| `src/data` | Demo-mode catalogue/content; not the source of truth in live mode. |
| `supabase/migrations` | Database schema, RLS, storage, payment, role, audit evolution. |
| `supabase/functions` | Server-side HTTP operations and payment/provider integrations. |
| `scripts` | Operational verification and seed generation; several scripts mutate a backend. |
| `reports` | Historical evidence; not authoritative for current runtime status. |

---

## 6. Routing and Pages

Routes are declared centrally in `src/App.tsx:64-140`.

### Storefront/public routes

| Route | Component | Protection | Notes |
|---|---|---|---|
| `/` | `HomePage` | None | Catalogue, featured content, newsletter UI. |
| `/shop` | `ShopPage` | None | Product listing and filtering. |
| `/shop/:category` | `ShopPage` | None | Unknown categories appear to fall back to the catalogue. |
| `/product/:slug` | `ProductDetailPage` | None | Product detail/specifications. |
| `/cart` | `CartPage` | None | Local cart. |
| `/wishlist` | `WishlistPage` | None | Local wishlist. |
| `/compare` | `ComparePage` | None | Local comparison list, max 4. |
| `/checkout` | `CheckoutPage` | None | Guest or signed-in checkout. |
| `/order-confirmation/:orderNumber` | `OrderConfirmationPage` | None | Local recent order or public tracking projection. |
| `/track-order` | `TrackOrderPage` | None | Public status; email unlocks details. |

### Authentication and account routes

| Route | Component | Protection | Notes |
|---|---|---|---|
| `/login` | `LoginPage` | Guest-oriented | Email/password and Google OAuth button. |
| `/register` | `RegisterPage` | Guest-oriented | Creates Supabase Auth user and profile in live mode. |
| `/forgot-password` | `ForgotPasswordPage` | Guest-oriented | Sends reset link. |
| `/reset-password` | `ResetPasswordPage` | Supabase recovery session required in practice | Updates password. |
| `/account` | `AccountLayout` + `AccountDashboard` | `AccountLayout` redirects unsigned users | Account summary. |
| `/account/orders` | `OrdersPage` | Authenticated customer | `listUserOrders`. |
| `/account/orders/:orderNumber` | `OrderDetailPage` | Route-level auth only | Uses public `getByNumber`; does not enforce ownership in this handler. |
| `/account/addresses` | `AddressesPage` | Authenticated customer | Displays one session address only; add is disabled. |
| `/account/profile` | `ProfilePage` | Authenticated customer | Name/phone update. |

### Admin routes

All `/admin/*` child routes sit under `RequireAdmin` and `AdminShell` (`src/App.tsx:74-93`). `RequireAdmin` is UX-only; RLS/functions enforce real authorization (`src/components/admin/AdminShell.tsx:187-209`).

| Route | Module |
|---|---|
| `/admin` | Dashboard |
| `/admin/products` | Product CRUD/images/archive/delete |
| `/admin/categories` | Category taxonomy |
| `/admin/brands` | Brand taxonomy |
| `/admin/orders` | Order list/status transitions |
| `/admin/orders/:orderId` | Order detail/status/fulfilment |
| `/admin/customers` | Customer list/status/order history |
| `/admin/coupons` | Coupon management |
| `/admin/banners` | Banner management/images |
| `/admin/ads` | Advertising expense log |
| `/admin/notifications` | Broadcast/audience notification records |
| `/admin/analytics` | Sales/order/customer analytics |
| `/admin/integrations` | Provider settings, credentials, COD, webhooks, health |
| `/admin/staff` | Staff role management |
| `/admin/settings` | Store/contact/branding/settings |
| `/admin/audit-logs` | Audit log |

### Content and wildcard

| Route | Component |
|---|---|
| `/about` | `AboutPage` |
| `/contact` | `ContactPage` |
| `/faq` | `FaqPage` |
| `/terms` | `TermsPage` |
| `/privacy-policy` | `PrivacyPage` |
| `/blog`, `/blog/:slug` | `BlogPage`, `BlogDetailPage` |
| `*` | `NotFoundPage` |

---

## 7. Core User Flows

### 7.1 Browse catalogue

1. Home/shop pages call `catalogService.list`, `listCategories`, `listBrands`, or `listBlogPosts`.
2. `catalogService` chooses the Supabase implementation only when configured; otherwise bundled mock data (`src/services/catalog.ts:15-20`, `:85-104`).
3. The live implementation queries active products/categories/brands and related images through PostgREST (`src/services/supabase/catalog.service.ts:42-160`).

**Status:** Implemented by source; runtime unverified in this audit.

### 7.2 Product detail

- Route resolves by slug using `catalogService.getBySlug`.
- Product rows map relational category/brand/image data into `Product` (`src/services/supabase/mappers.ts:23-51`).
- Structured specs are stored in `products.specifications` JSONB.

### 7.3 Cart

- `CartProvider` persists cart lines in namespaced `localStorage`.
- It rehydrates product IDs through `catalogService.getByIds` and filters invalid/missing items.
- `isPurchasableProductId()` only permits UUID product IDs in live mode (`src/lib/cart.ts:5-7`).
- Totals are client-side estimates only; server pricing remains authoritative (`src/lib/cart.ts:96-107`).

### 7.4 Checkout

1. `CheckoutPage` validates contact, delivery, state, payment method, and coupon input (`src/lib/validation.ts:45-58`).
2. `orderService.placeOrder` sends product IDs/quantities, customer/address, delivery/payment method, coupon, notes, client total, and one idempotency key (`src/pages/storefront/CheckoutPage.tsx:140-166`; `src/services/supabase/orders.service.ts:89-115`).
3. The `create-order` function calls transactional `create_order`.
4. On order creation the page starts payment, clears cart after provider initiation, and routes to confirmation/retry.

### 7.5 Guest vs authenticated order

- Guest: `user_id` is null; ownership for tracking/payment is proved with the checkout email.
- Authenticated: JWT user must match `orders.user_id`; `create_order` binds the order to `auth.uid()` when provided.
- In both modes the DB does the same pricing and idempotency checks.

### 7.6 Payment

- `initializePayment` calls `initialize-payment` and gets a reference, amount, mode, and provider launch details (`src/services/payments.service.ts:64-80`).
- ALATPay supports hosted popup and bank-transfer virtual account; Bachs redirects to hosted checkout.
- Payment context is stored in `sessionStorage` so redirects/refreshes can reconcile (`src/services/payments.service.ts:126-159`).
- `OrderConfirmationPage` never trusts redirect/popup success; it calls `verify-payment` and polls while pending (`src/pages/storefront/OrderConfirmationPage.tsx:49-76`).

### 7.7 COD

- COD is enabled/restricted through `store_settings.payments` and validated again server-side.
- The frontend calculates commitment and balance for display (`src/pages/storefront/CheckoutPage.tsx:285-311`).
- The DB calculates the authoritative commitment fee and stores `cod_commitment_fee`, `cod_balance`, and `commitment_fee_status` (`supabase/migrations/20261208000000_init_schema.sql:280-284`; `20261209000000_payments.sql:51-300`).
- Paying the commitment uses a normal payment transaction with `kind='commitment'`.

### 7.8 Order tracking

- `track-order` is intentionally public and format-validates order numbers.
- Without proof it returns a minimal order projection; matching email or a valid owner/staff JWT returns the detailed row (`supabase/functions/track-order/index.ts:128-218`).
- The public projection currently includes delivery method, city/state, tracking number, carrier, tracking URL, timestamps, statuses, item count, and timeline.

### 7.9 Account order history

- `OrdersPage` calls `orderService.listUserOrders(session.uid)`.
- The live service queries `orders` by `user_id`, relying on RLS (`src/services/supabase/orders.service.ts:133-141`).
- Order detail uses `getByNumber`, which first checks local recent orders and then calls public tracking (`src/services/supabase/orders.service.ts:126-131`).

### 7.10 Admin order operations

- Admin lists orders through RLS (`supabaseAdminOrders.list`, `src/services/supabase/admin.service.ts:341-350`).
- Status changes go through `update-order-status` → `update_order_status`, preserving server transition rules, payment side effects, stock restoration, and audit events (`src/services/supabase/admin.service.ts:362-365`).
- Fulfilment metadata uses a direct update, but `protect_order_fields` limits staff-editable fields (`src/services/supabase/admin.service.ts:367-391`; `supabase/migrations/20261212000000_admin_completion.sql:115-143`).

---

## 8. Admin Functionality

### Module inventory

| Module | Implementation | Data path | Limitations / notes |
|---|---|---|---|
| Dashboard | Broadly implemented | `adminStats.dashboard()` reads orders/items/profiles/products/audit | Loads limited row sets and computes client-side; no server aggregation. |
| Products | Broadly implemented | `products`, `product_images`, storage | Mock fallback can mask live failures; direct uploads bypass the dedicated Edge Function. |
| Categories/brands | Implemented | `categories`, `brands` | RLS-backed writes. |
| Orders | Implemented | `orders`, `order_items`, `order_events`, `update-order-status` | No detail parameter UI for status events; no bulk operations. |
| Customers | Implemented | `profiles`, `orders`, `manage-staff` for suspension | Customer order spend is calculated over bounded row counts. |
| Coupons | Implemented | `coupons` | No rich redemption analytics screen. |
| Banners | Implemented | `banners`, media storage | Uses direct storage upload. |
| Ads | Implemented | `ad_expenses` | Record-only workflow. |
| Notifications | Implemented | `notifications` | Admin can create/list/delete records; no storefront notification inbox observed. |
| Analytics | Implemented | Orders/customers aggregation in browser | Bounded data and client-side aggregation; may become inaccurate at scale. |
| Integrations | Implemented | `store_settings`, `manage-provider-credentials`, `health` | Credential values masked; function JWT config needs reconciliation. |
| Staff | Implemented | `manage-staff`, `assign_staff_role` | UI offers all roles; server enforces admin/super_admin hierarchy. |
| Settings | Implemented | `store_settings` | Settings update can fake success in mock fallback after remote failure. |
| Audit logs | Implemented | `audit_logs` | Admin-only read per policy/docs. |

### Role gating

- `RequireAdmin` allows any staff-tier session into the shell.
- Navigation uses role checks for UX.
- The enforced matrix is in `can_manage_catalog`, `can_manage_settings`, `is_admin`, and function checks.
- Staff assignment has hierarchy rules and prevents the last `super_admin` demotion (`supabase/migrations/20261210000000_power_station_rebuild.sql:78-136`).

### Image upload

Two paths exist:

1. `admin-upload-image` Edge Function performs authenticated staff checks, folder allowlisting, size checks, extension checks, and image magic-byte validation (`supabase/functions/admin-upload-image/index.ts:27-99`).
2. The admin product/banner services currently upload directly to the `media` bucket using the anon-tier client and RLS (`src/services/supabase/admin.service.ts:213-240`, `:551-561`).

The second path bypasses the stronger Edge Function validation and folder restrictions. This is a confirmed implementation inconsistency.

### Mock-mode limitations

- Product catalogue operations are in-memory only.
- Image upload returns false without live Supabase.
- Staff/credential operations return explicit unconfigured errors.
- Operational modules throw when Supabase is not configured (`src/services/admin.ts:198-205`).
- `RequireAdmin` intentionally leaves demo admin open (`AdminShell.tsx:187-196`).

---

## 9. Data Model and Database

### Migration order

| Migration | Main responsibility |
|---|---|
| `20261208000000_init_schema.sql` | Core schema, helper functions, auth trigger, orders, inventory, settings, initial `create_order` and `update_order_status`. |
| `20261208000001_rls.sql` | RLS enablement and owner/staff/admin policies; protected profile/order fields. |
| `20261208000002_storage.sql` | Public `media` bucket and staff write policies. |
| `20261209000000_payments.sql` | Payment transaction extensions and authoritative `create_order`, `finalize_payment_success`, `finalize_payment_failure`. |
| `20261210000000_power_station_rebuild.sql` | Expanded roles, permission helpers, provider secret RPCs, COD state enforcement, settings/coupon policies. |
| `20261212000000_admin_completion.sql` | Profile email, operations policies, protected order update trigger, contact/branding settings, contact messages, audit triggers. |

### Main entities

| Entity | Key fields / constraints | Relationships |
|---|---|---|
| `profiles` | 1:1 `auth.users`, `full_name`, `email`, `phone`, `role`, `status` | Referenced by addresses, orders, notifications, audit logs, expenses. |
| `addresses` | User-owned postal address fields | `user_id → profiles`. |
| `categories`, `brands` | Unique slug/name, active/featured/sort data | Referenced by products. |
| `products` | Slug unique, price/stock >=0, status/tags/specifications/images | Category/brand FKs; order items; product images; inventory. |
| `product_images` | URL, sort order, primary flag | Product cascade. |
| `coupons` | Code, percentage/fixed constraints, dates, usage | Orders and redemptions. |
| `orders` | Unique order number/idempotency, status checks, totals, COD fields, fulfilment, address JSONB | User/profile optional; items/events/transactions/redemptions/movements. |
| `order_items` | Snapshot name/image/price/quantity/total | Order cascade; product set null. |
| `order_events` | Event/label/description/actor/timestamp | Order cascade. |
| `payment_transactions` | Unique reference, provider/kind/amount/status/provider IDs | Order cascade. |
| `webhook_events` | `(provider,event_id)` PK | Replay protection. |
| `coupon_redemptions` | Unique `(coupon_id,order_id)` | Coupon/order/user. |
| `inventory_movements` | Signed delta and constrained reason | Product cascade; order set null. |
| `payment_settings`, `provider_secret_refs` | Provider config/Vault refs | Server-only by policy. |
| `store_settings` | Boolean singleton `id=true` | Store configuration. |
| `contact_messages` | Public insertable message record | Staff-only read/manage. |
| `ad_expenses`, `notifications`, `audit_logs`, `banners`, `blog_posts`, `faqs`, `testimonials` | Operational/content entities | Mostly staff-governed. |

### Relationships diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : creates
    PROFILES ||--o{ ADDRESSES : owns
    PROFILES ||--o{ ORDERS : places
    PROFILES ||--o{ NOTIFICATIONS : receives
    PROFILES ||--o{ AUDIT_LOGS : acts
    CATEGORIES ||--o{ PRODUCTS : groups
    BRANDS ||--o{ PRODUCTS : supplies
    PRODUCTS ||--o{ PRODUCT_IMAGES : has
    PRODUCTS ||--o{ ORDER_ITEMS : purchased_as
    PRODUCTS ||--o{ INVENTORY_MOVEMENTS : changes
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_EVENTS : timeline
    ORDERS ||--o{ PAYMENT_TRANSACTIONS : attempts
    ORDERS ||--o{ COUPON_REDEMPTIONS : redeems
    ORDERS ||--o{ INVENTORY_MOVEMENTS : reserves_or_restores
    COUPONS ||--o{ COUPON_REDEMPTIONS : used_by
    STORE_SETTINGS ||--|| STORE_SETTINGS : singleton
```

### Constraints, indexes, triggers

- Strong status and non-negative amount checks on orders/items/transactions (`init_schema.sql:255-345`).
- Useful lookup indexes exist for orders by user/status/date/email, products by category/brand/active/tags, order items/events, transaction order/provider/session, profile role.
- `handle_new_user` creates a customer profile on auth signup (`init_schema.sql:55-70`; revised `admin_completion.sql:30-50`).
- `update_updated_at` triggers cover major mutable tables (`init_schema.sql:421-431`).
- `protect_profile_role` prevents client-side role/status escalation.
- `protect_order_fields` rejects unauthorized updates to financial, identity, payment, status, COD, and idempotency fields (`admin_completion.sql:115-143`).
- `enforce_cod_allowed_states` validates COD state rules at the DB level (`power_station_rebuild.sql:242-284`).
- `audit_admin_change` records direct authenticated staff writes (`admin_completion.sql:178-219` and later triggers).

### Trusted RPCs

| RPC | Purpose |
|---|---|
| `create_order` | Transactional order creation, validation, pricing, coupon redemption, COD setup, events. |
| `update_order_status` | Transition map, timestamps, COD paid-on-delivery handling, stock restoration, audit/events. |
| `finalize_payment_success` | Verify/update transaction and order; reserve stock once. |
| `finalize_payment_failure` | Mark failed/cancelled/expired/abandoned attempts without clobbering success. |
| `assign_staff_role` | Hierarchical staff role assignment and audit. |
| Provider secret RPCs | Store/list/delete/reveal provider secrets from Vault under staff permissions. |

### Data model concerns

- `addresses` exists, has RLS, and receives `updated_at` trigger coverage, but the frontend never reads or writes it. Checkout stores address JSONB on `orders`, and the account Addresses page only renders a session-customer address. Confirmed unused/disconnected in current app paths.
- `notifications` can store audience broadcasts, but no customer-facing inbox/read flow was found.
- `inventory_movements` records payment reservation/cancellation but direct admin product stock edits do not create movement rows.
- Product deletion is prevented by `order_items.product_id` FK only when referenced; admin correctly suggests archiving (`admin.service.ts:189-199`).
- The `order_status='paid'` value is valid in the check constraint but not reachable through the current transition map; `finalize_payment_success` moves paid prepaid orders to `processing`.

---

## 10. Supabase Architecture

### Client initialization

- `src/lib/supabase.ts` is the single Supabase SDK boundary.
- Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are expected (`src/lib/supabase.ts:9-27`).
- The client is lazily created and throws a descriptive error when unconfigured.

### RLS

- RLS is enabled across commerce, catalogue, content, payment, operational, and settings tables (`20261208000001_rls.sql:1-38`).
- Public reads are deliberately limited to active/public content.
- Owner reads/updates apply to profiles, addresses, orders, and redemptions.
- Staff/admin policies govern catalogue, orders, payments, contact, inventory, webhooks, audit, and settings.
- Service-role functions bypass RLS where necessary but must enforce ownership/roles internally.

### Storage

- `media` is public-read, capped at 5 MiB, with a broad image MIME allowlist (`20261208000002_storage.sql:15-36`).
- Direct storage writes are allowed to staff-tier authenticated users.
- The dedicated upload function performs additional validation but is not used by current admin service methods.

### Edge Function inventory

| Function | Config `verify_jwt` | Auth required inside handler | Purpose | Static status |
|---|---:|---|---|---|
| `health` | `false` | No | Public health/provider configuration flags | Implemented. |
| `create-order` | `false` | Optional user JWT/email binding | Public order creation | Implemented. |
| `track-order` | `false` | Optional user JWT or email | Public tracking projection/full detail | Implemented. |
| `admin-upload-image` | `true` | Staff | Validated media upload | Implemented but not used by admin services. |
| `update-order-status` | `true` | Staff | Trusted order status transition | Implemented. |
| `initialize-payment` | **not listed** | Optional caller JWT or order email | Create provider attempt/session | Implemented; public-access config unclear. |
| `verify-payment` | **not listed** | Owner/staff JWT or order email | Verify/finalize an attempt | Implemented; public-access config unclear. |
| `alatpay-webhook` | **not listed** | Provider signature/IP | ALATPay asynchronous settlement | Implemented; public-access config unclear. |
| `bachs-webhook` | **not listed** | Provider signature | Bachs asynchronous settlement | Implemented; public-access config unclear. |
| `manage-staff` | **not listed** | Admin/super_admin | List staff, assign roles, customer status | Implemented. |
| `manage-provider-credentials` | **not listed** | Admin/super_admin | Vault-backed credential list/set/delete | Implemented. |

Only five functions are explicitly configured in `supabase/config.jsonc:452-460`. The source comments state that payment and webhook functions are public-by-design and that management functions are protected. Because `verify_jwt` defaults to enabled in Supabase when not overridden, the missing entries are a deployment-critical uncertainty or defect if this config is authoritative.

### Edge Function endpoint inventory

All functions support CORS preflight and reject non-matching methods; functional requests are `POST` except `health`, which is `GET`. Responses are JSON envelopes using `ok` plus operation-specific fields or `reason`.

| Endpoint | Method | Caller authorization | Request body/parameters | Response contract | Implementation status |
|---|---|---|---|---|---|
| `/functions/v1/health` | `GET` | Public | None | `{ ok, database, providers: { alatpay, bachs } }` | Implemented. |
| `/functions/v1/create-order` | `POST` | Public; optional customer JWT | `lines`, `customer`, `paymentMethod`, `deliveryMethod`, optional address/coupon/notes, `idempotencyKey`, `clientTotal` | `{ ok, order, items }` or `{ ok:false, reason }` | Implemented. |
| `/functions/v1/track-order` | `POST` | Public; email or owner/staff JWT unlocks details | `{ orderNumber, email? }` | `{ ok, order, timeline?, details? }` or not-found envelope | Implemented. |
| `/functions/v1/initialize-payment` | `POST` | Guest email proof, owner JWT, or staff JWT | `{ orderNumber, provider, email?, alatpayMode? }` | `{ ok, provider, mode, reference, amount, currency, authorizationUrl?, alatpay?, virtualAccount? }` | Implemented; public gateway config uncertain. |
| `/functions/v1/verify-payment` | `POST` | Owner/staff JWT or matching order email | `{ reference, email?, transactionId? }` | `{ ok, status, orderNumber?, orderStatus?, paymentStatus?, commitmentFeeStatus?, reference? }` | Implemented; public gateway config uncertain. |
| `/functions/v1/alatpay-webhook` | `POST` | Provider shared-key header or configured IP allowlist | Provider transaction payload/reference | `{ ok:true }`, ignored/unprocessed envelope, or HTTP failure | Implemented; public gateway config uncertain. |
| `/functions/v1/bachs-webhook` | `POST` | Provider `x-webhook-signature` HMAC | Bachs event/session payload | `{ ok:true }`, duplicate/ignored envelope, or HTTP failure | Implemented; public gateway config uncertain. |
| `/functions/v1/admin-upload-image` | `POST` | Staff-tier user JWT | `multipart/form-data`: `file`, `folder` | `{ ok, path, url }` | Implemented but not called by current admin upload services. |
| `/functions/v1/update-order-status` | `POST` | Staff-tier user JWT | `{ orderId, status, detail? }` | `{ ok, ...update_order_status result }` | Implemented. |
| `/functions/v1/manage-staff` | `POST` | `admin`/`super_admin` for list/assign; ops roles for customer status | `{ action:'list' }`, `{ action:'assign', userId, role }`, or `{ action:'set_status', userId, status }` | `{ ok, staff?/role?/status? }` | Implemented. |
| `/functions/v1/manage-provider-credentials` | `POST` | `admin`/`super_admin` JWT | `{ action:'list' }`, `{ action:'set', provider, key, value }`, or `{ action:'delete', provider, key }` | `{ ok, secrets? }`; only masked values returned | Implemented. |

### Deployment caveat

`docs/SUPABASE.md` documents that migrations, seed data, and Edge Functions were deployed to a hosted Supabase project and warns that hosted migration timestamps differ from local filenames. That difference must be reconciled before `supabase db push`; otherwise migrations could be reapplied. This was not runtime-verified.

---

## 11. Authentication and Authorization

### Feature inventory

| Feature | Status | Evidence / notes |
|---|---|---|
| Registration | Complete in code | Supabase `signUp`, profile via trigger. Mock mode creates local session. |
| Login | Complete in code | Email/password; Google OAuth conditional. |
| Logout | Complete in code | Supabase or mock session removal. |
| Email verification | Partially configured/unknown | Local config sets `enable_confirmations=false` (`supabase/config.jsonc:253-263`). Hosted setting unknown. |
| Password hashing | Delegated | Supabase Auth; no app-level hashing needed. |
| Forgot password | Implemented | `requestPasswordReset`; reset page exists. |
| Password reset | Implemented | `updatePassword` uses recovery session. |
| Refresh/session handling | Delegated | Supabase Auth listener and hydration (`AuthProvider.tsx:47-65`). |
| Google OAuth | Frontend implemented; provider setup manual | `docs/GOOGLE-OAUTH.md:1-64`. Hosted enablement unverified. |
| Role-based authorization | Implemented | Profiles role + RLS + staff functions. |
| Permission-based authorization | Partially implemented | Role-derived capabilities rather than arbitrary permission rows. |
| Account suspension | Implemented server-side | `profiles.status` and `manage-staff` customer status action. |
| Account lockout | Delegated/config unknown | Supabase Auth rate limits exist; local config has basic limits. |
| MFA | Not enabled locally | `supabase/config.jsonc:351-376`. Hosted status unknown. |
| Anonymous sign-in | Disabled | `supabase/config.jsonc:206-208`. |
| Admin bootstrap | Documented secure service-side flow | `docs/ADMIN-BOOTSTRAP.md:27-53`. |

### Authorization model

- `is_staff()` covers active manager/content_manager/admin/super_admin.
- `is_admin()` covers active admin/super_admin.
- `can_manage_catalog()` covers content/catalogue roles.
- `can_manage_settings()` covers manager/admin/super_admin.
- `assign_staff_role` limits admin to non-super-admin roles and allows only super_admin to grant/revoke super_admin (`power_station_rebuild.sql:78-136`).
- Protected triggers prevent profile role/status changes and order financial/status tampering.

### Session/profile behavior

- Initial Supabase session hydration is asynchronous and blocks route decisions through `isReady` (`AuthProvider.tsx:36-65`).
- If an auth user exists but no profile row is found, the service falls back to a metadata-derived customer profile so sign-in does not wedge (`src/services/supabase/auth.service.ts:13-31`).
- This fallback is resilient but means a missing profile is not surfaced as a provisioning error.

### Local auth config issue

`supabase/config.jsonc` sets `site_url` to `http://127.0.0.1:3000` and an `https://127.0.0.1:3000` redirect URL (`supabase/config.jsonc:185-194`), while the Vite dev server conventionally runs on `http://localhost:5173`. Password reset/OAuth redirects may be wrong for local development unless overridden elsewhere.

---

## 12. Security Audit

This is a preliminary code-level review, not a certification.

### Security controls observed

- No `dangerouslySetInnerHTML`, `innerHTML`, or `eval(` matches in `src`.
- Both `target="_blank"` occurrences use `rel="noopener noreferrer"`.
- `.gitignore` ignores `.env*` while allowing `.env.example`.
- `.env.example` contains only browser-safe public variables.
- Service-role credentials are not embedded in frontend code.
- Provider secret values are intended to be Vault-backed and masked in admin UI.
- Payment completion is provider-verified server-side.
- Webhook events are deduplicated by primary key.
- Order pricing and coupon validation are server-side.
- RLS is enabled broadly, and sensitive tables have deny-by-default access unless explicitly opened.
- Storage writes are staff-only by policy; media is public-read.
- Profile role/status and order protected fields are trigger-enforced.
- Admin shell explicitly documents frontend route gating as UX-only.

### Findings

| Severity | Finding | Evidence | Recommended action |
|---|---|---|---|
| **High** | Guest payment and provider webhook functions lack committed `verify_jwt=false` entries. If defaults apply, payment init/verify and webhooks can be rejected before handler code. | `supabase/config.jsonc:452-460`; function comments in `initialize-payment`, `verify-payment`, `alatpay-webhook`, `bachs-webhook` | Add explicit function config only where appropriate and redeploy; verify unauthenticated guest and webhook calls in staging. |
| **High** | Payment initialization/finalization does not guard cancelled/refunded/delivered order state; a later successful payment can move a terminal order back to processing. | `initialize-payment/index.ts:160-210`; `finalize_payment_success` in `20261209000000_payments.sql:301-400` | Reject new attempts for terminal orders; make finalization flag paid-terminal conflicts for staff review rather than reopening them blindly. |
| **High** | Stock is only checked at order creation and decremented at payment finalization. Concurrent pending orders can oversell; a provider-charged order can fail finalization if stock later goes negative. | `create_order` locking/checking at `20261209000000_payments.sql:51-300`; stock decrement at `:365-370` | Choose reservation-at-order with expiry, or atomic recheck/failure/refund workflow at finalization. |
| **Medium** | `withFallback` catches every remote error, not only missing backend/schema errors, so configured-mode admin/settings/catalogue operations can silently switch to mock or fake success. | `src/lib/supabase.ts:36-47`; `src/services/admin.ts:136-163`; `src/services/settings.ts:24-34` | Restrict fallback to known unconfigured/deployment errors; never fake writes; surface permission/network failures. |
| **Medium** | Public tracking leaks delivery metadata and all timeline entries based only on a formatted order number. It includes tracking number, carrier, tracking URL, city/state, and item count. | `track-order/index.ts:128-218`; `src/pages/storefront/TrackOrderPage.tsx:77-130` | Return coarse status only without email/owner; withhold tracking identifiers and timeline detail behind ownership proof. |
| **Medium** | Staff direct storage uploads bypass `admin-upload-image` validation and path allowlisting; bucket allows SVG while the trusted function only allows JPEG/PNG/WebP magic bytes. | `admin.service.ts:213-240`, `:551-561`; `admin-upload-image/index.ts:27-99`; `20261208000002_storage.sql:15-36` | Route uploads through the Edge Function or replicate validation/path rules in RLS-safe server code; consider removing SVG. |
| **Medium** | Public endpoint rate limiting is per IP within a single isolate and resets on redeploy/restart; no durable global abuse protection/CAPTCHA was found. | `create-order/index.ts:73-78`; `track-order/index.ts:49-62`; `initialize-payment/index.ts:109-112`; `verify-payment/index.ts:65-68` | Add platform/WAF rate limits, durable counters, or bot protection for public order/payment/contact surfaces. |
| **Medium** | Public health endpoint exposes provider enabled/configured/environment/webhook-secret-presence flags to anyone. | `health/index.ts:30-77`; `IntegrationsPage.tsx:178-182` | Keep a minimal anonymous health response and move provider diagnostics behind staff authentication. |
| **Medium** | Local Auth URL configuration does not match the normal Vite origin and mixes HTTP/HTTPS local URLs. | `supabase/config.jsonc:185-194` | Set local site/redirect URLs for `http://localhost:5173` or the actual dev origin. |
| **Medium** | `profiles_admin_all` grants admin `FOR ALL` profile operations, including potential delete, in addition to the managed staff function path. | `20261208000001_rls.sql:41-43` | Narrow delete/insert privileges unless required; prefer role operations through `manage-staff`. |
| **Low** | Frontend admin routes do not implement per-module UX guards; unauthorized staff land on pages and receive backend errors. | `src/App.tsx:74-93`; role checks in navigation | Add route-level capability checks to match navigation and backend matrix. |
| **Low** | Order detail/confirmation routes rely on order-number access and local cache/public tracking rather than an owner-scoped detail endpoint. | `orders.service.ts:126-131`; `AccountPages.tsx:66-82` | Add an authenticated `get-order` function/RPC that enforces ownership and returns the full projection. |
| **Informational** | CORS is permissive `*` on Edge Functions. Appropriate for public functions, but operational domains may be restricted later. | shared `corsHeaders` in function files | Decide whether domain restriction is needed; avoid breaking provider redirects/webhooks. |
| **Informational** | Payment transaction/provider metadata is logged in `gateway_response`; no card data should be stored, but payload retention should be reviewed. | `payment_transactions.gateway_response` | Keep provider payloads minimal and define retention/redaction. |

### Input validation and injection

- SQL injection risk is low in reviewed paths because PostgREST parameterized queries and SQL functions are used rather than string-built SQL.
- Edge Functions validate bodies, methods, order-number format, provider IDs, fields, amounts, roles, and signatures.
- Some JSONB settings payloads are shape-validated indirectly but not schema-validated end-to-end; malformed settings could affect checkout behavior.

### Dependency vulnerabilities

`npm audit --json` was executed against the lockfile and reported **0 vulnerabilities** across all severity levels. Audit metadata showed 181 packages total (20 production, 162 development, 120 optional). This is an audit of lockfile metadata, not a runtime test.

---

## 13. Payment and Checkout

### Checkout pricing authority

- Client totals are shown for UX.
- `clientTotal` is submitted only as a stale/tamper check.
- The DB computes line items, subtotal, coupon discount, delivery fee, tax, COD fee/balance, and total inside `create_order`.
- Product rows are locked during creation (`FOR UPDATE`) and stock is checked, but not decremented at this stage.

### ALATPay flow

```mermaid
sequenceDiagram
    participant C as Customer
    participant UI as Checkout/Confirmation
    participant IP as initialize-payment
    participant VP as verify-payment
    participant P as ALATPay
    participant W as alatpay-webhook
    participant DB as PostgreSQL

    C->>UI: Place order
    UI->>IP: orderNumber, provider, email/JWT, mode
    IP->>DB: pending transaction
    IP->>UI: popup params or virtual account
    UI->>P: Hosted popup / bank transfer
    P-->>W: async webhook
    W->>DB: signature + provider verification + finalize
    P-->>UI: popup transaction hint
    UI->>VP: reference + transactionId + email/JWT
    VP->>P: provider verification
    VP->>DB: finalize_payment_success/failure
    VP-->>UI: authoritative status
```

### Bachs flow

Bachs uses a hosted checkout redirect. The initialization response stores a provider session and returns an authorization URL. Return/callback data is never treated as proof; verification/webhook code verifies with provider APIs and calls `finalize_payment_success`.

### Webhooks

- ALATPay accepts a shared key header or IP allowlist, fetches the transaction server-side, validates amount/currency/status, deduplicates the event, and finalizes.
- Bachs requires a webhook secret, accepts SHA-256 or SHA-512 signatures, normalizes event status, fetches authoritative session data when possible, deduplicates, and finalizes.
- These controls are strong by source, but public gateway reachability is not confirmed because the functions are absent from `config.jsonc` JWT overrides.

### Reconciliation and retry

- Pending/processing payments are polled on the confirmation page for up to six checks.
- Failed/cancelled/expired payments can be restarted, producing a new transaction reference.
- Abandoned references are finalized as abandoned after an hour for ALATPay and one day for Bachs.
- COD commitment payments are represented as `kind='commitment'` and only `part-paid` the order; delivery later marks the COD order paid.

### Payment risks

- Terminal order states are not guarded before payment initiation/finalization.
- Inventory reservation happens after payment, not order creation.
- No explicit refund API integration is implemented; `refunded` status is manual/DB state, not a provider refund call.
- `payment_status='part-paid'` is included in admin revenue totals; reports may overstate fully collected revenue unless commitment/balance is separated.
- Multiple successful transactions for the same order/kind are rejected internally for payment, but provider-side duplicate charges require operational monitoring/refund handling.
- Frontend includes a compatibility branch for a “legacy flat popup shape,” suggesting deployed payment function versions may have differed at some point (`src/services/payments.service.ts:43-60`).

---

## 14. Dependency and Package Analysis

### Scripts

`package.json:6-10` defines:

| Script | Command | Current result |
|---|---|---|
| `dev` | `vite` | Not run. |
| `build` | `tsc -b && vite build` | Failed immediately because `tsc` is unavailable without installed dependencies. |
| `lint` | `oxlint` | Failed immediately because `oxlint` is unavailable without installed dependencies. |
| `preview` | `vite preview` | Not run. |

### Production dependencies

- `react`, `react-dom`
- `react-router-dom`
- `@supabase/supabase-js`
- `lucide-react`

### Development dependencies

- `typescript`
- `vite`
- `@vitejs/plugin-react`
- `tailwindcss`, `@tailwindcss/vite`
- `oxlint`
- `esbuild`
- `supabase` CLI
- Type packages for React/DOM/Node

### Runtime/tooling versions

- `package.json` does not declare an `engines` field.
- Lockfile-resolved Vite and `@vitejs/plugin-react` require Node `^20.19.0 || >=22.12.0` (`package-lock.json:2117-2128`, `:2967-2985`).
- Local `node --version` reported `v26.12.1`; `npm --version` reported `11.20.0`.
- `node_modules` was absent, so dependency binaries could not run.

### Dependency observations

- No test framework dependency is present (Vitest, Testing Library, Playwright, Cypress, Jest all absent).
- No conventional lint formatter (ESLint/Prettier) is present; Oxlint is the only lint tool.
- Dependencies are pinned in `package-lock.json`; `package.json` uses caret ranges.
- Vite/TypeScript/React versions are very current as locked; that increases compatibility risk with plugins/tooling and should be validated in CI.
- No known vulnerabilities were reported by the lockfile audit.

---

## 15. Testing and Quality

### Existing verification assets

| Script | Purpose | Safety/status |
|---|---|---|
| `scripts/smoke-local.mjs` | Local backend smoke checks for auth, roles, order/idempotency/tamper, tracking, storage | Safe-ish but requires local Supabase; not run. |
| `scripts/smoke-remote.mjs` | Similar checks against hosted backend | Not run; can create accounts/orders. |
| `scripts/e2e-catalog.mjs` | Catalogue/content verification | Not run. |
| `scripts/e2e-cod.mjs` | COD flow verification | Not run; can create orders. |
| `scripts/e2e-bachs.mjs` | Bachs session flow | Not run; can create payment sessions. |
| `scripts/e2e-bachs-pay.mjs` | Sandbox hosted payment completion | Not run; attempts payment. |
| `scripts/test-bachs.mjs` | Provider credential/API diagnostic | Not run; needs credentials. |
| `scripts/generate-seed.mjs` | Generates `supabase/seed.sql` from bundled data | Static inspection only. |

### Commands actually executed

| Command | Result |
|---|---|
| `node --version` | `v26.12.1` |
| `npm --version` | `11.20.0` |
| Directory/node_modules check | `node_modules` absent |
| `npm audit --json` | Exit 0; total vulnerabilities `0` |
| `npm run build` | Failed: `tsc` unavailable because dependencies are not installed |
| `npm run lint` | Failed: `oxlint` unavailable because dependencies are not installed |

No dependencies were installed, and no remote smoke, payment, or E2E scripts were executed.

### Coverage

- No conventional unit/integration test suite or coverage tooling exists.
- Smoke scripts cover important security invariants: role escalation, tampered totals, idempotency, staff denial, RLS writes, storage denial, and tracking privacy.
- Payment E2E scripts exist but depend on external sandbox/provider credentials.

### Quality gaps

- No CI workflow file was found.
- No automated test gate in `package.json`.
- Build/lint readiness is unverified in this workspace.
- Edge Functions do not have Deno unit tests in the repository.
- The tests that do exist are operational scripts, not repeatable source tests suitable for a simple `npm test` command.

---

## 16. Deployment and Infrastructure

### Frontend hosting

- `vercel.json` rewrites all paths to `/index.html`, which is appropriate for React Router SPA deep links.
- The frontend needs only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

### Supabase hosting

- `supabase/config.jsonc` defines a local project, local ports, storage limits, Auth settings, function JWT policy, and seed path.
- Documentation says hosted migrations, seed data, and Edge Functions were deployed, but this checkout could not verify the hosted state.
- Hosted migration history reportedly uses generated timestamps different from local migration filenames; do not push until history is reconciled.

### Environment/secrets

| Secret/config | Correct location |
|---|---|
| Browser Supabase URL/key | Vercel frontend env; publishable only. |
| `SUPABASE_URL`, service-role key, DB URL, Vault key | Supabase Edge Function secrets; never frontend. |
| Payment credentials | Supabase Vault through `manage-provider-credentials`; never frontend. |
| Google OAuth client secret | Supabase Auth provider settings; never `VITE_*`. |
| SMTP credentials | Supabase Auth project settings; currently not configured in repo. |

### Operational readiness gaps

- No CI/CD workflow found.
- No monitoring, uptime alerting, structured log aggregation, or error reporting integration found.
- No email/SMTP configuration found; order confirmation copy says a confirmation “will be sent,” but no transactional email function was found.
- No backup/restore, migration rollback, or provider incident runbook found.
- Domain/DNS for the assumed production storefront is documented but not verified.

---

## 17. Documentation Review

| Document | Accurate/useful | Drift/conflict |
|---|---|---|
| `README.md` | Good Phase-1 feature overview and setup intent | Describes app as mock-data-only and Phase 2 as future work; actual Supabase/payment/admin implementation now exists. |
| `docs/SUPABASE.md` | Detailed deployment/schema/security instructions | Still says functions like payment provider/provider config are “still to wire” and says no seeded customer/orders; code has since evolved. Hosted migration timestamp warning is important. |
| `docs/ADMIN-BOOTSTRAP.md` | Strong role/bootstrap model | Generally accurate. |
| `docs/GOOGLE-OAUTH.md` | Clear manual setup | Assumes production domain and hosted redirect setup; hosted enablement unverified. |
| `reports/*` | Useful historical context and phase evidence | Several reports describe earlier states; they must not be treated as current verification. |

Other drift:

- `TrackOrderPage` comments still say it is “currently served by mock data,” but the live service path calls `track-order` when configured (`src/pages/storefront/TrackOrderPage.tsx:12-16`; `src/services/supabase/orders.service.ts:117-124`).
- `types/index.ts` comments still describe Supabase as a Phase-2 swap even though live services now exist (`src/types/index.ts:1-5`).
- `store_settings.payments` comments mention `paystackEnabled`/`bankTransferEnabled`, while actual providers are ALATPay/Bachs (`init_schema.sql:239`).

---

## 18. Code Quality and Maintainability

### Strengths

- Consistent TypeScript interfaces and domain mappers keep snake_case rows out of pages.
- Service boundaries make mock/live mode explicit.
- Business-critical pricing/payment logic lives in database functions, not client code.
- Components are generally readable and use shared UI primitives.
- Lazy-loaded admin modules reduce storefront bundle weight.
- Good comments explain non-obvious trust boundaries and payment semantics.
- Domain naming is consistent across migrations/services/UI.

### Weaknesses / technical debt

- Several large files carry multiple responsibilities:
  - `CheckoutPage.tsx` combines validation, payment startup, provider branching, COD UI, coupon logic, and layout.
  - `OrderConfirmationPage.tsx` combines reconciliation, polling, retry, rendering, and virtual-account display.
  - `admin.service.ts` combines many independent admin domains.
- `withFallback` is too broad and can hide real production failures.
- Error handling is mostly toast-oriented; there is no structured error reporting or correlation ID.
- Client-side aggregation for dashboard/analytics will not scale well.
- Some stale comments/docs increase the risk of incorrect future assumptions.
- Accessibility is reasonably considered (`aria-*`, labels), but there is no automated accessibility testing.
- No server-side analytics endpoints/views exist for large result sets.

---

## 19. Known Issues and Risks

### Ranked risk register

| Rank | Severity | Risk | Evidence | Impact | Recommended action |
|---:|---|---|---|---|---|
| 1 | High | Edge Function JWT/public config mismatch | `config.jsonc:452-460` | Guest payments/webhooks may be unreachable | Reconcile and verify staging calls. |
| 2 | High | Terminal orders can be paid/reopened | `initialize-payment`, `finalize_payment_success` | Operational/financial inconsistency | Add terminal-state checks and review path. |
| 3 | High | Stock oversell/payment-after-stock race | `create_order` vs `finalize_payment_success` | Charged customers may not be fulfillable | Reservation or atomic finalization policy. |
| 4 | Medium | Live failures can masquerade as mock success/state | `withFallback` | False admin/settings behavior and hidden outages | Narrow fallback semantics. |
| 5 | Medium | Tracking endpoint exposes fulfilment metadata publicly | `track-order` response | Privacy/support abuse | Require email/owner for identifiers/details. |
| 6 | Medium | Storage writes bypass hardened upload function | Admin service direct upload | Weaker media validation | Use Edge Function or tighten policies. |
| 7 | Medium | Hosted migration history differs from local filenames | `docs/SUPABASE.md` | Migration reapplication/deployment failure | Reconcile history before push. |
| 8 | Medium | No transactional email implementation found | Confirmation copy implies email | Broken customer expectation | Add email service or change copy. |
| 9 | Medium | Public rate limiting is isolate-local | shared in-memory `rateLimit` | Abuse/enumeration remains possible | Durable/provider rate limiting. |
| 10 | Low | `order_status='paid'` is unused/dead | DB check vs transition map | Confusing state model | Remove or define path. |
| 11 | Low | Direct admin stock edits do not journal inventory movements | `ProductsPage`/`admin.service` | Incomplete auditability | Add movement RPC/trigger. |
| 12 | Low | Public account/order confirmation endpoints lack ownership-enforcing detail path | `getByNumber` | Limited data disclosure and confusing UX | Add authenticated owner RPC. |

### Business-rule risks

- COD commitment percentage/state allowlist is configurable, but no checkout explanation of refund/forfeiture policy beyond generic text.
- Refund is only a status transition; actual provider refund behavior is undefined.
- Stock restoration on refund happens automatically, even if physical stock is not restocked.
- `part-paid` COD orders count as paid revenue in dashboard/analytics.

---

## 20. Missing Features and Incomplete Areas

### Confirmed incomplete implementation

| Feature | Evidence | Status |
|---|---|---|
| Saved address management | `addresses` table exists; no frontend service reads/writes it; “Add address” disabled | Confirmed incomplete. |
| Server-synced wishlist/cart/compare | `localStorage` only; comments explicitly say server sync is future | Confirmed incomplete. |
| Customer notifications inbox | Notifications table/admin writer exists; no customer inbox/read UI found | Confirmed incomplete/disconnected. |
| Newsletter subscription | Home form only validates `@` and sets local `done`; no table/API call | Confirmed placeholder. |
| Product reviews | `Review` type exists; no review table/page/write flow found | Confirmed not implemented. |
| Transactional email | No SMTP/email service/function found | Confirmed not implemented. |
| Provider refund execution | Refund status exists; no provider refund API call found | Confirmed incomplete. |
| Admin inventory movement UI | Table exists; no inventory movement page or stock-adjustment RPC found | Confirmed incomplete. |
| Shipping/carrier integration | Tracking fields are manual only | Confirmed not implemented. |
| Per-module route guards | Shell gate only; backend guards exist | Confirmed partial UX completeness. |
| Audit log filtering/export | Page lists recent records; no advanced filters/export found | Partial. |
| Account order ownership detail endpoint | Uses public tracking rather than owner RPC | Partial. |

### Planned but not implemented

- Optional server-side cart/wishlist synchronization.
- Email verification requirement / email-change verification.
- Passkey/WebAuthn/MFA.
- Server-side reporting/aggregation views.
- End-to-end automated browser test suite and CI.
- Observability stack (Sentry/log drains/metrics).
- Order confirmation and fulfilment emails.

### Documentation drift / unclear current state

- README and older reports still describe mock-only Phase 1.
- `TrackOrderPage` comment says mock data despite live Edge Function path.
- Migration comments mention Paystack though code supports ALATPay/Bachs.
- Hosted Edge Function auth settings are not represented for several functions.

### Unknown/unverified

- Whether hosted Google OAuth is enabled.
- Whether hosted SMTP/email is configured outside repository config.
- Whether deployed payment/webhook functions have correct auth bypass.
- Whether production domain/DNS is live.
- Whether test customer/order artifacts remain in hosted data.
- Whether current hosted schema exactly matches all six local migrations.

---

## 21. Recommended Roadmap

This is a technical recommendation, not confirmed product scope.

### Phase 0 — Critical fixes

| Task | Reason | Priority | Dependencies | Complexity |
|---|---|---:|---|---|
| Reconcile and explicitly configure `verify_jwt` for every Edge Function | Prevent payment/webhook calls from failing at the gateway | P0 | Staging Supabase access; provider test credentials | Small |
| Add terminal-state guards to `initialize-payment` and `finalize_payment_success` | Prevent cancelled/refunded orders being reopened by money movement | P0 | Current DB function redeploy | Small |
| Decide and implement stock reservation/expiry policy | Prevent oversell and charged-but-unfulfilled orders | P0 | Business rule for reservation TTL | Medium |
| Narrow `withFallback` to deployment/schema failures only and never fake writes | Avoid false success and hidden production failures | P0 | None | Small |
| Reconcile hosted migration history before any `db push` | Avoid reapplying migrations or corrupting history | P0 | Supabase project admin access | Medium |
| Verify current build/lint in a clean dependency install or CI job | Restore baseline confidence | P0 | Controlled dependency install/CI | Small |

### Phase 1 — Core functionality completion

| Task | Reason | Priority | Dependencies | Complexity |
|---|---|---:|---|---|
| Add authenticated owner order-detail endpoint/RPC | Enforce ownership cleanly and return full detail | P1 | Auth/session handling | Small |
| Tighten public tracking response | Reduce PII/fulfilment metadata exposure | P1 | Product decision on public tracking fields | Small |
| Route admin image uploads through `admin-upload-image` | Consistent validation and audit | P1 | Function access config | Small |
| Persist and manage customer addresses | Complete account feature and reuse checkout address | P1 | Address UX requirements | Medium |
| Add transactional email or change confirmation copy | Match user expectation and support needs | P1 | SMTP/provider choice | Medium |
| Separate COD commitment revenue from fully collected revenue | Accurate reporting | P1 | Reporting definitions | Small |
| Add payment reconciliation/admin view for transactions and webhook events | Operational support and dispute handling | P1 | Existing tables | Medium |

### Phase 2 — Missing features and integrations

| Task | Reason | Priority | Dependencies | Complexity |
|---|---|---:|---|---|
| Server-side cart/wishlist sync for signed-in users | Cross-device continuity | P2 | Product decision and schema | Medium |
| Customer notification inbox/read state | Make notifications useful | P2 | Existing table + UX design | Medium |
| Newsletter capture/storage/provider integration | Current form is a placeholder | P2 | Marketing tool decision | Small |
| Product reviews | Product trust/conversion | P2 | Moderation requirements | Medium |
| Provider refund execution | Support refunds end-to-end | P2 | Provider API capabilities/credentials | Medium |
| Carrier fulfilment integrations | Less manual fulfilment work | P2 | Carrier/provider selection | Large |
| Inventory adjustment workflow with movement journal | Auditability and stock control | P2 | Inventory rules | Medium |

### Phase 3 — Testing, security, and performance

| Task | Reason | Priority | Dependencies | Complexity |
|---|---|---:|---|---|
| Add `npm test` with unit tests for cart/validation/mappers | Repeatable source verification | P1 | Test framework selection | Medium |
| Add Deno tests for payment/order Edge Function helpers | Protect critical business logic | P1 | Function test harness | Medium |
| Add CI for install, typecheck, lint, build, tests | Prevent regressions | P1 | Hosted CI access | Small |
| Run and automate smoke suite against disposable Supabase project | Verify RLS/functions end-to-end | P1 | Test project/secrets | Medium |
| Add durable public rate limiting/bot protection | Reduce enumeration/order abuse | P1 | Platform/WAF choice | Medium |
| Move dashboard analytics to SQL views/RPCs | Scale beyond bounded row scans | P2 | Reporting requirements | Medium |
| Review bundle size and accessibility | UX/performance quality | P2 | Build working | Medium |

### Phase 4 — Deployment and production readiness

| Task | Reason | Priority | Dependencies | Complexity |
|---|---|---:|---|---|
| Create staging/production environment matrix and secrets checklist | Prevent config drift | P0/P1 | Supabase/Vercel/provider access | Small |
| Verify OAuth, SMTP, custom domain, redirects, and DNS | Required for real sign-in/email | P1 | Provider/admin access | Small |
| Configure provider live credentials and webhook URLs | Production payments | P1 | Merchant accounts | Small |
| Add monitoring/log drains/error reporting | Incident visibility | P1 | Observability platform | Medium |
| Write migration/deploy/rollback runbook | Safe releases | P1 | Deployment workflow | Small |
| Data cleanup/seed validation | Avoid test data in production | P1 | Hosted DB inspection | Medium |
| Penetration/abuse review on tracking/order endpoints | Protect PII/order operations | P2 | Security owner/test env | Medium |

---

## 22. Project Questions and Unknowns

1. What is the authoritative public tracking contract: order number only, email required, or login required for full details?
2. Should tracking number/carrier URL be visible to an anonymous user who knows the order number?
3. Should stock be reserved when an order is created, or only after payment? If reserved, what is the expiry/cleanup policy?
4. If a payment succeeds after an order is cancelled/refunded, should the order reopen, remain terminal, or enter a manual-review state?
5. Is automatic stock restoration on refund correct even when goods are damaged/not returned?
6. Should COD `part-paid` count as revenue, or should reports split commitment fees and delivery balances?
7. Are the committed `functions` settings authoritative for hosted deployment, or were function auth settings changed separately?
8. Which payment provider is primary in production, and are both intended to remain active?
9. Are ALATPay webhook requests expected to come from fixed IPs, shared key, or another signature scheme?
10. What email platform should send order confirmations, payment notices, password resets, and fulfilment updates?
11. Is Google OAuth intended to be mandatory, optional, or hidden until enabled?
12. Should email confirmation be required before customer checkout/account use?
13. What exact role matrix does the business want for manager vs content_manager vs admin?
14. Should admins be able to delete profiles directly, or should all staff/customer lifecycle changes go through `manage-staff`?
15. Should mock/demo mode remain deployable to production, or should missing Supabase config fail closed?
16. What are the final production domain and canonical redirect URLs?
17. Are customer notifications expected to be delivered in-app, by email, SMS, or push?
18. What moderation and eligibility rules should govern product reviews?
19. Should product images be limited to JPEG/PNG/WebP, and should SVG be removed from the bucket allowlist?
20. Is Supabase Vault the approved long-term credential store, and who should have rotation rights?
21. Are historical hosted orders/customers test data that must be cleaned before launch?
22. What uptime, backup retention, analytics, and incident-response requirements apply?
23. Should the newsletter be stored internally or integrated with an external marketing platform?
24. What shipping/carrier integrations and return workflow are expected for launch?

---

## 23. Final Project Health Assessment

### Ratings

| Category | Rating | Evidence-based rationale |
|---|---:|---|
| Architecture quality | **8/10** | Strong layered service boundaries, DB-enforced trust, typed mappers, and Edge Function separation. Deductions for broad fallbacks and deployment drift. |
| Code quality | **7/10** | Readable, consistent, well-commented TypeScript; some very large pages/services and stale comments. No current compile/lint verification. |
| Feature completeness | **7/10** | Broad storefront/admin/payment implementation; addresses, reviews, notifications inbox, newsletter, refunds, email, inventory workflows incomplete. |
| Database readiness | **8/10** | Robust schema, constraints, RLS, transactions, triggers, and migration history; unresolved stock/payment lifecycle and deployment-history concerns. |
| Authentication/security readiness | **7/10** | Strong RLS/trigger/server verification design; deductions for public tracking exposure, config uncertainty, weak durable rate limiting, and direct storage path. |
| Testing readiness | **4/10** | Good operational smoke scripts, but no `npm test`, unit tests, CI, or current build/lint execution. |
| Deployment readiness | **6/10** | Vercel and Supabase configs/docs exist; hosted state, migration reconciliation, OAuth/SMTP, monitoring, and provider production settings remain unverified. |

### Overall maturity

**Late-stage pre-production beta.** The project is far beyond a mock prototype, but it should not be treated as production-ready until the payment/access-control edge cases, deployment configuration, and verification pipeline are resolved.

### Top 10 findings

1. The implementation is much more complete than the README and older phase reports suggest.
2. Server-side order pricing, coupon handling, idempotency, payment finalization, role protection, and stock journaling are implemented.
3. Several public payment/webhook functions lack explicit committed JWT bypass configuration.
4. Payment initialization/finalization does not respect terminal order states.
5. Stock is validated before payment but reserved only afterward, creating an oversell/reconciliation risk.
6. `withFallback` can silently convert real live failures into mock behavior or fake success.
7. Public tracking exposes more fulfilment metadata than appears necessary without ownership proof.
8. Admin image uploads bypass the hardened upload Edge Function.
9. No conventional test framework, CI, or current build/lint verification exists.
10. Documentation drift is significant and can mislead future implementation/deployment decisions.

### Top 10 next actions

1. Reconcile hosted/local Edge Function `verify_jwt` and test guest payment + provider webhook access.
2. Add terminal-state payment guards and a manual-review path for paid-cancelled conflicts.
3. Decide and implement the stock reservation lifecycle.
4. Narrow live-error fallback behavior and prevent fake successful writes.
5. Reduce public tracking detail or require ownership proof for identifiers.
6. Route uploads through the validated upload function or tighten direct storage semantics.
7. Reconcile hosted migration history before pushing migrations.
8. Add a minimal `npm test`/CI pipeline and verify build/lint on a clean install.
9. Add transactional email or remove the promise from confirmation UX.
10. Implement payment/webhook transaction reconciliation views for staff.

### Biggest completion risks

- **Payment correctness risk:** terminal-state races, stock oversell, and reconciliation gaps can produce charged-but-invalid orders.
- **Deployment drift:** local migration names/config and hosted deployment history/settings may not match.
- **Operational trust risk:** broad mock fallbacks can hide backend outages or make admin updates appear successful without persistence.
- **Privacy/compliance risk:** public tracking exposes fulfilment metadata and timelines.
- **Verification risk:** lack of dependency install, CI, tests, and safe staging execution makes current runtime confidence low despite strong source design.

---

## Conclusion

Modave is a well-architected ecommerce application with unusually strong database-side integrity controls for its stage. Its frontend, Supabase schema, RLS model, admin console, and payment abstractions provide a solid foundation. The most important remaining work is not general feature breadth; it is making the already-implemented payment, authorization, deployment, and verification paths provably correct in a staging environment and removing the remaining fallback/privacy/inventory edge cases before launch.
