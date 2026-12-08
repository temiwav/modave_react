import { CheckCircle2, Copy, Loader2, Package, Printer, ShieldAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { paymentMethodLabel, deliveryMethodInfo } from '@/config/commerce'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useToast } from '@/context/ToastProvider'
import { formatDateTime, formatNaira } from '@/lib/format'
import { orderService } from '@/services/orders'
import {
  initializePayment,
  launchAlatpayPopup,
  readPaymentContext,
  stashPaymentContext,
  verifyPayment,
  type AttemptStatus,
  type PaymentContext,
} from '@/services/payments.service'
import { EmptyState, PageLoader, StatusBadge } from '@/components/ui/primitives'
import { OrderTimeline } from '@/components/storefront/OrderTimeline'

export function OrderConfirmationPage() {
  const { orderNumber = '' } = useParams<{ orderNumber: string }>()
  const [searchParams] = useSearchParams()
  const { toast } = useToast()
  usePageMeta({ title: 'Order confirmation' })
  const { data: order, loading } = useAsync(`order:${orderNumber}`, () =>
    orderService.getByNumber(orderNumber),
  )

  const [ctx] = useState<PaymentContext | null>(() => readPaymentContext(orderNumber))
  const reference = searchParams.get('reference') ?? ctx?.reference ?? null
  const transactionId =
    searchParams.get('transactionId') ?? ctx?.transactionId ?? undefined
  const cancelled = searchParams.get('cancelled') === '1'

  const [paymentStatus, setPaymentStatus] = useState<AttemptStatus | null>(
    cancelled ? 'cancelled' : null,
  )
  const [orderPaymentStatus, setOrderPaymentStatus] = useState<string>()
  const [checking, setChecking] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const pollsLeft = useRef(6)

  /**
   * Authoritative reconciliation — the provider redirect or popup callback
   * never marks anything paid; this always goes through verify-payment.
   * Polls a few times while the provider still reports processing (the
   * webhook may land seconds after the customer returns).
   */
  const check = async () => {
    if (!reference || pollsLeft.current <= 0) return
    setChecking(true)
    const res = await verifyPayment({
      reference,
      email: ctx?.email ?? order?.customer.email,
      transactionId,
    })
    setChecking(false)
    if (!res.ok || !res.status) return
    setPaymentStatus(res.status)
    if (res.paymentStatus) setOrderPaymentStatus(res.paymentStatus)
    if (res.status === 'pending' || res.status === 'processing') {
      pollsLeft.current -= 1
      window.setTimeout(check, 5_000)
    }
  }

  useEffect(() => {
    if (order && reference && paymentStatus !== 'success' && !cancelled) void check()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.orderNumber])

  /** Re-initialize an attempt after a failed/cancelled/expired payment. */
  const retryPayment = async () => {
    if (!order || !ctx) return
    setRetrying(true)
    const init = await initializePayment({
      orderNumber: order.orderNumber,
      provider: ctx.provider,
      email: ctx.email,
    })
    if (!init.ok || !init.reference) {
      setRetrying(false)
      toast(init.reason ?? 'Could not restart the payment.', 'error')
      return
    }
    stashPaymentContext(order.orderNumber, { ...ctx, reference: init.reference })
    if (init.mode === 'redirect' && init.authorizationUrl) {
      window.location.href = init.authorizationUrl
      return
    }
    if (init.mode === 'bank-transfer' || !init.alatpay) {
      setRetrying(false)
      window.location.assign(
        `/order-confirmation/${order.orderNumber}?reference=${encodeURIComponent(init.reference)}`,
      )
      return
    }
    try {
      await launchAlatpayPopup({
        params: init.alatpay,
        amount: init.amount ?? 0,
        reference: init.reference,
        metadata: { orderNumber: order.orderNumber },
        onTransaction: (response) => {
          const txnId =
            typeof response?.transactionId === 'string' ? response.transactionId : undefined
          stashPaymentContext(order.orderNumber, { ...ctx, reference: init.reference!, transactionId: txnId })
          window.location.assign(
            `/order-confirmation/${order.orderNumber}?reference=${encodeURIComponent(init.reference!)}` +
              (txnId ? `&transactionId=${encodeURIComponent(txnId)}` : ''),
          )
        },
        onClose: () => setRetrying(false),
      })
    } catch {
      setRetrying(false)
      toast('The payment window could not open.', 'error')
    }
  }

  if (loading) return <PageLoader label="Loading order" />

  if (!order) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="Order not found"
          message="We could not find that order — check the number and try again."
          action={<Link to="/track-order" className="btn btn-primary">Track an order</Link>}
        />
      </div>
    )
  }

  const rows: Array<[string, string]> = [
    ['Subtotal', formatNaira(order.subtotal)],
    ...(order.discount > 0 ? [['Discount', `−${formatNaira(order.discount)}`] as [string, string]] : []),
    ['Delivery', order.deliveryFee > 0 ? formatNaira(order.deliveryFee) : 'Free'],
    ...(order.tax > 0 ? [['Tax', formatNaira(order.tax)] as [string, string]] : []),
  ]

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        {/* Success header */}
        <div className="text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-success-soft">
            <CheckCircle2 className="size-8 text-success" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">Thank you, {order.customer.name.split(' ')[0]}!</h1>
          <p className="mt-2 text-sm text-muted">
            Your order <span className="font-semibold text-ink">{order.orderNumber}</span> has been placed.
            A confirmation will be sent to {order.customer.email}.
          </p>
        </div>

        {/* Payment state banner — authoritative result from verify-payment. */}
        {paymentStatus === 'success' && (
          <div className="mt-6 flex items-center gap-3 rounded-card-lg border border-success/30 bg-success-soft p-4 text-sm text-success">
            <CheckCircle2 className="size-5 shrink-0" />
            <p className="font-medium">
              {ctx?.purpose === 'commitment'
                ? 'Commitment fee received — the balance is due on delivery.'
                : 'Payment confirmed — your order is being prepared.'}
            </p>
          </div>
        )}
        {(paymentStatus === 'pending' || paymentStatus === 'processing') && (
          <div className="mt-6 flex items-center gap-3 rounded-card-lg border border-info/30 bg-info-soft p-4 text-sm text-info">
            <Loader2 className="size-5 shrink-0 animate-spin" />
            <p>
              We’re confirming your payment — this usually takes a few seconds.{' '}
              <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void check()} disabled={checking}>
                {checking ? 'Checking…' : 'Refresh status'}
              </button>
            </p>
          </div>
        )}
        {(paymentStatus === 'failed' || paymentStatus === 'cancelled' || paymentStatus === 'expired') && (
          <div className="mt-6 flex items-center gap-3 rounded-card-lg border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
            <ShieldAlert className="size-5 shrink-0" />
            <p>
              The payment {paymentStatus === 'cancelled' ? 'was cancelled' : paymentStatus === 'expired' ? 'expired' : 'did not go through'} — your order is saved and unpaid.
              {ctx && (
                <>
                  {' '}
                  <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void retryPayment()} disabled={retrying}>
                    {retrying ? 'Restarting…' : 'Try payment again'}
                  </button>
                </>
              )}
            </p>
          </div>
        )}

        {/* Virtual account details for ALATPay bank-transfer payments. */}
        {ctx?.virtualAccount && paymentStatus !== 'success' && (
          <div className="mt-6 rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-base font-semibold">Complete your bank transfer</h2>
            <p className="mt-1 text-sm text-muted">Transfer exactly {formatNaira(ctx.amount ?? order.total)} to this dedicated account — it’s only for this order.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-control bg-canvas p-3">
                <p className="text-xs text-muted">Account number</p>
                <p className="mt-1 flex items-center gap-2 font-mono text-sm font-semibold">
                  {ctx.virtualAccount.accountNumber}
                  <button
                    type="button"
                    aria-label="Copy account number"
                    className="text-faint hover:text-ink"
                    onClick={() => void navigator.clipboard?.writeText(ctx.virtualAccount!.accountNumber)}
                  >
                    <Copy className="size-3.5" />
                  </button>
                </p>
              </div>
              <div className="rounded-control bg-canvas p-3">
                <p className="text-xs text-muted">Bank</p>
                <p className="mt-1 text-sm font-semibold">{ctx.virtualAccount.bankName}</p>
              </div>
              <div className="rounded-control bg-canvas p-3">
                <p className="text-xs text-muted">Expires</p>
                <p className="mt-1 text-sm font-semibold">
                  {ctx.virtualAccount.expiresAt ? formatDateTime(ctx.virtualAccount.expiresAt) : '—'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Meta strip */}
        <div className="mt-8 grid grid-cols-2 gap-4 rounded-card-lg border border-line bg-canvas p-5 text-center sm:grid-cols-4">
          <div>
            <p className="text-xs text-muted">Order number</p>
            <p className="mt-1 text-sm font-semibold">{order.orderNumber}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Date</p>
            <p className="mt-1 text-sm font-semibold">{formatDateTime(order.createdAt)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Payment</p>
            <p className="mt-1"><StatusBadge status={orderPaymentStatus ?? order.paymentStatus} /></p>
          </div>
          <div>
            <p className="text-xs text-muted">Status</p>
            <p className="mt-1"><StatusBadge status={order.orderStatus} /></p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {/* Items */}
          <div className="rounded-card-lg border border-line bg-paper p-5 sm:col-span-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Package className="size-4 text-accent" /> Items ({order.items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
            <ul className="mt-4 divide-y divide-line">
              {order.items.map((item, i) => (
                <li key={i} className="flex items-center gap-4 py-3.5">
                  {item.image && <img src={item.image} alt="" className="size-14 rounded-control object-cover" />}
                  <div className="flex-1">
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted">
                      {item.variation ? `${item.variation} · ` : ''}×{item.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">{formatNaira(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 border-t border-line pt-4 text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between py-1">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
              <div className="mt-2 flex justify-between border-t border-line pt-3">
                <dt className="font-medium">Total</dt>
                <dd className="font-display text-lg font-semibold">{formatNaira(order.total)}</dd>
              </div>
            </dl>
          </div>

          {/* Delivery */}
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-base font-semibold">Delivery</h2>
            {order.shippingAddress ? (
              <address className="mt-3 text-sm not-italic text-muted">
                <p className="font-medium text-ink">{order.shippingAddress.fullName}</p>
                <p>{order.shippingAddress.line1}</p>
                {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                <p>{order.shippingAddress.city}, {order.shippingAddress.state}</p>
                <p>{order.shippingAddress.phone}</p>
              </address>
            ) : (
              <p className="mt-3 text-sm text-muted">Store pickup — Modave Studio, Lagos.</p>
            )}
            {order.deliveryMethod && (
              <p className="mt-3 text-xs text-muted">
                {deliveryMethodInfo(String(order.deliveryMethod)).label} · {deliveryMethodInfo(String(order.deliveryMethod)).estimate}
              </p>
            )}
          </div>

          {/* Payment */}
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-base font-semibold">Payment</h2>
            <p className="mt-3 text-sm text-muted">{paymentMethodLabel(String(order.paymentMethod))}</p>
            {order.paymentReference && (
              <p className="mt-1 text-xs text-faint">Ref: {order.paymentReference}</p>
            )}
            {order.notes && <p className="mt-3 rounded-control bg-canvas p-3 text-xs text-muted">{order.notes}</p>}
          </div>
        </div>

        {/* Timeline */}
        {order.timeline && order.timeline.length > 0 && (
          <div className="mt-6 rounded-card-lg border border-line bg-paper p-5">
            <h2 className="text-base font-semibold">Order progress</h2>
            <div className="mt-4">
              <OrderTimeline timeline={order.timeline} />
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/shop" className="btn btn-primary">Continue shopping</Link>
          <Link to="/track-order" className="btn btn-outline">Track this order</Link>
          <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
            <Printer className="size-4" /> Print
          </button>
        </div>
      </div>
    </div>
  )
}
