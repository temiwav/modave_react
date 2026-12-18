// Resend-backed transactional order/payment confirmation email.
// The HTML mirrors docs/email-templates/order-payment-confirmation.html and is
// embedded so Supabase's Edge bundler does not depend on runtime filesystem IO.
import { type SupabaseClient } from 'jsr:@supabase/supabase-js@2'
import { providerSecret } from './supabase.ts'

const TEMPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order and Payment Received | Moda ve</title>
</head>
<body style="margin:0; padding:0; background-color:#f5f5f5; font-family:Arial, Helvetica, sans-serif; color:#222222;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f5f5; padding:30px 10px;"><tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px; width:100%; background-color:#ffffff;">
      <tr><td align="center" style="background-color:#111111; padding:30px 20px;">
        <a href="{{appUrl}}" style="color:#ffffff; text-decoration:none; font-size:30px; font-weight:bold; letter-spacing:4px;">MODA VE</a>
        <p style="margin:8px 0 0; color:#cccccc; font-size:11px; letter-spacing:3px;">STYLE. ELEGANCE. YOU.</p>
      </td></tr>
      <tr><td align="center" style="padding:40px 30px 20px;">
        <div style="width:55px; height:55px; line-height:55px; border-radius:50%; background-color:#eaf5ed; color:#238344; font-size:28px; font-weight:bold; margin:0 auto 20px;">&#10003;</div>
        <h1 style="margin:0 0 12px; color:#171717; font-size:25px; font-weight:600;">Thank You for Your Order!</h1>
        <p style="margin:0; color:#666666; font-size:15px; line-height:25px;">Hi {{customerName}},<br>We've successfully received your order and payment. Thank you for shopping with Moda ve!</p>
      </td></tr>
      <tr><td style="padding:10px 30px 25px;"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8f8f8; border:1px solid #eeeeee;"><tr><td align="center" style="padding:20px;">
        <p style="margin:0 0 7px; color:#888888; font-size:11px; letter-spacing:1px;">ORDER NUMBER</p>
        <p style="margin:0; color:#111111; font-size:20px; font-weight:bold;">{{orderNumber}}</p>
        <p style="margin:10px 0 0; color:#238344; font-size:13px; font-weight:bold;">{{paymentReceivedLabel}}</p>
      </td></tr></table></td></tr>
      <tr><td style="padding:0 30px 25px;">
        <h2 style="font-size:17px; color:#171717; margin:0 0 15px; border-bottom:1px solid #eeeeee; padding-bottom:12px;">Order Summary</h2>
        <table width="100%" cellpadding="8" cellspacing="0" border="0">
          <tr><td style="color:#777777; font-size:13px;">Order Number</td><td align="right" style="color:#222222; font-size:13px; font-weight:bold;">{{orderNumber}}</td></tr>
          <tr><td style="color:#777777; font-size:13px;">Order Date</td><td align="right" style="color:#222222; font-size:13px;">{{orderDate}}</td></tr>
          <tr><td style="color:#777777; font-size:13px;">Payment Method</td><td align="right" style="color:#222222; font-size:13px;">{{paymentMethod}}</td></tr>
          <tr><td style="color:#777777; font-size:13px;">Payment Status</td><td align="right" style="color:#238344; font-size:13px; font-weight:bold;">{{paymentStatus}}</td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 30px 25px;">
        <h2 style="font-size:17px; color:#171717; margin:0 0 15px; border-bottom:1px solid #eeeeee; padding-bottom:12px;">Items Ordered</h2>
        <table width="100%" cellpadding="10" cellspacing="0" border="0">
          <tr style="background-color:#f8f8f8;"><th align="left" style="font-size:12px; color:#777777;">Product</th><th align="center" style="font-size:12px; color:#777777;">Qty</th><th align="right" style="font-size:12px; color:#777777;">Amount</th></tr>
          {{items}}
        </table>
      </td></tr>
      <tr><td style="padding:0 30px 25px;">
        <h2 style="font-size:17px; color:#171717; margin:0 0 15px; border-bottom:1px solid #eeeeee; padding-bottom:12px;">Payment Summary</h2>
        <table width="100%" cellpadding="8" cellspacing="0" border="0">
          <tr><td style="font-size:13px; color:#777777;">Subtotal</td><td align="right" style="font-size:13px; color:#222222;">{{subtotal}}</td></tr>
          <tr><td style="font-size:13px; color:#777777;">Discount</td><td align="right" style="font-size:13px; color:#222222;">{{discount}}</td></tr>
          <tr><td style="font-size:13px; color:#777777;">Delivery Fee</td><td align="right" style="font-size:13px; color:#222222;">{{deliveryFee}}</td></tr>
          <tr><td style="font-size:13px; color:#777777;">Tax</td><td align="right" style="font-size:13px; color:#222222;">{{tax}}</td></tr>
          <tr><td colspan="2" style="border-top:1px solid #dddddd; padding-top:15px;"></td></tr>
          <tr><td style="font-size:16px; font-weight:bold; color:#171717;">Total Order Amount</td><td align="right" style="font-size:18px; font-weight:bold; color:#171717;">{{total}}</td></tr>
          <tr><td style="font-size:13px; color:#238344;">Amount Received</td><td align="right" style="font-size:14px; font-weight:bold; color:#238344;">{{amountReceived}}</td></tr>
          <tr><td style="font-size:13px; color:#777777;">Remaining Balance</td><td align="right" style="font-size:13px; color:#222222;">{{amountRemaining}}</td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 30px 25px;">
        <h2 style="font-size:17px; color:#171717; margin:0 0 15px; border-bottom:1px solid #eeeeee; padding-bottom:12px;">Delivery Information</h2>
        <p style="font-size:13px; color:#777777; line-height:22px; margin:0;"><strong style="color:#222222;">Delivery Method:</strong> {{deliveryMethod}}<br><strong style="color:#222222;">Recipient:</strong> {{recipient}}<br><strong style="color:#222222;">Phone:</strong> {{phone}}<br><strong style="color:#222222;">Delivery Address:</strong> {{deliveryAddress}}<br><strong style="color:#222222;">Delivery Personnel:</strong> {{deliveryPersonnel}}<br><strong style="color:#222222;">Delivery Contact:</strong> {{deliveryPersonnelPhone}}</p>
      </td></tr>
      <tr><td style="padding:25px 30px; background-color:#f8f8f8;"><h2 style="margin:0 0 12px; font-size:17px; color:#171717;">What's Next?</h2><p style="margin:0; color:#666666; font-size:13px; line-height:23px;">Your order is now in our system. Our team will prepare it for processing and delivery. We'll keep you updated as your order progresses and send you another notification when it ships.</p></td></tr>
      <tr><td align="center" style="padding:30px;"><a href="{{appUrl}}" style="display:inline-block; padding:15px 32px; background-color:#111111; color:#ffffff; font-size:13px; font-weight:bold; text-decoration:none; letter-spacing:1px;">CONTINUE SHOPPING</a></td></tr>
      <tr><td align="center" style="padding:25px 30px; border-top:1px solid #eeeeee;"><p style="margin:0 0 8px; font-size:14px; font-weight:bold; color:#222222;">Need Help With Your Order?</p><p style="margin:0; font-size:13px; color:#777777; line-height:22px;">Our support team is happy to assist you.<br>Email: <a href="mailto:{{supportEmail}}" style="color:#111111; text-decoration:none; font-weight:bold;">{{supportEmail}}</a><br>Website: <a href="{{appUrl}}" style="color:#111111; text-decoration:none;">{{websiteLabel}}</a></p></td></tr>
      <tr><td align="center" style="background-color:#111111; padding:25px 20px;"><p style="margin:0 0 10px; color:#ffffff; font-size:18px; font-weight:bold; letter-spacing:3px;">MODA VE</p><p style="margin:0 0 10px; color:#aaaaaa; font-size:11px; line-height:19px;">Thank you for choosing Moda ve.<br>We appreciate your business.</p><p style="margin:0; color:#777777; font-size:10px;">&copy; 2026 Moda ve. All rights reserved.</p></td></tr>
    </table>
  </td></tr></table>
</body>
</html>`

interface PaymentRow {
  id: string
  order_id: string
  kind: string
  provider: string
  reference: string
  amount: number
  status: string
  paid_at: string | null
  verified_at: string | null
}

interface OrderItemRow {
  product_id: string | null
  name: string
  variation: string | null
  quantity: number
  unit_price: number
  line_total: number
}

interface OrderRow {
  id: string
  order_number: string
  customer_name: string
  customer_email: string
  customer_phone: string | null
  order_status: string
  payment_status: string
  payment_method: string
  delivery_method: string
  delivery_estimate: string | null
  shipping_address: Record<string, unknown> | null
  subtotal: number
  discount: number
  delivery_fee: number
  tax: number
  total: number
  cod_balance: number | null
  created_at: string
  order_items?: OrderItemRow[]
}

interface ResendConfig {
  apiKey: string
  senderName: string
  senderEmail: string
  supportEmail: string
  websiteUrl: string
}

const DEFAULT_RESEND_CONFIG = {
  senderName: 'MODA VE',
  senderEmail: 'orders@modave.shop',
  supportEmail: 'support@modave.shop',
  websiteUrl: 'https://modave.shop',
}

export async function resendConfig(sb: SupabaseClient): Promise<ResendConfig> {
  const [apiKey, senderName, senderEmail, supportEmail, websiteUrl] = await Promise.all([
    providerSecret(sb, 'resend', 'api_key', 'RESEND_API_KEY'),
    providerSecret(sb, 'resend', 'sender_name', 'RESEND_FROM_NAME'),
    providerSecret(sb, 'resend', 'sender_email', 'RESEND_FROM_EMAIL'),
    providerSecret(sb, 'resend', 'support_email', 'SUPPORT_EMAIL'),
    providerSecret(sb, 'resend', 'website_url', 'APP_URL'),
  ])
  return {
    apiKey,
    senderName: senderName || DEFAULT_RESEND_CONFIG.senderName,
    senderEmail: senderEmail || DEFAULT_RESEND_CONFIG.senderEmail,
    supportEmail: supportEmail || DEFAULT_RESEND_CONFIG.supportEmail,
    websiteUrl: websiteUrl || DEFAULT_RESEND_CONFIG.websiteUrl,
  }
}

const DELIVERY_PERSONNEL = {
  name: 'Mr Femi Okpanachi',
  phone: '0914-9320-2378',
}

export interface EmailSendResult {
  action: 'sent' | 'skipped' | 'failed'
  deliveryId?: string
  messageId?: string
  reason?: string
  status?: number
}

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const money = (value: number | null | undefined, currency: string): string =>
  `${currency} ${Number(value ?? 0).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`

const text = (value: unknown, fallback = '—'): string => {
  const str = String(value ?? '').trim()
  return escapeHtml(str || fallback)
}

function replaceTokens(html: string, values: Record<string, string>): string {
  let output = html
  for (const [key, value] of Object.entries(values)) {
    output = output.replaceAll(`{{${key}}}`, value)
  }
  return output
}

function addressLine(address: Record<string, unknown> | null, pickup: string | null): string {
  if (!address) return escapeHtml(pickup ?? 'Pickup / address supplied by store')
  const parts = ['line1', 'line2', 'city', 'state', 'postalCode', 'country']
    .map((key) => String(address[key] ?? '').trim())
    .filter(Boolean)
  return escapeHtml(parts.join(', ') || 'Address on file')
}

export function renderPaymentConfirmationEmail(
  order: OrderRow,
  payment: PaymentRow,
  amountReceived: number,
  config?: Pick<ResendConfig, 'supportEmail' | 'websiteUrl'>,
): {
  subject: string
  html: string
} {
  const currency = 'NGN'
  const remaining = Math.max(0, Number(order.total) - amountReceived)
  const partial = remaining > 0
  const items = (order.order_items ?? []).map((item) => `
    <tr>
      <td style="font-size:13px; color:#222222;">${text(item.name)}<br><span style="font-size:11px; color:#888888;">${text(item.variation, '')}${item.variation ? ' · ' : ''}Unit: ${escapeHtml(money(item.unit_price, currency))}</span></td>
      <td align="center" style="font-size:13px; color:#222222;">${text(item.quantity)}</td>
      <td align="right" style="font-size:13px; color:#222222;">${escapeHtml(money(item.line_total, currency))}</td>
    </tr>`).join('')
  const appUrl = (config?.websiteUrl ?? Deno.env.get('APP_URL') ?? 'https://modave.shop').replace(/\/$/, '')
  const supportEmail = config?.supportEmail ?? Deno.env.get('SUPPORT_EMAIL') ?? 'support@modave.shop'
  const orderDate = new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(payment.verified_at ?? payment.paid_at ?? order.created_at))
  const address = order.shipping_address

  const html = replaceTokens(TEMPLATE, {
    appUrl: escapeHtml(appUrl),
    websiteLabel: escapeHtml(appUrl.replace(/^https?:\/\//, '')),
    supportEmail: escapeHtml(supportEmail),
    customerName: text(order.customer_name),
    orderNumber: text(order.order_number),
    paymentReceivedLabel: partial ? 'PARTIAL PAYMENT RECEIVED' : 'PAYMENT RECEIVED',
    orderDate: escapeHtml(orderDate),
    paymentMethod: text(order.payment_method || payment.provider),
    paymentStatus: text(order.payment_status),
    items,
    subtotal: escapeHtml(money(order.subtotal, currency)),
    discount: escapeHtml(money(order.discount, currency)),
    deliveryFee: escapeHtml(money(order.delivery_fee, currency)),
    tax: escapeHtml(money(order.tax, currency)),
    total: escapeHtml(money(order.total, currency)),
    amountReceived: escapeHtml(money(amountReceived, currency)),
    amountRemaining: escapeHtml(money(remaining, currency)),
    deliveryMethod: text(order.delivery_method),
    recipient: text(address?.fullName ?? order.customer_name),
    phone: text(address?.phone ?? order.customer_phone),
    deliveryAddress: addressLine(address, order.delivery_estimate),
    deliveryPersonnel: text(DELIVERY_PERSONNEL.name),
    deliveryPersonnelPhone: text(DELIVERY_PERSONNEL.phone),
  })

  return {
    subject: `We've received your order ${order.order_number} – Moda ve`,
    html,
  }
}

const ORDER_STATUS_MESSAGES: Record<string, { heading: string; message: string }> = {
  processing: {
    heading: 'Your Order Is Being Prepared',
    message: 'We have started processing your order. Our team will keep you updated as it progresses.',
  },
  shipped: {
    heading: 'Your Order Has Shipped',
    message: 'Your order is on its way. Please keep your delivery contact details available.',
  },
  delivered: {
    heading: 'Your Order Was Delivered',
    message: 'Your order has been marked as delivered. Thank you for shopping with Moda ve.',
  },
  cancelled: {
    heading: 'Your Order Was Cancelled',
    message: 'Your order has been cancelled. Contact support if you have questions about this update.',
  },
}

export function renderOrderStatusEmail(
  order: OrderRow,
  status: string,
  config?: Pick<ResendConfig, 'supportEmail' | 'websiteUrl'>,
): {
  subject: string
  html: string
} {
  const meta = ORDER_STATUS_MESSAGES[status] ?? {
    heading: 'Order Status Update',
    message: 'Your order status has been updated.',
  }
  const appUrl = (config?.websiteUrl ?? Deno.env.get('APP_URL') ?? 'https://modave.shop').replace(/\/$/, '')
  const supportEmail = config?.supportEmail ?? Deno.env.get('SUPPORT_EMAIL') ?? 'support@modave.shop'
  const orderDate = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' })
    .format(new Date(order.created_at))
  const items = (order.order_items ?? []).map((item) => `
    <tr>
      <td style="font-size:13px; color:#222222;">${text(item.name)}<br><span style="font-size:11px; color:#888888;">${text(item.variation, '')}</span></td>
      <td align="center" style="font-size:13px; color:#222222;">${text(item.quantity)}</td>
      <td align="right" style="font-size:13px; color:#222222;">${escapeHtml(money(item.line_total, 'NGN'))}</td>
    </tr>`).join('')
  const address = order.shipping_address
  let html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${escapeHtml(meta.heading)} | Moda ve</title></head><body style="margin:0;padding:0;background-color:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#222222;"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f5f5;padding:30px 10px;"><tr><td align="center"><table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background-color:#ffffff;"><tr><td align="center" style="background-color:#111111;padding:30px 20px;"><a href="${escapeHtml(appUrl)}" style="color:#ffffff;text-decoration:none;font-size:30px;font-weight:bold;letter-spacing:4px;">MODA VE</a><p style="margin:8px 0 0;color:#cccccc;font-size:11px;letter-spacing:3px;">STYLE. ELEGANCE. YOU.</p></td></tr><tr><td align="center" style="padding:40px 30px 20px;"><h1 style="margin:0 0 12px;color:#171717;font-size:25px;font-weight:600;">${escapeHtml(meta.heading)}</h1><p style="margin:0;color:#666666;font-size:15px;line-height:25px;">Hi ${text(order.customer_name)},<br>${escapeHtml(meta.message)}</p></td></tr><tr><td style="padding:10px 30px 25px;"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8f8f8;border:1px solid #eeeeee;"><tr><td align="center" style="padding:20px;"><p style="margin:0 0 7px;color:#888888;font-size:11px;letter-spacing:1px;">ORDER NUMBER</p><p style="margin:0;color:#111111;font-size:20px;font-weight:bold;">${text(order.order_number)}</p><p style="margin:10px 0 0;color:#238344;font-size:13px;font-weight:bold;text-transform:uppercase;">${text(status)}</p></td></tr></table></td></tr><tr><td style="padding:0 30px 25px;"><h2 style="font-size:17px;color:#171717;margin:0 0 15px;border-bottom:1px solid #eeeeee;padding-bottom:12px;">Order Summary</h2><table width="100%" cellpadding="8" cellspacing="0" border="0"><tr><td style="color:#777777;font-size:13px;">Order Date</td><td align="right" style="color:#222222;font-size:13px;">${escapeHtml(orderDate)}</td></tr><tr><td style="color:#777777;font-size:13px;">Order Total</td><td align="right" style="color:#222222;font-size:13px;font-weight:bold;">${escapeHtml(money(order.total, 'NGN'))}</td></tr><tr><td style="color:#777777;font-size:13px;">Delivery Method</td><td align="right" style="color:#222222;font-size:13px;">${text(order.delivery_method)}</td></tr></table></td></tr><tr><td style="padding:0 30px 25px;"><h2 style="font-size:17px;color:#171717;margin:0 0 15px;border-bottom:1px solid #eeeeee;padding-bottom:12px;">Items Ordered</h2><table width="100%" cellpadding="10" cellspacing="0" border="0"><tr style="background-color:#f8f8f8;"><th align="left" style="font-size:12px;color:#777777;">Product</th><th align="center" style="font-size:12px;color:#777777;">Qty</th><th align="right" style="font-size:12px;color:#777777;">Amount</th></tr>${items}</table></td></tr><tr><td style="padding:0 30px 25px;"><h2 style="font-size:17px;color:#171717;margin:0 0 15px;border-bottom:1px solid #eeeeee;padding-bottom:12px;">Delivery Information</h2><p style="font-size:13px;color:#777777;line-height:22px;margin:0;"><strong style="color:#222222;">Recipient:</strong> ${text(address?.fullName ?? order.customer_name)}<br><strong style="color:#222222;">Phone:</strong> ${text(address?.phone ?? order.customer_phone)}<br><strong style="color:#222222;">Delivery Address:</strong> ${addressLine(address, order.delivery_estimate)}</p></td></tr><tr><td align="center" style="padding:30px;"><a href="${escapeHtml(appUrl)}" style="display:inline-block;padding:15px 32px;background-color:#111111;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;letter-spacing:1px;">CONTINUE SHOPPING</a></td></tr><tr><td align="center" style="padding:25px 30px;border-top:1px solid #eeeeee;"><p style="margin:0 0 8px;font-size:14px;font-weight:bold;color:#222222;">Need Help With Your Order?</p><p style="margin:0;font-size:13px;color:#777777;line-height:22px;">Email: <a href="mailto:${escapeHtml(supportEmail)}" style="color:#111111;text-decoration:none;font-weight:bold;">${escapeHtml(supportEmail)}</a><br>Website: <a href="${escapeHtml(appUrl)}" style="color:#111111;text-decoration:none;">${escapeHtml(appUrl.replace(/^https?:\/\//, ''))}</a></p></td></tr><tr><td align="center" style="background-color:#111111;padding:25px 20px;"><p style="margin:0 0 10px;color:#ffffff;font-size:18px;font-weight:bold;letter-spacing:3px;">MODA VE</p><p style="margin:0;color:#777777;font-size:10px;">&copy; 2026 Moda ve. All rights reserved.</p></td></tr></table></td></tr></table></body></html>`
  if (status === 'shipped') {
    html = html.replace('</body>', `
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f5f5;padding:0 10px 30px;">
        <tr><td align="center"><table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background-color:#ffffff;">
          <tr><td style="padding:0 30px 25px;"><p style="font-size:13px;color:#777777;line-height:22px;margin:0;">
            <strong style="color:#222222;">Delivery Personnel:</strong> ${text(DELIVERY_PERSONNEL.name)}<br>
            <strong style="color:#222222;">Delivery Contact:</strong> ${text(DELIVERY_PERSONNEL.phone)}
          </p></td></tr>
        </table></td></tr>
      </table></body>`)
  }
  return {
    subject: `Your Moda ve order ${order.order_number} is now ${status}`,
    html,
  }
}

async function postResend(
  config: ResendConfig,
  input: {
    to: string
    subject: string
    html: string
  },
): Promise<{ ok: boolean; id?: string; status: number; summary: string }> {
  const apiKey = config.apiKey
  if (!apiKey) return { ok: false, status: 0, summary: 'Resend API key is not configured.' }
  const fromEmail = config.senderEmail
  const fromName = config.senderName
  const replyTo = config.supportEmail
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: `${fromName} <${fromEmail}>`,
      to: [input.to],
      reply_to: replyTo,
      subject: input.subject,
      html: input.html,
    }),
  })
  const body = await res.text()
  let id: string | undefined
  try { id = String((JSON.parse(body) as { id?: string }).id ?? '') || undefined } catch { id = undefined }
  return {
    ok: res.ok,
    id,
    status: res.status,
    summary: body.slice(0, 500),
  }
}

export async function sendPaymentConfirmationEmail(
  sb: SupabaseClient,
  paymentId: string,
  claimOwner = 'system',
  claimedDeliveryId?: string,
): Promise<EmailSendResult> {
  let deliveryId = claimedDeliveryId
  if (!deliveryId) {
    const { data: claim, error: claimErr } = await sb.rpc('claim_transactional_email_delivery', {
      p_payment_id: paymentId,
      p_email_type: 'payment_confirmation',
      p_claim_owner: claimOwner,
    })
    if (claimErr) return { action: 'failed', reason: claimErr.message }
    const result = claim as { action?: string; deliveryId?: string; reason?: string }
    if (result.action !== 'send' || !result.deliveryId) {
      return { action: 'skipped', deliveryId: result.deliveryId, reason: result.reason }
    }
    deliveryId = result.deliveryId
  }

  const { data: payment, error: paymentErr } = await sb
    .from('payment_transactions')
    .select('id,order_id,kind,provider,reference,amount,status,paid_at,verified_at')
    .eq('id', paymentId)
    .maybeSingle()
  const { data: order, error: orderErr } = payment
    ? await sb.from('orders')
      .select(`id,order_number,customer_name,customer_email,customer_phone,order_status,payment_status,
        payment_method,delivery_method,delivery_estimate,shipping_address,subtotal,discount,delivery_fee,tax,total,
        cod_balance,created_at,order_items(product_id,name,variation,quantity,unit_price,line_total)`)
      .eq('id', payment.order_id)
      .maybeSingle()
    : { data: null, error: null }
  if (paymentErr || orderErr || !payment || !order) {
    const reason = paymentErr?.message ?? orderErr?.message ?? 'Payment or order was not found.'
    await sb.from('transactional_email_deliveries').update({
      status: 'failed', last_error: reason, updated_at: new Date().toISOString(),
    }).eq('id', deliveryId)
    return { action: 'failed', deliveryId, reason }
  }
  if (payment.status !== 'success') {
    await sb.from('transactional_email_deliveries').update({
      status: 'skipped', last_error: 'Payment is not successful.', updated_at: new Date().toISOString(),
    }).eq('id', deliveryId)
    return { action: 'skipped', deliveryId, reason: 'Payment is not successful.' }
  }

  const { data: successfulPayments, error: paymentsErr } = await sb
    .from('payment_transactions')
    .select('amount')
    .eq('order_id', payment.order_id)
    .eq('status', 'success')
    .in('kind', ['payment', 'commitment'])
  if (paymentsErr) {
    await sb.from('transactional_email_deliveries').update({
      status: 'failed', last_error: paymentsErr.message, updated_at: new Date().toISOString(),
    }).eq('id', deliveryId)
    return { action: 'failed', deliveryId, reason: paymentsErr.message }
  }
  const amountReceived = (successfulPayments ?? []).reduce(
    (sum, row) => sum + Number((row as { amount: number }).amount ?? 0),
    0,
  )

  const config = await resendConfig(sb)
  const rendered = renderPaymentConfirmationEmail(order as OrderRow, payment as PaymentRow, amountReceived, config)
  const resend = await postResend(config, {
    to: (order as OrderRow).customer_email,
    subject: rendered.subject,
    html: rendered.html,
  })
  const now = new Date().toISOString()
  const update = resend.ok
    ? {
        status: 'sent', resend_message_id: resend.id ?? null,
        last_error: null, response_summary: resend.summary,
        sent_at: now, claimed_by: null, claimed_at: null, updated_at: now,
      }
    : {
        status: 'failed', last_error: resend.summary || `HTTP ${resend.status}`,
        response_summary: resend.summary, claimed_by: null, claimed_at: null, updated_at: now,
      }
  const { error: updateErr } = await sb.from('transactional_email_deliveries').update(update).eq('id', deliveryId)
  if (updateErr) return { action: 'failed', deliveryId, reason: updateErr.message }
  return resend.ok
    ? { action: 'sent', deliveryId, messageId: resend.id, status: resend.status }
    : { action: 'failed', deliveryId, reason: resend.summary, status: resend.status }
}

export async function sendOrderStatusEmail(
  sb: SupabaseClient,
  orderId: string,
  status: string,
  claimOwner = 'system',
  claimedDeliveryId?: string,
): Promise<EmailSendResult> {
  if (!ORDER_STATUS_MESSAGES[status]) return { action: 'skipped', reason: 'Unsupported order status.' }
  let deliveryId = claimedDeliveryId
  if (!deliveryId) {
    const { data: claim, error: claimErr } = await sb.rpc('claim_order_status_email_delivery', {
      p_order_id: orderId,
      p_email_type: `order_${status}`,
      p_claim_owner: claimOwner,
    })
    if (claimErr) return { action: 'failed', reason: claimErr.message }
    const result = claim as { action?: string; deliveryId?: string; reason?: string }
    if (result.action !== 'send' || !result.deliveryId) {
      return { action: 'skipped', deliveryId: result.deliveryId, reason: result.reason }
    }
    deliveryId = result.deliveryId
  }
  const { data: order, error: orderErr } = await sb
    .from('orders')
    .select(`id,order_number,customer_name,customer_email,customer_phone,order_status,payment_status,
      payment_method,delivery_method,delivery_estimate,shipping_address,subtotal,discount,delivery_fee,tax,total,
      cod_balance,created_at,order_items(product_id,name,variation,quantity,unit_price,line_total)`)
    .eq('id', orderId)
    .maybeSingle()
  if (orderErr || !order) {
    const reason = orderErr?.message ?? 'Order was not found.'
    await sb.from('transactional_email_deliveries').update({
      status: 'failed', last_error: reason, updated_at: new Date().toISOString(),
    }).eq('id', deliveryId)
    return { action: 'failed', deliveryId, reason }
  }

  const config = await resendConfig(sb)
  const rendered = renderOrderStatusEmail(order as OrderRow, status, config)
  const resend = await postResend(config, {
    to: (order as OrderRow).customer_email,
    subject: rendered.subject,
    html: rendered.html,
  })
  const now = new Date().toISOString()
  const update = resend.ok
    ? {
        status: 'sent', resend_message_id: resend.id ?? null,
        last_error: null, response_summary: resend.summary,
        sent_at: now, claimed_by: null, claimed_at: null, updated_at: now,
      }
    : {
        status: 'failed', last_error: resend.summary || `HTTP ${resend.status}`,
        response_summary: resend.summary, claimed_by: null, claimed_at: null, updated_at: now,
      }
  const { error: updateErr } = await sb.from('transactional_email_deliveries').update(update).eq('id', deliveryId)
  if (updateErr) return { action: 'failed', deliveryId, reason: updateErr.message }
  return resend.ok
    ? { action: 'sent', deliveryId, messageId: resend.id, status: resend.status }
    : { action: 'failed', deliveryId, reason: resend.summary, status: resend.status }
}

export async function sendManualEmailResend(
  sb: SupabaseClient,
  deliveryId: string,
  claimOwner: string,
): Promise<EmailSendResult> {
  const { data: delivery, error } = await sb
    .from('transactional_email_deliveries')
    .select('id,email_type,order_id,payment_transaction_id,parent_delivery_id')
    .eq('id', deliveryId)
    .maybeSingle()
  if (error || !delivery?.parent_delivery_id) {
    return { action: 'skipped', deliveryId, reason: error?.message ?? 'Manual resend record was not found.' }
  }
  if (delivery.email_type === 'payment_confirmation') {
    if (!delivery.payment_transaction_id) {
      return { action: 'skipped', deliveryId, reason: 'Original confirmation is not linked to a payment.' }
    }
    return sendPaymentConfirmationEmail(sb, delivery.payment_transaction_id, claimOwner, deliveryId)
  }
  const status = String(delivery.email_type).replace(/^order_/, '')
  return sendOrderStatusEmail(sb, delivery.order_id, status, claimOwner, deliveryId)
}

export function scheduleOrderStatusEmail(
  sb: SupabaseClient,
  orderId: string,
  status: string,
  claimOwner: string,
): void {
  const run = sendOrderStatusEmail(sb, orderId, status, claimOwner).catch((error) => {
    console.warn('[transactional-email] order status failed:', error instanceof Error ? error.message : error)
  })
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void } }).EdgeRuntime
  if (runtime?.waitUntil) runtime.waitUntil(run)
  else void run
}

export function schedulePaymentConfirmationEmail(sb: SupabaseClient, paymentId: string, claimOwner: string): void {
  const run = sendPaymentConfirmationEmail(sb, paymentId, claimOwner).catch((error) => {
    console.warn('[transactional-email] confirmation failed:', error instanceof Error ? error.message : error)
  })
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void } }).EdgeRuntime
  if (runtime?.waitUntil) runtime.waitUntil(run)
  else void run
}
