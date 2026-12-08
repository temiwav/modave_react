// ALATPay (Wema Bank) server client — https://docs.alatpay.ng
//
// Auth model: server APIs authenticate with the
// `Ocp-Apim-Subscription-Key: <secret key>` header against
// https://apibox.alatpay.ng. The hosted Web Plugin
// (https://web.alatpay.ng/js/alatpay.js) runs client-side with the PUBLIC
// key + business id — card details never touch our systems.
//
// Verification: ALATPay sends a merchant callback (configured per business
// in the merchant portal) but documents NO signature scheme for it — so we
// never trust callback bodies. Every completion is re-verified
// server-to-server via the Transaction Monitoring API
// (GET /alatpaytransaction/api/v1/transactions/{transactionId}).

import { providerSecret } from './supabase.ts'
import { type SupabaseClient } from 'jsr:@supabase/supabase-js@2'

const BASE = 'https://apibox.alatpay.ng'

export interface AlatpayConfig {
  /** Ocp-Apim-Subscription-Key — server-only secret. */
  secretKey: string
  /** Web plugin apiKey — publishable, required client-side. */
  publicKey: string
  /** Merchant business id — publishable identifier. */
  businessId: string
}

/** Resolves credentials from Supabase Vault first, function secrets second. */
export async function alatpayConfig(sb: SupabaseClient): Promise<AlatpayConfig> {
  const [secretKey, publicKey, businessId] = await Promise.all([
    providerSecret(sb, 'alatpay', 'secret_key', 'ALATPAY_SECRET_KEY'),
    providerSecret(sb, 'alatpay', 'public_key', 'ALATPAY_PUBLIC_KEY'),
    providerSecret(sb, 'alatpay', 'business_id', 'ALATPAY_BUSINESS_ID'),
  ])
  return { secretKey, publicKey, businessId }
}

/** Server calls need the secret + business id; the popup also needs the public key. */
export function alatpayServerConfigured(c: AlatpayConfig): boolean {
  return Boolean(c.secretKey && c.businessId)
}
export function alatpayFullyConfigured(c: AlatpayConfig): boolean {
  return alatpayServerConfigured(c) && Boolean(c.publicKey)
}

async function alatpayFetch<T>(
  cfg: AlatpayConfig,
  path: string,
  init?: RequestInit,
): Promise<T> {
  if (!cfg.secretKey) throw new Error('ALATPay is not configured.')
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'Ocp-Apim-Subscription-Key': cfg.secretKey,
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(20_000),
  })
  const body = (await res.json().catch(() => null)) as
    | ({ status?: boolean; message?: string; data?: unknown } & Record<string, unknown>)
    | null
  if (!res.ok || !body) {
    throw new Error('ALATPay could not process this request. Please try again shortly.')
  }
  if (body.status === false) {
    throw new Error(
      typeof body.message === 'string' && body.message
        ? `ALATPay: ${body.message}`
        : 'ALATPay could not process this request. Please try again shortly.',
    )
  }
  return body as T
}

/** Transaction Monitoring API record (documented shape — extra fields tolerated). */
export interface AlatpayTransaction {
  amount?: number
  orderId?: string
  description?: string
  paymentMethodId?: number
  sessionId?: string
  merchantName?: string
  merchantId?: string
  businessId?: string
  transactionId?: string
  currency?: string
  status?: string | boolean
  statusReason?: string
  settlementType?: string
  virtualBankAccountNumber?: string
  channel?: string
  createdAt?: string
  completedAt?: string
  paidAt?: string
  expiredAt?: string
}

/** GET /alatpaytransaction/api/v1/transactions/{id} — the verification source of truth. */
export async function getAlatpayTransaction(
  cfg: AlatpayConfig,
  transactionId: string,
): Promise<AlatpayTransaction> {
  const res = await alatpayFetch<{ data?: AlatpayTransaction }>(
    cfg,
    `/alatpaytransaction/api/v1/transactions/${encodeURIComponent(transactionId)}`,
  )
  if (!res.data || typeof res.data !== 'object') {
    throw new Error('ALATPay returned an invalid transaction.')
  }
  return res.data
}

export type AlatpayStatus = 'success' | 'failed' | 'processing'

/**
 * Map an ALATPay transaction status to our internal vocabulary.
 * The docs do not publish a formal enum; the monitoring API examples use
 * "pending" and merchant integrations report "successful". Unknown values
 * stay 'processing' rather than guessing — a wrong mapping here is worse
 * than a slower reconciliation.
 */
export function mapAlatpayStatus(txn: AlatpayTransaction): AlatpayStatus {
  const s = String(txn.status ?? '').trim().toLowerCase()
  if (['successful', 'success', 'completed', 'complete', 'true', 'paid'].includes(s)) {
    return 'success'
  }
  if (['failed', 'declined', 'cancelled', 'canceled', 'reversed'].includes(s)) {
    return 'failed'
  }
  if (['expired'].includes(s)) return 'failed' // VA expiry is terminal for the attempt
  return 'processing'
}

export interface AlatpayVirtualAccount {
  virtualBankAccountNumber?: string
  virtualBankCode?: string
  transactionId?: string
  expiredAt?: string
  status?: string
}

/** POST /bank-transfer/api/v1/bankTransfer/virtualAccount — dedicated VA per order. */
export async function createAlatpayVirtualAccount(
  cfg: AlatpayConfig,
  input: {
    amount: number // major units (₦)
    orderId: string // our payment reference
    description: string
    customer: {
      email: string
      phone?: string
      firstName: string
      lastName: string
      metadata?: string
    }
  },
): Promise<AlatpayVirtualAccount> {
  const res = await alatpayFetch<{ data?: AlatpayVirtualAccount }>(
    cfg,
    '/bank-transfer/api/v1/bankTransfer/virtualAccount',
    {
      method: 'POST',
      body: JSON.stringify({
        businessId: cfg.businessId,
        amount: input.amount,
        currency: 'NGN',
        orderId: input.orderId,
        description: input.description,
        customer: input.customer,
      }),
    },
  )
  if (!res.data?.transactionId || !res.data.virtualBankAccountNumber) {
    throw new Error('ALATPay returned an invalid virtual account.')
  }
  return res.data
}
