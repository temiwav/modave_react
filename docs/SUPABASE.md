# Modave — Supabase backend

React 19 + Vite SPA backed by Supabase (Postgres + Auth + Storage + Edge
Functions). The frontend works in two modes:

- **Configured** — `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` set in
  `.env.local`: real catalogue, auth, orders and tracking against Supabase.
- **Unconfigured** — no env vars: bundled mock data, on-device orders. Both
  paths must keep working.

## Layout

- `supabase/config.jsonc` — local stack + Edge Function `verify_jwt` settings
- `supabase/migrations/` — schema (`_init_schema`), RLS (`_rls`), storage
  (`_storage`) — applied in order, source of truth for the DB
- `supabase/seed.sql` — generated dev seed (`node scripts/generate-seed.mjs`)
- `supabase/functions/` — Edge Functions: `health`, `create-order`,
  `track-order`, `update-order-status`, `admin-upload-image`, shared helpers
  in `_shared/supabase.ts`
- `src/lib/supabase.ts` — centralized client + `isSupabaseConfigured()`
- `src/services/supabase/` — real implementations behind the `src/services/*`
  boundaries (delegation: configured → Supabase, else mock)
- `src/types/database.types.ts` — generated types
  (`npx supabase gen types typescript --local`)

## Local development

```bash
npm install
npx supabase start            # Docker stack: API :54321, DB :54322, Studio :54323
npx supabase db reset         # re-apply migrations + seed (wipes local data)
npx supabase functions serve  # Edge Functions on :54321/functions/v1
node scripts/smoke-local.mjs  # end-to-end smoke test (auth, RLS, orders)
```

Local keys printed by `supabase start` are throwaway dev values.

## Deploying to the hosted project

**Status: deployed** — the three migrations, catalogue seed and all five Edge
Functions are live on the hosted project (`pjdxynnznnvszaeqhiiw`, eu-central-1).
Deployment was performed via the Supabase Management API (MCP), not the CLI —
the CLI account belongs to a different org and cannot see the project.

Important consequence: the remote `supabase_migrations` records carry
MCP-generated version timestamps (`20261208051541` etc.) with the local
migration names — **not** the `20261208000000*` filenames. If CLI access is
ever granted, reconcile before any `db push`:

```bash
npx supabase link --project-ref pjdxynnznnvszaeqhiiw
npx supabase migration repair --status applied 20261208000000 20261208000001 20261208000002
```

Otherwise `db push` would re-run the local migrations and fail on existing
objects. Future schema changes: add a new migration file, apply it via the
Dashboard SQL editor or MCP `apply_migration`, and keep names aligned.

Preferred flow when CLI access exists:

```bash
npx supabase db push                       # apply migrations
npx supabase functions deploy              # deploy all functions
npx supabase secrets set ALLOWED_ORIGINS=https://<your-domain>
```

Do **not** run `db push` against a project that already has data without
reviewing the diff first (`npx supabase db diff`).

### Edge Function secrets

`ALLOWED_ORIGINS` (comma-separated exact origins) must be set before
production use — without it the functions answer CORS `*`. Set it in
Dashboard → Edge Functions → Secrets, or via `supabase secrets set` once
the CLI has project access.

### First administrator

Roles are protected twice: `protect_profile_role` trigger (API callers can't
change `role`/`status`) + RLS. Grant the first admin via SQL in the Dashboard
SQL Editor or psql:

```sql
update public.profiles set role = 'admin'
where id = '<auth-user-uuid>';
```

Sign up through the app first so the profile row exists.

## Security model

- `auth.users` owns identity; `public.profiles` (1:1) holds app data + `role`
  (`customer`/`staff`/`admin`). `role` never comes from the client.
- RLS on every table. Public reads: published catalogue/content only.
  Orders/addresses/profiles are owner-scoped; staff helpers are
  `is_staff()`/`is_admin()` SECURITY DEFINER functions.
- Orders are created **only** through the `create-order` Edge Function →
  transactional `create_order` RPC: server re-pricing, stock validation,
  coupon validation, delivery-fee table, idempotency-key dedupe.
- `track-order` returns a minimal public projection; owner identity
  (JWT or matching email) unlocks delivery details.
- Storage: single public `media` bucket (5 MiB, image MIME allowlist);
  writes only via `admin-upload-image` (staff-only, UUID paths).
- Protected columns (`profiles.role/status`, order financial/status fields)
  are enforced by triggers so a widened policy can't grant privilege.

## Still to wire (Phase 3+)

- Payment provider (init/verify/webhook functions — see `order_events` +
  `payment` fields on `orders`, designed for it)
- Admin CMS writes for catalogue/content from the dashboard
- Auth email templates + SMTP for production signups/password resets
