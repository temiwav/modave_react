# Outbound Webhook Automation (Make.com)

This document describes Modave's outbound business-event webhook system. It is separate from the inbound ALATPay and Bachs payment-provider webhooks.

- **Inbound webhooks**: payment providers call Modave (`alatpay-webhook`, `bachs-webhook`).
- **Outbound webhooks**: Modave calls configured Make.com webhook URLs after trusted order/payment state changes.

## 1. Architecture

```mermaid
flowchart LR
  A[Checkout / Payment / Staff operation] --> B[Supabase Edge Function]
  B --> C[Transactional PostgreSQL RPC]
  C --> D[Deferred outbox trigger]
  D --> E[(outbound_webhook_events)]
  E --> F[dispatch-outbound-webhooks]
  F --> G[Make.com custom webhook]
  G --> H[Gmail or other scenario]
```

1. A customer creates an order, a payment is finalized, or staff changes an order status.
2. The existing trusted database operation updates `orders`, `order_items`, and/or `payment_transactions` in one transaction.
3. A deferred database trigger writes one immutable event to `public.outbound_webhook_events` before that transaction commits.
4. After the database commit, the calling Edge Function schedules best-effort immediate dispatch.
5. `dispatch-outbound-webhooks` claims eligible rows with `FOR UPDATE SKIP LOCKED`, resolves the event's configured destination, posts the stored JSON payload, and records the result.
6. Retryable failures remain in the queue. Permanent failures and exhausted retries become `dead_letter`.
7. Administrators can monitor, manually retry, test destinations, or process the queue from **Admin → Integrations**.

The event is recorded transactionally. If order/payment changes roll back, the outbound event rolls back too. Make.com availability is not part of the order/payment transaction.

## 2. Supported events

| Event type | Authoritative trigger | Contents |
|---|---|---|
| `order_confirmation` | `orders` row insert, after deferred commit processing | Order, customer, items, delivery context |
| `payment_successful` | `payment_transactions.status → success` for `kind='payment'` | Order, customer, items, delivery, payment |
| `payment_failed` | `payment_transactions.status → failed/cancelled/expired/abandoned` | Order, customer, payment, failure reason |
| `order_processing` | `orders.order_status → processing` | Order, customer, items, transition |
| `order_shipped` | `orders.order_status → shipped` | Order, customer, items, tracking, transition |
| `order_delivered` | `orders.order_status → delivered` | Order, customer, items, delivery/tracking, transition |
| `order_cancelled` | `orders.order_status → cancelled` | Order, customer, transition/reason |
| `cod_commitment_paid` | `payment_transactions.status → success` for `kind='commitment'` | Order, customer, commitment payment and remaining balance |

A COD commitment is emitted as `cod_commitment_paid`, not `payment_successful`. It also moves the order to `processing`, which can produce a separate `order_processing` event.

## 3. Database objects

Created by `supabase/migrations/20261216000000_outbound_webhooks.sql`:

- `public.outbound_webhook_destinations`
  - One row per supported event.
  - Stores the full Make.com URL and enabled flag.
  - No public RLS policy; service-role Edge Functions administer it.
- `public.outbound_webhook_events`
  - Transactional outbox.
  - Stores immutable payload, stable `dedupe_key`, order/payment references, delivery state, attempts, next retry time, HTTP status, sanitized response, and timestamps.
- `public.outbound_webhook_delivery_attempts`
  - One row per claimed delivery attempt.
- `public.claim_outbound_webhook_events(limit, owner)`
  - Atomic queue claiming using `FOR UPDATE SKIP LOCKED`.
- `public.retry_outbound_webhook_event(event_id)`
  - Requeues only `failed` or `dead_letter` events.

Inbound provider replay records remain in `public.webhook_events`; that table was not repurposed.

## 4. Payload contract

All real events use this envelope:

```json
{
  "event": "order.payment_successful",
  "event_id": "1d4729f4-73d5-4b9f-b0a4-a65f51e327a8",
  "event_type": "order.payment_successful",
  "modave_event_type": "payment_successful",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-16T12:00:00.000Z",
  "data": {
    "order": {},
    "customer": {},
    "items": [],
    "delivery": {},
    "payment": {},
    "cod": {},
    "transition": {}
  }
}
```

`event` and outgoing `event_type` use the Make/Gmail-friendly name (`order.<database_event_type>`); `modave_event_type` retains the canonical backend event key used for routing and destination selection. Only relevant sections are included for each event.

### Common objects

`order`:

```json
{
  "id": "uuid",
  "orderNumber": "MDV-261216-K7QX9",
  "status": "processing",
  "paymentStatus": "paid",
  "paymentMethod": "card",
  "paymentReference": "MDVPAY_MDV261216K7QX9_ab12cd34",
  "deliveryMethod": "standard",
  "subtotal": 48000,
  "discount": 2000,
  "deliveryFee": 3000,
  "tax": 0,
  "total": 49000,
  "currency": "NGN",
  "couponCode": "WELCOME10",
  "codCommitmentFee": null,
  "codBalance": null,
  "commitmentFeeStatus": null,
  "createdAt": "2026-12-16T11:58:00.000Z"
}
```

`customer`:

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "phone": "+2348012345678"
}
```

`items[]`:

```json
{
  "productId": "product-uuid",
  "name": "Aurelia Midi Dress",
  "productName": "Aurelia Midi Dress",
  "slug": "aurelia-midi-dress",
  "imageUrl": "https://cdn.example/path.jpg",
  "image": "https://cdn.example/path.jpg",
  "variation": "Black / M",
  "quantity": 1,
  "unitPrice": 48000,
  "lineTotal": 48000,
  "subtotal": 48000
}
```

`payment`:

```json
{
  "id": "payment-uuid",
  "reference": "MDVPAY_...",
  "transactionReference": "MDVPAY_...",
  "provider": "alatpay",
  "method": "alatpay",
  "kind": "payment",
  "paymentType": "full_payment",
  "status": "success",
  "amount": 49000,
  "currency": "NGN",
  "paidAt": "2026-12-16T12:00:00.000Z",
  "verifiedAt": "2026-12-16T12:00:01.000Z",
  "providerTransactionId": "provider-transaction-id",
  "checkoutId": "provider-checkout-id",
  "orderTotal": 49000,
  "amountRemaining": 0,
  "failureReason": null
}
```

`delivery` and `transition` are added for shipping/lifecycle events.

## 5. Example payloads

UUIDs and provider references below are illustrative.

### `order_confirmation`

```json
{
  "event_id": "3f061629-15ac-4cb0-b71f-748f0411107e",
  "event_type": "order_confirmation",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-16T11:58:00.100Z",
  "data": {
    "order": {
      "id": "9a9b167f-b61d-4b53-b28d-c2b5f9fd4a67",
      "orderNumber": "MDV-261216-K7QX9",
      "status": "pending",
      "paymentStatus": "pending",
      "paymentMethod": "card",
      "paymentReference": null,
      "deliveryMethod": "standard",
      "subtotal": 48000,
      "discount": 0,
      "deliveryFee": 3000,
      "tax": 0,
      "total": 51000,
      "currency": "NGN",
      "couponCode": null,
      "codCommitmentFee": null,
      "codBalance": null,
      "commitmentFeeStatus": null,
      "createdAt": "2026-12-16T11:58:00.000Z"
    },
    "customer": {
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "phone": "+2348012345678"
    },
    "items": [
      {
        "productId": "49f4a75e-2f68-4fcb-a7e2-df8ee47c2c6a",
        "name": "Aurelia Midi Dress",
        "slug": "aurelia-midi-dress",
        "imageUrl": "https://cdn.example/dress.jpg",
        "variation": "Black / M",
        "quantity": 1,
        "unitPrice": 48000,
        "lineTotal": 48000
      }
    ],
    "delivery": {
      "method": "standard",
      "estimate": "2-4 business days",
      "shippingAddress": {
        "fullName": "Ada Lovelace",
        "line1": "12 Example Street",
        "line2": null,
        "city": "Lagos",
        "state": "Lagos",
        "postalCode": "100001",
        "phone": "+2348012345678"
      },
      "pickup": null,
      "trackingNumber": null,
      "carrierName": null,
      "trackingUrl": null,
      "shippedAt": null,
      "deliveredAt": null
    }
  }
}
```

### `payment_successful`

```json
{
  "event": "order.payment_successful",
  "event_id": "1d4729f4-73d5-4b9f-b0a4-a65f51e327a8",
  "event_type": "order.payment_successful",
  "modave_event_type": "payment_successful",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-16T12:00:00.200Z",
  "data": {
    "order": {
      "id": "9a9b167f-b61d-4b53-b28d-c2b5f9fd4a67",
      "orderNumber": "MDV-261216-K7QX9",
      "status": "processing",
      "paymentStatus": "paid",
      "paymentMethod": "card",
      "paymentReference": "MDVPAY_MDV261216K7QX9_ab12cd34",
      "deliveryMethod": "standard",
      "subtotal": 48000,
      "discount": 0,
      "deliveryFee": 3000,
      "tax": 0,
      "total": 51000,
      "currency": "NGN",
      "couponCode": null,
      "codCommitmentFee": null,
      "codBalance": null,
      "commitmentFeeStatus": null,
      "createdAt": "2026-12-16T11:58:00.000Z"
    },
    "customer": {
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "phone": "+2348012345678"
    },
    "items": [
      {
        "productId": "49f4a75e-2f68-4fcb-a7e2-df8ee47c2c6a",
        "name": "Aurelia Midi Dress",
        "productName": "Aurelia Midi Dress",
        "slug": "aurelia-midi-dress",
        "imageUrl": "https://cdn.example/dress.jpg",
        "image": "https://cdn.example/dress.jpg",
        "variation": "Black / M",
        "quantity": 1,
        "unitPrice": 48000,
        "lineTotal": 48000,
        "subtotal": 48000
      }
    ],
    "delivery": {
      "method": "standard",
      "estimate": "2-4 business days",
      "recipient": "Ada Lovelace",
      "phone": "+2348012345678",
      "shippingAddress": {
        "fullName": "Ada Lovelace",
        "line1": "12 Example Street",
        "line2": null,
        "city": "Lagos",
        "state": "Lagos",
        "postalCode": "100001",
        "country": "Nigeria",
        "phone": "+2348012345678"
      },
      "pickup": null
    },
    "payment": {
      "id": "26dd4015-5a31-457d-84c4-0fa8a3d1ba10",
      "reference": "MDVPAY_MDV261216K7QX9_ab12cd34",
      "transactionReference": "MDVPAY_MDV261216K7QX9_ab12cd34",
      "provider": "bachs",
      "method": "bachs",
      "kind": "payment",
      "paymentType": "full_payment",
      "status": "success",
      "amount": 51000,
      "currency": "NGN",
      "paidAt": "2026-12-16T12:00:00.000Z",
      "verifiedAt": "2026-12-16T12:00:00.150Z",
      "providerTransactionId": null,
      "checkoutId": "chs_123",
      "orderTotal": 51000,
      "amountRemaining": 0,
      "failureReason": null
    },
    "cod": null
  }
}
```

### `payment_failed`

```json
{
  "event_id": "9f7a9727-bb70-48ae-9ee2-b0ea4b37d82e",
  "event_type": "payment_failed",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-16T12:03:00.000Z",
  "data": {
    "order": {
      "id": "9a9b167f-b61d-4b53-b28d-c2b5f9fd4a67",
      "orderNumber": "MDV-261216-K7QX9",
      "status": "pending",
      "paymentStatus": "failed",
      "paymentMethod": "card",
      "paymentReference": "MDVPAY_MDV261216K7QX9_ab12cd34",
      "deliveryMethod": "standard",
      "subtotal": 48000,
      "discount": 0,
      "deliveryFee": 3000,
      "tax": 0,
      "total": 51000,
      "currency": "NGN",
      "couponCode": null,
      "codCommitmentFee": null,
      "codBalance": null,
      "commitmentFeeStatus": null,
      "createdAt": "2026-12-16T11:58:00.000Z"
    },
    "customer": {
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "phone": "+2348012345678"
    },
    "payment": {
      "id": "26dd4015-5a31-457d-84c4-0fa8a3d1ba10",
      "reference": "MDVPAY_MDV261216K7QX9_ab12cd34",
      "provider": "alatpay",
      "kind": "payment",
      "paymentType": "full_payment",
      "status": "failed",
      "amount": 51000,
      "currency": "NGN",
      "paidAt": null,
      "verifiedAt": null,
      "providerTransactionId": "txn_123",
      "checkoutId": null,
      "orderTotal": 51000,
      "amountRemaining": 0,
      "failureReason": "The payment was not completed."
    },
    "cod": null
  }
}
```

### `cod_commitment_paid`

```json
{
  "event_id": "11ad8bd8-81ef-4f2c-a40d-62bb91198e79",
  "event_type": "cod_commitment_paid",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-16T12:05:00.000Z",
  "data": {
    "order": {
      "id": "9a9b167f-b61d-4b53-b28d-c2b5f9fd4a67",
      "orderNumber": "MDV-261216-K7QX9",
      "status": "processing",
      "paymentStatus": "part-paid",
      "paymentMethod": "cash-on-delivery",
      "paymentReference": "MDVPAY_MDV261216K7QX9_cd34ef56",
      "deliveryMethod": "standard",
      "subtotal": 48000,
      "discount": 0,
      "deliveryFee": 3000,
      "tax": 0,
      "total": 51000,
      "currency": "NGN",
      "couponCode": null,
      "codCommitmentFee": 12750,
      "codBalance": 38250,
      "commitmentFeeStatus": "paid",
      "createdAt": "2026-12-16T11:58:00.000Z"
    },
    "customer": {
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "phone": "+2348012345678"
    },
    "payment": {
      "id": "26dd4015-5a31-457d-84c4-0fa8a3d1ba10",
      "reference": "MDVPAY_MDV261216K7QX9_cd34ef56",
      "provider": "bachs",
      "kind": "commitment",
      "paymentType": "cod_commitment",
      "status": "success",
      "amount": 12750,
      "currency": "NGN",
      "paidAt": "2026-12-16T12:05:00.000Z",
      "verifiedAt": "2026-12-16T12:05:00.100Z",
      "providerTransactionId": null,
      "checkoutId": "chs_456",
      "orderTotal": 51000,
      "amountRemaining": 38250,
      "failureReason": null
    },
    "cod": {
      "commitmentFeeAmount": 12750,
      "commitmentFeePercent": 25,
      "commitmentFeeStatus": "paid",
      "remainingBalance": 38250
    }
  }
}
```

### `order_processing`

```json
{
  "event_id": "6fd5fe73-5b12-4a01-92e4-62b6708e511f",
  "event_type": "order_processing",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-16T12:05:00.300Z",
  "data": {
    "order": { "orderNumber": "MDV-261216-K7QX9", "status": "processing", "paymentStatus": "paid", "total": 51000, "currency": "NGN" },
    "customer": { "name": "Ada Lovelace", "email": "ada@example.com", "phone": "+2348012345678" },
    "items": [ { "name": "Aurelia Midi Dress", "quantity": 1, "unitPrice": 48000, "lineTotal": 48000 } ],
    "transition": { "fromStatus": "pending", "toStatus": "processing", "reason": null }
  }
}
```

The real `order` object contains the complete common order field list shown above.

### `order_shipped`

```json
{
  "event_id": "fd8c2463-d510-4cc9-b93b-7705f72f74c8",
  "event_type": "order_shipped",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-18T09:00:00.000Z",
  "data": {
    "order": { "orderNumber": "MDV-261216-K7QX9", "status": "shipped", "paymentStatus": "paid", "total": 51000, "currency": "NGN" },
    "customer": { "name": "Ada Lovelace", "email": "ada@example.com", "phone": "+2348012345678" },
    "items": [ { "name": "Aurelia Midi Dress", "quantity": 1, "unitPrice": 48000, "lineTotal": 48000 } ],
    "delivery": {
      "method": "express",
      "estimate": "1-2 business days",
      "shippingAddress": { "city": "Lagos", "state": "Lagos" },
      "pickup": null,
      "trackingNumber": "GIG123456",
      "carrierName": "GIG Logistics",
      "trackingUrl": "https://tracking.example/GIG123456",
      "shippedAt": "2026-12-18T09:00:00.000Z",
      "deliveredAt": null
    },
    "transition": { "fromStatus": "processing", "toStatus": "shipped", "reason": "Dispatched via GIG" }
  }
}
```

### `order_delivered`

```json
{
  "event_id": "788e02e2-0c8f-46f9-a702-594df81b4141",
  "event_type": "order_delivered",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-20T15:00:00.000Z",
  "data": {
    "order": { "orderNumber": "MDV-261216-K7QX9", "status": "delivered", "paymentStatus": "paid", "total": 51000, "currency": "NGN" },
    "customer": { "name": "Ada Lovelace", "email": "ada@example.com", "phone": "+2348012345678" },
    "items": [ { "name": "Aurelia Midi Dress", "quantity": 1, "unitPrice": 48000, "lineTotal": 48000 } ],
    "delivery": {
      "method": "express",
      "trackingNumber": "GIG123456",
      "carrierName": "GIG Logistics",
      "trackingUrl": "https://tracking.example/GIG123456",
      "shippedAt": "2026-12-18T09:00:00.000Z",
      "deliveredAt": "2026-12-20T15:00:00.000Z"
    },
    "transition": { "fromStatus": "shipped", "toStatus": "delivered", "reason": null }
  }
}
```

### `order_cancelled`

```json
{
  "event_id": "c4377c49-b7ff-4583-87f9-01df17b4c4b5",
  "event_type": "order_cancelled",
  "event_version": "1.0",
  "source": "modave",
  "occurred_at": "2026-12-17T10:00:00.000Z",
  "data": {
    "order": { "orderNumber": "MDV-261216-K7QX9", "status": "cancelled", "paymentStatus": "pending", "total": 51000, "currency": "NGN" },
    "customer": { "name": "Ada Lovelace", "email": "ada@example.com", "phone": "+2348012345678" },
    "transition": { "fromStatus": "pending", "toStatus": "cancelled", "reason": "Customer requested cancellation" }
  }
}
```

## 6. Make.com setup

1. Sign in to Make.com and create a scenario.
2. Add a **Webhooks → Custom webhook** module.
3. Name it after the event, for example `Modave order confirmation`.
4. Copy the webhook URL generated by Make.
5. In Modave, go to **Admin → Integrations → Make.com outbound webhooks**.
6. Paste the URL into the corresponding event field and select **Save**.
7. Ensure the event toggle is enabled.
8. Select **Test**. The scenario should receive `event_type = "webhook.test"` and `test = true`.
9. Add downstream modules such as Gmail. Use filters on `event_type` if one scenario receives multiple event types.

Only these HTTPS hosts are accepted:

- `hook.make.com`
- `hook.<region>.make.com`, for example `hook.us1.make.com` or `hook.eu1.make.com`

This host allowlist helps prevent SSRF and accidental submission to arbitrary/internal endpoints.

## 7. Gmail example

A basic Make scenario for order confirmation:

1. Custom webhook receives `order_confirmation`.
2. Add **Gmail → Send an Email**.
3. Map:
   - To: `{{data.customer.email}}`
   - Subject: `Order {{data.order.orderNumber}} confirmed`
   - Order number: `{{data.order.orderNumber}}`
   - Customer name: `{{data.customer.name}}`
   - Total: `{{data.order.total}} {{data.order.currency}}`
   - Status: `{{data.order.status}}`
4. For line items, use an iterator over `data.items[]` before composing the email.

For shipping, use `order_shipped` and map `data.delivery.trackingNumber`, `carrierName`, and `trackingUrl`.

## 8. Idempotency and delivery semantics

- `outbound_webhook_events.dedupe_key` is unique.
- Each business transition uses a deterministic dedupe key such as `order_confirmation:<order_uuid>` or `payment_successful:<payment_transaction_uuid>`.
- Duplicate provider callbacks, repeated `verify-payment` calls, refreshes, and Edge Function retries cannot create a second business event.
- The stored `event_id` is stable across delivery retries.
- Delivery is **at least once**. A request can time out after Make.com accepts it, so Make scenarios should use `event_id` or `dedupe_key` if downstream deduplication is required.
- Manual retry does not create a new business event or event ID.

## 9. Retry behavior

- HTTP 2xx: `delivered`.
- Network error, timeout, HTTP 408, HTTP 429, or HTTP 5xx: retryable `failed`.
- Other non-2xx responses: permanent `dead_letter` until manually retried.
- Maximum automatic attempts: 6.
- Backoff after failed claims: 30s, 60s, 120s, 240s, and 480s (capped at 3600s).
- Rows left in `processing` for more than 10 minutes become eligible for a new claim.
- Missing/disabled destinations mark the event `failed` with `next_attempt_at = null`; configure the destination and use **Retry** to send it.

## 10. Security model

- All outbound HTTP calls happen in Supabase Edge Functions, never in React.
- `manage-outbound-webhooks` requires an active `admin` or `super_admin` profile and keeps `verify_jwt = true`.
- `dispatch-outbound-webhooks` requires either an admin JWT or `x-dispatch-secret` matching the internal scheduler credential; `OUTBOUND_WEBHOOK_DISPATCH_SECRET` is an environment fallback.
- Destination URLs are returned only as masked values.
- Payload builders explicitly select safe fields; provider gateway responses, credentials, auth IDs, notes, admin notes, and Vault values are not copied.
- Optional HMAC signing is available by setting `OUTBOUND_WEBHOOK_SIGNING_SECRET`; requests then include `x-modave-signature: sha256=<hex>`.
- Responses/errors are capped and URL/token patterns are redacted before persistence.
- The new outbox/configuration tables have RLS enabled and no customer-facing policies.

## 11. Required deployment and configuration

### Database

Apply the new migration through the normal Supabase migration workflow after reviewing it:

```powershell
supabase db push
```

Do not reset or overwrite the hosted database.

### Edge Functions

Deploy:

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

The repository now declares intentional JWT behavior in `supabase/config.jsonc`. Verify hosted function settings match before relying on guest checkout/provider callbacks.

### Secrets

Required for scheduled dispatch:

```powershell
supabase secrets set OUTBOUND_WEBHOOK_DISPATCH_SECRET="<random-long-secret>"
```

Optional payload signing:

```powershell
supabase secrets set OUTBOUND_WEBHOOK_SIGNING_SECRET="<random-long-secret>"
```

Do not store the Make.com URLs in `.env` files; configure them in the admin UI.

### Scheduling

Immediate dispatch is attempted after each successful trusted Edge Function operation. A scheduled worker is still required for retryable failures and events created outside those function paths.

The deployed scheduler uses `pg_cron` and `pg_net` to POST every minute to `dispatch-outbound-webhooks` with `{"limit":10}`. The request reads the internal `public.outbound_webhook_dispatcher_auth` credential and sends it as `x-dispatch-secret`. The table has no public/customer grants, and the secret is not placed in frontend environment variables or migration SQL.

If replacing this scheduler, use the same bounded POST contract and keep the credential server-side.

## 12. Operational notes

- Use **Process queue** for a bounded manual pass over pending work.
- Use **Retry** only after fixing the destination or Make scenario.
- `processing` rows are automatically reclaimed after ten minutes.
- `dead_letter` rows require manual action.
- If a destination is missing or disabled, the order/payment still succeeds and the queued event remains inspectable.
- Test payloads are clearly marked with `event_type: "webhook.test"` and `test: true`; they are not stored as business outbox events.
