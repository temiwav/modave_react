# Outbound Webhook Automation Implementation Report

Date: 2026-12-16

## Executive summary

Implemented a Make.com-oriented outbound webhook automation system using a PostgreSQL transactional outbox. Business events are created by deferred database triggers attached to authoritative order and payment state changes, then delivered asynchronously by a protected Supabase Edge Function.

This implementation preserves the existing inbound ALATPay and Bachs webhook handlers. It adds a separate outbound queue rather than mixing automation deliveries into the existing inbound `webhook_events` replay table.

**Status:** source implementation complete and the production frontend build passes. Hosted deployment was attempted but is blocked because no Supabase MCP server is exposed to the session and no Supabase access token is available. Local runtime delivery, production payment flows, Make.com delivery, and hosted deployment remain unverified.

## 1. Existing webhook infrastructure discovered

### Inbound provider webhooks

- `supabase/functions/alatpay-webhook/index.ts`
  - Receives ALATPay callbacks.
  - Treats callback bodies as hints only.
  - Re-verifies transactions through the ALATPay API.
  - Uses `webhook_events` for provider event replay deduplication.
  - Calls `finalize_payment_success` or `finalize_payment_failure`.
- `supabase/functions/bachs-webhook/index.ts`
  - Receives Bachs events.
  - Verifies the Bachs HMAC signature over the raw body.
  - Re-verifies checkout session state where available.
  - Calls the same transactional finalize RPCs.

### Existing payment and order paths

- `create-order` calls `public.create_order`.
- `initialize-payment` creates `payment_transactions` attempts.
- `verify-payment` reconciles payment status through provider APIs and calls the finalize RPCs.
- `update-order-status` calls `public.update_order_status`.
- `finalize_payment_success` updates the payment transaction, order payment/order status, timeline, and inventory reservation in one transaction.
- `finalize_payment_failure` records terminal payment failures and order payment status.
- `update_order_status` performs staff transitions, delivery timestamps, stock restoration, timeline records, and audit logs.

### Important separation retained

`public.webhook_events` remains the inbound provider callback dedupe table. New outbound records are stored in dedicated tables so provider callback IDs and Make.com deliveries are not conflated.

## 2. New functionality implemented

- Transactional outbound event queue.
- Per-event Make.com destination configuration.
- Deferred triggers for:
  - Order creation.
  - Payment success/failure terminal states.
  - Processing/shipped/delivered/cancelled order transitions.
  - COD commitment payment success.
- Stable dedupe keys and immutable stored payloads.
- Protected dispatcher with atomic row claiming.
- Retry scheduling, stale-processing recovery, attempt audit rows, and dead-letter handling.
- Optional HMAC request signing.
- Admin-only destination management, test delivery, queue processing, monitoring, payload inspection, and manual retry.
- Documentation in `docs/OUTBOUND-WEBHOOKS.md`.

## 3. Database migration created

Created:

- `supabase/migrations/20261216000000_outbound_webhooks.sql`

### Tables

- `public.outbound_webhook_destinations`
  - `event_type`
  - `url`
  - `enabled`
  - `updated_at`
- `public.outbound_webhook_events`
  - Stable event ID, event type, dedupe key, order/payment references, immutable payload, status, attempts, claim metadata, retry metadata, HTTP status, sanitized response/error, and timestamps.
- `public.outbound_webhook_delivery_attempts`
  - Attempt history with attempt number, outcome, HTTP status, sanitized response/error, duration, and timestamp.

### Functions and triggers

- `outbound_order_data`
- `outbound_payment_data`
- `enqueue_outbound_webhook_event`
- Deferred `orders` insert trigger for `order_confirmation`
- Deferred `payment_transactions` terminal-status trigger
- Deferred `orders.order_status` transition trigger
- `claim_outbound_webhook_events`
- `retry_outbound_webhook_event`

The triggers are deferred so the stored payload sees the final order/item/payment state within the committing transaction. If the source transaction rolls back, the outbound event does not persist.

## 4. Edge Functions created or modified

### Created

- `supabase/functions/_shared/outbound.ts`
  - Make URL validation.
  - URL masking.
  - Sanitization.
  - Optional HMAC-SHA256 signing.
  - HTTP POST with timeout.
  - Retry classification.
  - Atomic queue claim and delivery recording.
  - Best-effort post-commit dispatch helper.
- `supabase/functions/manage-outbound-webhooks/index.ts`
  - Admin/super-admin destination list/set/enable/clear/test.
  - Delivery event listing.
  - Manual retry.
  - Manual queue processing.
  - Audit logging without storing full webhook URLs.
- `supabase/functions/dispatch-outbound-webhooks/index.ts`
  - Scheduler/admin entry point.
  - Accepts either an admin JWT or `x-dispatch-secret` matching `OUTBOUND_WEBHOOK_DISPATCH_SECRET`.

### Modified

- `supabase/functions/create-order/index.ts`
- `supabase/functions/initialize-payment/index.ts`
- `supabase/functions/verify-payment/index.ts`
- `supabase/functions/update-order-status/index.ts`
- `supabase/functions/alatpay-webhook/index.ts`
- `supabase/functions/bachs-webhook/index.ts`

The modifications only add a shared import and a post-RPC best-effort dispatch call. Existing provider verification, payment finalization, authorization, validation, and status business rules were not rewritten.

### Supabase function configuration

`supabase/config.jsonc` now explicitly declares:

- `initialize-payment`: `verify_jwt = false`
- `verify-payment`: `verify_jwt = false`
- `alatpay-webhook`: `verify_jwt = false`
- `bachs-webhook`: `verify_jwt = false`
- `dispatch-outbound-webhooks`: `verify_jwt = false`
- `manage-outbound-webhooks`: `verify_jwt = true`
- `manage-provider-credentials`: `verify_jwt = true`
- `manage-staff`: `verify_jwt = true`

The payment functions remain internally authorized/verified; the dispatcher remains internally protected by scheduler secret or admin role. Hosted dashboard settings must still be checked before production use.

## 5. Frontend files modified

- `src/services/supabase/admin.service.ts`
  - Added outbound webhook event/destination/test/delivery types.
  - Added `supabaseOutboundWebhookService`.
- `src/services/admin.ts`
  - Added `outboundWebhookService` wrapper requiring the live backend.
- `src/pages/admin/IntegrationsPage.tsx`
  - Added the Make.com outbound webhook section.
  - Added per-event URL configuration, replacement, clearing, enabled toggles, test buttons, queue processing, recent delivery monitoring, payload inspection, and retry controls.

No React code sends HTTP requests directly to Make.com.

## 6. Admin settings and monitoring

Administrators can now:

1. Open **Admin → Integrations**.
2. Configure a separate Make.com URL per supported event.
3. Enable or disable each event destination.
4. Replace or clear a configured URL.
5. Send a `webhook.test` request.
6. View recent outbox events and statuses.
7. Inspect sanitized stored payloads.
8. Retry `failed` or `dead_letter` events with their original event IDs.
9. Trigger a bounded manual queue-processing pass.

Only `admin` and `super_admin` roles can access `manage-outbound-webhooks`. Ordinary customers receive no table policy and no client-accessible full webhook URL.

## 7. Supported event types

| Event | Trigger |
|---|---|
| `order_confirmation` | Successful order row insertion |
| `payment_successful` | Payment transaction transitions to `success` for a full payment |
| `payment_failed` | Payment transaction transitions to `failed`, `cancelled`, `expired`, or `abandoned` |
| `order_processing` | Order status transitions to `processing` |
| `order_shipped` | Order status transitions to `shipped` |
| `order_delivered` | Order status transitions to `delivered` |
| `order_cancelled` | Order status transitions to `cancelled` |
| `cod_commitment_paid` | Payment transaction transitions to `success` for a COD commitment payment |

## 8. Example payloads

The payload envelope is:

```json
{
  "event_id": "1d4729f4-73d5-4b9f-b0a4-a65f51e327a8",
  "event_type": "payment_successful",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-16T12:00:00.000Z",
  "data": {}
}
```

A `payment_successful` event includes order, customer, payment, and `cod: null`; a COD commitment includes a populated `cod` section; order lifecycle events include transition and relevant item/delivery sections.

See `docs/OUTBOUND-WEBHOOKS.md` for documented payload schemas and examples for all eight events.

## 9. Idempotency and retry implementation

### Idempotency

- `outbound_webhook_events.dedupe_key` is unique.
- Order creation uses `order_confirmation:<order_id>`.
- Full payment uses `payment_successful:<payment_transaction_id>`.
- COD commitment uses `cod_commitment_paid:<payment_transaction_id>`.
- Payment failure uses `payment_failed:<payment_transaction_id>`.
- Status events use `<event_type>:<order_id>`.
- The stored `event_id` remains stable across retries.

Duplicate provider callbacks may repeat provider dedupe records in `webhook_events`, but they cannot create duplicate outbound business events.

### Delivery attempts

- `claim_outbound_webhook_events` uses `FOR UPDATE SKIP LOCKED`.
- Claimed rows become `processing` and increment `attempt_count`.
- Rows stuck in `processing` for over ten minutes become claimable again.
- Each claim writes a delivery attempt row.
- HTTP 2xx marks `delivered`.
- Network/timeouts/HTTP 408/429/5xx are retryable.
- Other non-2xx responses become `dead_letter` until manually retried.
- Automatic maximum is six attempts.
- Retry delay starts at 30 seconds and doubles, capped at one hour.

Delivery is at-least-once. Make.com may see a duplicate request if a timeout occurs after receipt; downstream scenarios should use `event_id`/`dedupe_key` for deduplication.

## 10. Security measures

- All dispatch occurs server-side.
- Make.com URLs require HTTPS.
- Allowed hosts are restricted to `hook.make.com` and `hook.<region>.make.com`.
- URLs with credentials or ports are rejected.
- Admin UI receives only masked URLs.
- Destination and outbox tables have RLS enabled and no customer-facing policies.
- `manage-outbound-webhooks` requires `admin` or `super_admin`.
- `dispatch-outbound-webhooks` requires an admin JWT or the dispatch secret.
- Optional `OUTBOUND_WEBHOOK_SIGNING_SECRET` produces `x-modave-signature` HMAC-SHA256 headers.
- Responses and errors are truncated and URL/token-like strings are redacted.
- Provider gateway responses, provider secrets, Vault values, service-role keys, auth IDs, admin notes, and payment card data are not copied into outbound payloads.

## 11. Tests executed and actual results

### Executed

```powershell
npm install
npm run build
npm run lint
git diff --check
```

Results:

- `npm install`: passed; 70 packages installed and `npm audit` reported 0 vulnerabilities.
- `npm run build`: passed; `tsc -b` and Vite produced a production bundle. Vite emitted only the existing large-chunk warning.
- `npm run lint`: completed with warnings and no fatal failure. Warnings include pre-existing constant-nullishness, React effect/purity/Fast Refresh/exhaustive-deps issues, an unused ALATPay catch parameter, and `IntegrationsPage` state-in-effect warnings.
- `git diff --check`: passed with no whitespace errors.

Additional static inspection was performed on the changed Edge Functions, migration, service boundaries, and admin page.

### Not executable in this environment

- Supabase migration apply/reset
- Deno function checks
- Hosted Edge Function deployment checks
- Live order/payment/outbound delivery tests

Reasons:

- The Supabase MCP server is not exposed to this session.
- `SUPABASE_ACCESS_TOKEN` is unset and no saved Supabase CLI access token was found.
- `deno` and `psql` are not installed on PATH.
- No real payment transactions or Make.com requests were made.

### Acceptance scenario implementation coverage

The source implements the requested behavior for order creation, verified payment success/failure, COD commitment success, processing/shipped/delivered/cancelled transitions, duplicate-event suppression, retryability, destination tests, admin-only access, and unauthorized dispatcher denial. These paths still require runtime verification against a configured Supabase project and a controlled test webhook.

## 12. Build and lint results

- Build: **passed** (`tsc -b && vite build`), with a non-fatal chunk-size warning.
- Lint: **passed with warnings**; no fatal lint errors were reported.
- `git diff --check`: passed.

## 13. Deployment instructions

1. Review the migration.
2. Apply migrations using the project's normal Supabase deployment process:

   ```powershell
   supabase db push
   ```

3. Deploy changed/new Edge Functions:

   ```powershell
   supabase functions deploy manage-outbound-webhooks
   supabase functions deploy dispatch-outbound-webhooks
   supabase functions deploy create-order
   supabase functions deploy initialize-payment
   supabase functions deploy verify-payment
   supabase functions deploy update-order-status
   supabase functions deploy alatpay-webhook
   supabase functions deploy bachs-webhook
   ```

4. Confirm hosted function JWT settings match `supabase/config.jsonc`.
5. Configure a scheduler secret:

   ```powershell
   supabase secrets set OUTBOUND_WEBHOOK_DISPATCH_SECRET="<random-long-secret>"
   ```

6. Optionally configure payload signing:

   ```powershell
   supabase secrets set OUTBOUND_WEBHOOK_SIGNING_SECRET="<random-long-secret>"
   ```

7. Schedule a recurring POST to `dispatch-outbound-webhooks` with the `x-dispatch-secret` header.
8. Configure and test each Make.com destination in Admin → Integrations.

## 14. Remaining manual configuration

- Restore authenticated Supabase access (MCP server exposure, `supabase login`, or `SUPABASE_ACCESS_TOKEN`).
- Hosted migration apply.
- Hosted Edge Function deployments.
- Scheduler creation (`pg_cron`, Supabase scheduled job, or external scheduler).
- `OUTBOUND_WEBHOOK_DISPATCH_SECRET` setup.
- Optional `OUTBOUND_WEBHOOK_SIGNING_SECRET` setup.
- Make.com scenario creation and Gmail mapping.
- Runtime verification with controlled test orders/payment sandboxes.
- Production verification of both inbound payment webhooks and outbound Make.com delivery.

## 15. Known limitations and outstanding work

- Immediate dispatch is best-effort. If the Edge Runtime terminates a background call without `EdgeRuntime.waitUntil`, the scheduled dispatcher is still required.
- A missing/disabled URL creates a failed queue item when claimed; it requires manual retry after configuration.
- No live Make.com request was sent during development.
- No real payment transaction was used.
- Automated tests/build/lint were not run because dependencies and required CLIs are absent.
- Delivered COD orders mark `payment_status = 'paid'` without a new payment transaction, so they emit `order_delivered`, not `payment_successful`.
- Payment initialization failures produce `payment_failed` events because they persist a terminal failed payment attempt; confirm this is desired automation behavior before enabling that destination.
- The new system does not resolve previously identified unrelated risks such as stock reservation timing, broad mock fallbacks, or production deployment drift.
