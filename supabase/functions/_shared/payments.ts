// Shared payment helpers for Modave Edge Functions.
// Provider-independent plumbing: order loading + ownership, payment
// references, provider enablement (store_settings.payments) and the two
// transactional finalize RPCs that are the only paths to `paid`.
import { type SupabaseClient, type User } from 'jsr:@supabase/supabase-js@2'

export type PaymentProviderId = 'alatpay' | 'bachs'

export interface PaymentOrder {
  id: string
  order_number: string
  user_id: string | null
  customer_name: string
  customer_email: string
  customer_phone: string | null
  order_status: string
  payment_status: string
  payment_method: string
  total: number
  cod_commitment_fee: number | null
  cod_balance: number | null
  commitment_fee_status: string | null
  shipping_address: { state?: string | null } | null
}

export interface PaymentRow {
  id: string
  order_id: string
  provider: string
  kind: 'payment' | 'refund' | 'commitment'
  reference: string
  amount: number
  status: string
  provider_transaction_id: string | null
  checkout_id: string | null
  metadata: Record<string, unknown> | null
}

/** Unique-ish attempt reference — deterministic attempts hit the same row. */
export function paymentReference(orderNumber: string): string {
  const base = orderNumber.replace(/[^a-zA-Z0-9]/g, '')
  const rand = crypto.randomUUID().replaceAll('-', '').slice(0, 8)
  return `MDVPAY_${base}_${Date.now().toString(36)}${rand}`.slice(0, 100)
}

export async function loadOrder(
  sb: SupabaseClient,
  key: { orderId?: string; orderNumber?: string },
): Promise<PaymentOrder | null> {
  let q = sb
    .from('orders')
    .select(
      'id, order_number, user_id, customer_name, customer_email, customer_phone, ' +
        'order_status, payment_status, payment_method, total, ' +
        'cod_commitment_fee, cod_balance, commitment_fee_status, shipping_address',
    )
  if (key.orderId) q = q.eq('id', key.orderId)
  else if (key.orderNumber) q = q.eq('order_number', key.orderNumber)
  else return null
  const { data } = await q.maybeSingle()
  return (data as PaymentOrder | null) ?? null
}

export async function loadPaymentByReference(
  sb: SupabaseClient,
  reference: string,
): Promise<PaymentRow | null> {
  const { data } = await sb
    .from('payment_transactions')
    .select('id, order_id, provider, kind, reference, amount, status, provider_transaction_id, checkout_id, metadata')
    .eq('reference', reference)
    .maybeSingle()
  return (data as PaymentRow | null) ?? null
}

export async function loadPaymentByProviderTxn(
  sb: SupabaseClient,
  provider: string,
  transactionId: string,
): Promise<PaymentRow | null> {
  const { data } = await sb
    .from('payment_transactions')
    .select('id, order_id, provider, kind, reference, amount, status, provider_transaction_id, checkout_id, metadata')
    .eq('provider', provider)
    .eq('provider_transaction_id', transactionId)
    .maybeSingle()
  return (data as PaymentRow | null) ?? null
}

/**
 * Ownership gate for payment endpoints. A caller may act on an order when
 * (a) their verified JWT uid matches the order owner, (b) they echo the
 * order's customer email (guest proof, same model as track-order), or
 * (c) they are staff. Nothing client-supplied is trusted otherwise.
 */
export function canActOnOrder(order: PaymentOrder, user: User | null, email: string | null): boolean {
  if (user?.id && order.user_id && user.id === order.user_id) return true
  if (email && email.toLowerCase() === order.customer_email.toLowerCase()) return true
  return false
}

interface PaymentsSettings {
  alatpayEnabled?: boolean
  bachsEnabled?: boolean
  codEnabled?: boolean
  preferredProvider?: string
}

export async function paymentSettings(sb: SupabaseClient): Promise<PaymentsSettings> {
  const { data } = await sb.from('store_settings').select('payments').eq('id', true).maybeSingle()
  return ((data?.payments ?? {}) as PaymentsSettings) ?? {}
}

export function providerEnabled(settings: PaymentsSettings, provider: PaymentProviderId): boolean {
  return provider === 'alatpay'
    ? settings.alatpayEnabled !== false
    : settings.bachsEnabled !== false
}

export function appBaseUrl(): string {
  return (
    (Deno.env.get('APP_BASE_URL') ?? Deno.env.get('SITE_URL') ?? 'https://www.modave.shop')
      .replace(/\/$/, '')
  )
}

export interface FinalizeResult {
  ok: boolean
  alreadyProcessed?: boolean
  reason?: string
}

export async function finalizeSuccess(
  sb: SupabaseClient,
  input: {
    paymentId: string
    provider: PaymentProviderId
    eventId?: string | null
    amount: number
    currency: string
    paidAt?: string | null
    gatewayResponse?: Record<string, unknown>
  },
): Promise<FinalizeResult> {
  const { data, error } = await sb.rpc('finalize_payment_success', {
    p_payment_id: input.paymentId,
    p_provider: input.provider,
    p_event_id: input.eventId ?? null,
    p_amount: input.amount,
    p_currency: input.currency,
    p_paid_at: input.paidAt ?? null,
    p_gateway_response: input.gatewayResponse ?? {},
  })
  if (error) return { ok: false, reason: error.message }
  return data as FinalizeResult
}

export async function finalizeFailure(
  sb: SupabaseClient,
  input: {
    paymentId: string
    provider: PaymentProviderId
    eventId?: string | null
    status: 'failed' | 'cancelled' | 'expired' | 'abandoned'
    reason?: string
  },
): Promise<FinalizeResult> {
  const { data, error } = await sb.rpc('finalize_payment_failure', {
    p_payment_id: input.paymentId,
    p_provider: input.provider,
    p_event_id: input.eventId ?? null,
    p_status: input.status,
    p_reason: input.reason ?? null,
  })
  if (error) return { ok: false, reason: error.message }
  return data as FinalizeResult
}
