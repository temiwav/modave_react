import { isSupabaseConfigured, supabase } from '@/lib/supabase'

/**
 * Payment service boundary — thin client over the initialize-payment /
 * verify-payment Edge Functions. The browser never sees provider secrets;
 * it only receives publishable launch params (ALATPay popup config or a
 * Bachs redirect URL). A payment is only ever marked paid server-side —
 * the functions re-verify with the provider on every call.
 */
export type PaymentProviderId = 'alatpay' | 'bachs'
export type AlatpayChannel = 'popup' | 'bank-transfer'

export interface InitializePaymentInput {
  orderNumber: string
  provider: PaymentProviderId
  /** Guest proof of ownership — same model as order tracking. */
  email?: string
  /** ALATPay only: hosted popup (default) or a generated virtual account. */
  alatpayChannel?: AlatpayChannel
}

export interface AlatpayPopupParams {
  apiKey: string
  businessId: string
  customer: { email: string; phone?: string; firstName: string; lastName: string }
}

export interface VirtualAccountDetails {
  accountNumber: string
  bankCode?: string
  bankName: string
  expiresAt?: string
}

export interface InitializePaymentResult {
  ok: boolean
  reason?: string
  provider?: PaymentProviderId
  mode?: 'popup' | 'redirect' | 'bank-transfer'
  reference?: string
  amount?: number
  currency?: string
  /** ALATPay popup params (publishable). */
  alatpay?: AlatpayPopupParams
  /** Legacy flat popup shape returned by earlier deployed functions. */
  apiKey?: string
  businessId?: string
  customer?: AlatpayPopupParams['customer']
  /** Bachs hosted checkout URL. */
  authorizationUrl?: string
  /** ALATPay bank-transfer virtual account. */
  virtualAccount?: VirtualAccountDetails
}

/** Normalize the ALATPay popup params across response shapes. */
export function alatpayParams(init: InitializePaymentResult): AlatpayPopupParams | undefined {
  if (init.alatpay) return init.alatpay
  if (init.apiKey && init.businessId && init.customer) {
    return { apiKey: init.apiKey, businessId: init.businessId, customer: init.customer }
  }
  return undefined
}

export async function initializePayment(
  input: InitializePaymentInput,
): Promise<InitializePaymentResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: 'Online payments are not configured yet.' }
  }
  const { data, error } = await supabase().functions.invoke('initialize-payment', {
    body: {
      orderNumber: input.orderNumber,
      provider: input.provider,
      email: input.email,
      alatpayMode: input.alatpayChannel === 'bank-transfer' ? 'bank-transfer' : 'popup',
    },
  })
  if (error) return { ok: false, reason: await invokeErrorReason(error, 'Could not reach the payment service.') }
  return data as InitializePaymentResult
}

/** FunctionsHttpError wraps the raw Response — surface the function's own
 *  reason when it sent one (validation, rate limit, provider outage). */
async function invokeErrorReason(error: unknown, fallback: string): Promise<string> {
  const ctx = (error as { context?: Response })?.context
  if (!ctx) return fallback
  return ctx
    .json()
    .then((d) => (typeof d?.reason === 'string' && d.reason ? d.reason : fallback))
    .catch(() => fallback)
}

/** Status of a single payment attempt (distinct from the order's PaymentStatus). */
export type AttemptStatus =
  | 'pending'
  | 'processing'
  | 'success'
  | 'failed'
  | 'cancelled'
  | 'expired'

export interface VerifyPaymentResult {
  ok: boolean
  reason?: string
  status?: AttemptStatus
  orderNumber?: string
  orderStatus?: string
  paymentStatus?: string
  commitmentFeeStatus?: string
  reference?: string
}

export async function verifyPayment(input: {
  reference: string
  email?: string
  transactionId?: string
}): Promise<VerifyPaymentResult> {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'Payments are not configured.' }
  const { data, error } = await supabase().functions.invoke('verify-payment', {
    body: input,
  })
  if (error) return { ok: false, reason: await invokeErrorReason(error, 'Could not verify the payment right now.') }
  return data as VerifyPaymentResult
}

// ---------- checkout → confirmation handoff ---------------------------------
// The active attempt reference (and ALATPay popup txn id / VA details) rides
// in sessionStorage so a hard refresh or a provider redirect still reconciles.

export interface PaymentContext {
  /** Absent when the attempt failed before a reference was issued. */
  reference?: string
  provider: PaymentProviderId
  email: string
  /** Verified amount due for this attempt (₦) — commitment fee for COD. */
  amount?: number
  transactionId?: string
  virtualAccount?: VirtualAccountDetails
  purpose: 'payment' | 'commitment'
}

const ctxKey = (orderNumber: string) => `mdv:payment:${orderNumber}`

export function stashPaymentContext(orderNumber: string, ctx: PaymentContext) {
  try {
    sessionStorage.setItem(ctxKey(orderNumber), JSON.stringify(ctx))
  } catch {
    // storage unavailable — verification still works via the URL reference
  }
}

export function readPaymentContext(orderNumber: string): PaymentContext | null {
  try {
    const raw = sessionStorage.getItem(ctxKey(orderNumber))
    return raw ? (JSON.parse(raw) as PaymentContext) : null
  } catch {
    return null
  }
}

// ---------- ALATPay hosted plugin --------------------------------------------

declare global {
  interface Window {
    Alatpay?: {
      setup(options: Record<string, unknown>): { show?: () => void } | void
    }
  }
}

let alatpayScript: Promise<void> | null = null

/** Inject the official ALATPay Web Plugin once (hosted JS — no card data here). */
export function loadAlatpayScript(): Promise<void> {
  alatpayScript ??= new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-alatpay]')
    if (existing) {
      if (window.Alatpay) return resolve()
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Could not load ALATPay.')))
      return
    }
    const s = document.createElement('script')
    s.src = 'https://web.alatpay.ng/js/alatpay.js'
    s.async = true
    s.dataset.alatpay = 'true'
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Could not load the ALATPay checkout.'))
    document.head.appendChild(s)
  })
  return alatpayScript
}

/**
 * Launch the ALATPay popup. `onTransaction` fires when the plugin reports a
 * transaction — it is NOT proof of payment; the confirmation page re-verifies
 * server-side with the transaction id it provides.
 */
export async function launchAlatpayPopup(input: {
  params: AlatpayPopupParams
  amount: number
  reference: string
  metadata?: Record<string, unknown>
  onTransaction?: (response: Record<string, unknown>) => void
  onClose?: () => void
}): Promise<void> {
  await loadAlatpayScript()
  if (!window.Alatpay?.setup) throw new Error('The ALATPay checkout is unavailable.')
  const popup = window.Alatpay.setup({
    apiKey: input.params.apiKey,
    businessId: input.params.businessId,
    email: input.params.customer.email,
    phone: input.params.customer.phone ?? '',
    firstName: input.params.customer.firstName,
    lastName: input.params.customer.lastName,
    amount: input.amount,
    currency: 'NGN',
    metadata: JSON.stringify({ reference: input.reference, ...input.metadata }),
    onTransaction: input.onTransaction ?? (() => {}),
    onClose: input.onClose ?? (() => {}),
  })
  if (popup && typeof popup.show === 'function') popup.show()
}
