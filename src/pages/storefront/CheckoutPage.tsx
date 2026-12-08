import { CheckCircle2, CreditCard, Info, MapPin, TicketPercent, Truck } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { paymentMethods, deliveryMethods, nigerianStates } from '@/config/commerce'
import { coupons } from '@/data/admin'
import { useAuth } from '@/context/AuthProvider'
import { useCart } from '@/context/CartProvider'
import { useToast } from '@/context/ToastProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { calculateTotals } from '@/lib/cart'
import { cx, formatNaira } from '@/lib/format'
import {
  checkoutAddress,
  emptyCheckoutValues,
  validateCheckout,
  type CheckoutErrors,
  type CheckoutValues,
} from '@/lib/validation'
import { orderService } from '@/services/orders'
import {
  initializePayment,
  launchAlatpayPopup,
  stashPaymentContext,
  type AlatpayChannel,
  type PaymentProviderId,
} from '@/services/payments.service'
import { OrderSummaryCard } from '@/components/cart/OrderSummaryCard'
import { Breadcrumbs, Spinner } from '@/components/ui/primitives'
import { Field, TextArea, TextInput, Select } from '@/components/ui/forms'

function SectionCard({
  step,
  title,
  icon,
  children,
}: {
  step: number
  title: string
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6" aria-labelledby={`checkout-step-${step}`}>
      <h2 id={`checkout-step-${step}`} className="flex items-center gap-3 text-base font-semibold">
        <span className="flex size-7 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{step}</span>
        <span className="inline-flex items-center gap-2">{icon}{title}</span>
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

export function CheckoutPage() {
  usePageMeta({ title: 'Checkout' })
  const cart = useCart()
  const { session } = useAuth()
  const { toast } = useToast()
  // One key per checkout mount — a double-submit returns the same order.
  const idempotencyKey = useRef(crypto.randomUUID()).current
  const navigate = useNavigate()

  const [values, setValues] = useState<CheckoutValues>(emptyCheckoutValues)
  const [errors, setErrors] = useState<CheckoutErrors>({})
  const [placing, setPlacing] = useState(false)
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<string>()
  /** Provider used to pay the COD commitment fee online. */
  const [codFeeProvider, setCodFeeProvider] = useState<PaymentProviderId>('alatpay')
  /** ALATPay channel: hosted popup or a generated virtual account. */
  const [alatpayChannel, setAlatpayChannel] = useState<AlatpayChannel>('popup')

  const set = (field: keyof CheckoutValues, value: string) => {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  const subtotal = cart.lines.reduce((s, l) => s + l.lineTotal, 0)

  const discount = useMemo(() => {
    if (!appliedCoupon) return 0
    const coupon = coupons.find((c) => c.code === appliedCoupon && c.active)
    if (!coupon) return 0
    if (coupon.minimumPurchase && subtotal < coupon.minimumPurchase) return 0
    const raw = coupon.discountType === 'percentage' ? (subtotal * coupon.discountValue) / 100 : coupon.discountValue
    return Math.min(coupon.maximumDiscount ?? raw, raw)
  }, [appliedCoupon, subtotal])

  const totals = calculateTotals(cart.lines, values.state || undefined, values.deliveryMethod, discount)

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase()
    if (!code) return
    const coupon = coupons.find((c) => c.code === code && c.active)
    if (!coupon) {
      toast('That coupon code is not valid.', 'error')
      return
    }
    if (coupon.minimumPurchase && subtotal < coupon.minimumPurchase) {
      toast(`This coupon needs a minimum order of ${formatNaira(coupon.minimumPurchase)}.`, 'warning')
      return
    }
    setAppliedCoupon(code)
    toast(`Coupon ${code} applied.`, 'success')
  }

  const placeOrder = async () => {
    const nextErrors = validateCheckout(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      toast('Please fix the highlighted fields.', 'error')
      return
    }
    setPlacing(true)
    const result = await orderService.placeOrder({
      userId: session?.uid ?? 'guest',
      lines: cart.lines,
      customer: { name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim() },
      paymentMethod: values.paymentMethod,
      deliveryMethod: values.deliveryMethod,
      deliveryEstimate: deliveryMethods.find((m) => m.id === values.deliveryMethod)?.estimate,
      shippingAddress: values.deliveryMethod === 'pickup' ? undefined : checkoutAddress(values),
      couponCode: appliedCoupon,
      notes: values.notes.trim() || undefined,
      idempotencyKey,
      totals,
    })
    if (!result.ok || !result.order) {
      setPlacing(false)
      toast(result.reason ?? 'Could not place the order.', 'error')
      return
    }
    await startPayment(result.order.orderNumber)
  }

  /**
   * The order exists server-side — now initialize the chosen provider and
   * launch its hosted flow. COD orders pay only the commitment fee online
   * (the Edge Function derives kind + amount from the stored order).
   * Any failure here still lands on the confirmation page, which offers
   * safe retry/reconciliation — the order is never lost.
   */
  const startPayment = async (orderNumber: string) => {
    const provider: PaymentProviderId =
      values.paymentMethod === 'cash-on-delivery'
        ? codFeeProvider
        : (values.paymentMethod as PaymentProviderId)
    const purpose = values.paymentMethod === 'cash-on-delivery' ? 'commitment' : 'payment'
    const email = values.email.trim()

    const init = await initializePayment({
      orderNumber,
      provider,
      email,
      alatpayChannel: provider === 'alatpay' ? alatpayChannel : undefined,
    })
    if (!init.ok || !init.reference) {
      setPlacing(false)
      cart.clear()
      toast(
        init.reason ?? 'Your order was placed, but the payment could not start — retry it from the confirmation page.',
        'error',
      )
      navigate(`/order-confirmation/${orderNumber}`)
      return
    }

    stashPaymentContext(orderNumber, {
      reference: init.reference,
      provider,
      email,
      amount: init.amount,
      purpose,
      virtualAccount: init.virtualAccount,
    })

    if (init.mode === 'redirect' && init.authorizationUrl) {
      cart.clear()
      window.location.href = init.authorizationUrl
      return
    }

    if (init.mode === 'bank-transfer') {
      setPlacing(false)
      cart.clear()
      navigate(`/order-confirmation/${orderNumber}?reference=${encodeURIComponent(init.reference)}`)
      return
    }

    // ALATPay hosted popup — the onTransaction response is only a hint;
    // verify-payment on the confirmation page is authoritative.
    let popupResolved = false
    try {
      await launchAlatpayPopup({
        params: init.alatpay!,
        amount: init.amount ?? 0,
        reference: init.reference,
        metadata: { orderNumber },
        onTransaction: (response) => {
          popupResolved = true
          const transactionId =
            typeof response?.transactionId === 'string' ? response.transactionId : undefined
          stashPaymentContext(orderNumber, {
            reference: init.reference!,
            provider,
            email,
            amount: init.amount,
            transactionId,
            purpose,
          })
          cart.clear()
          navigate(
            `/order-confirmation/${orderNumber}?reference=${encodeURIComponent(init.reference!)}` +
              (transactionId ? `&transactionId=${encodeURIComponent(transactionId)}` : ''),
          )
        },
        onClose: () => {
          if (popupResolved) return
          popupResolved = true
          setPlacing(false)
          cart.clear()
          navigate(`/order-confirmation/${orderNumber}?reference=${encodeURIComponent(init.reference!)}`)
        },
      })
    } catch {
      setPlacing(false)
      cart.clear()
      toast('The payment window could not open — retry from the confirmation page.', 'error')
      navigate(`/order-confirmation/${orderNumber}?reference=${encodeURIComponent(init.reference)}`)
    }
  }

  if (cart.lines.length === 0) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-md rounded-card-lg border border-line bg-paper p-8 text-center">
          <CheckCircle2 className="mx-auto size-10 text-faint" />
          <h1 className="mt-3 text-xl font-semibold">Nothing to check out yet</h1>
          <p className="mt-2 text-sm text-muted">Add something to your bag first.</p>
          <Link to="/shop" className="btn btn-primary mt-5">Continue shopping</Link>
        </div>
      </div>
    )
  }

  const isPickup = values.deliveryMethod === 'pickup'
  const isCod = values.paymentMethod === 'cash-on-delivery'
  const codFee = isCod ? Math.round(totals.total * 0.25) : 0

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Cart', href: '/cart' }, { label: 'Checkout' }]} />
      <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Checkout</h1>
      <p className="mt-2 text-sm text-muted">Complete your order — it only takes a minute.</p>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          {/* 1 — Contact */}
          <SectionCard step={1} title="Your details" icon={<CreditCard className="size-4 text-accent" />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required error={errors.name} className="sm:col-span-2">
                <TextInput value={values.name} invalid={!!errors.name} onChange={(e) => set('name', e.target.value)} placeholder="Adaeze Okafor" autoComplete="name" />
              </Field>
              <Field label="Email" required error={errors.email}>
                <TextInput type="email" value={values.email} invalid={!!errors.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" autoComplete="email" />
              </Field>
              <Field label="Phone" required error={errors.phone}>
                <TextInput type="tel" value={values.phone} invalid={!!errors.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+234 801 234 5678" autoComplete="tel" />
              </Field>
            </div>
          </SectionCard>

          {/* 2 — Delivery */}
          <SectionCard step={2} title="Delivery" icon={<Truck className="size-4 text-accent" />}>
            <div className="grid gap-3 sm:grid-cols-3">
              {deliveryMethods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={values.deliveryMethod === m.id}
                  onClick={() => set('deliveryMethod', m.id)}
                  className={cx(
                    'rounded-card border p-4 text-left transition-colors',
                    values.deliveryMethod === m.id ? 'border-ink bg-canvas' : 'border-line hover:border-line-strong',
                  )}
                >
                  <span className="block text-sm font-semibold">{m.label}</span>
                  <span className="mt-1 block text-xs text-muted">{m.estimate}</span>
                  {m.note && <span className="mt-1 block text-xs text-muted">{m.note}</span>}
                </button>
              ))}
            </div>

            {isPickup ? (
              <div className="mt-4 flex gap-3 rounded-control border border-info/30 bg-info-soft p-4 text-sm text-info">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-medium">Pickup — Modave Studio, Lagos</p>
                  <p className="mt-1 text-xs">Bring your order number and a valid ID. Ready ~6 hours after ordering.</p>
                </div>
              </div>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="Recipient name" required error={errors.fullName}>
                  <TextInput value={values.fullName} invalid={!!errors.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Receiver's name" />
                </Field>
                <Field label="State" required error={errors.state}>
                  <Select value={values.state} invalid={!!errors.state} onChange={(e) => set('state', e.target.value)}>
                    <option value="">Select state…</option>
                    {nigerianStates.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Street address" required error={errors.addressLine1} className="sm:col-span-2">
                  <TextInput value={values.addressLine1} invalid={!!errors.addressLine1} onChange={(e) => set('addressLine1', e.target.value)} placeholder="House number and street" autoComplete="address-line1" />
                </Field>
                <Field label="City / area" required error={errors.city}>
                  <TextInput value={values.city} invalid={!!errors.city} onChange={(e) => set('city', e.target.value)} placeholder="Lekki, Ikeja, Wuse…" />
                </Field>
                <Field label="Landmark / extra" hint="Optional">
                  <TextInput value={values.addressLine2} onChange={(e) => set('addressLine2', e.target.value)} placeholder="Apartment, landmark…" />
                </Field>
                <Field label="Order notes" hint="Optional" className="sm:col-span-2">
                  <TextArea value={values.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Delivery instructions, gift note…" />
                </Field>
              </div>
            )}
          </SectionCard>

          {/* 3 — Payment */}
          <SectionCard step={3} title="Payment" icon={<CreditCard className="size-4 text-accent" />}>
            <div className="flex flex-col gap-3" role="radiogroup" aria-label="Payment method">
              {paymentMethods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={values.paymentMethod === m.id}
                  onClick={() => set('paymentMethod', m.id)}
                  className={cx(
                    'flex items-start gap-3 rounded-card border p-4 text-left transition-colors',
                    values.paymentMethod === m.id ? 'border-ink bg-canvas' : 'border-line hover:border-line-strong',
                  )}
                >
                  <span className={cx('mt-1 size-4 shrink-0 rounded-full border-4', values.paymentMethod === m.id ? 'border-accent' : 'border-line-strong')} />
                  <span>
                    <span className="block text-sm font-semibold">{m.label}</span>
                    <span className="mt-0.5 block text-xs text-muted">{m.description}</span>
                  </span>
                </button>
              ))}
            </div>
            {values.paymentMethod === 'alatpay' && (
              <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label="ALATPay payment channel">
                {(
                  [
                    { id: 'popup' as AlatpayChannel, label: 'Pay now', note: 'Secure ALATPay checkout — card, transfer or USSD.' },
                    { id: 'bank-transfer' as AlatpayChannel, label: 'Bank transfer', note: 'Get a dedicated virtual account number for this order.' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={alatpayChannel === c.id}
                    onClick={() => setAlatpayChannel(c.id)}
                    className={cx(
                      'flex items-start gap-3 rounded-control border px-4 py-3 text-left transition-colors',
                      alatpayChannel === c.id ? 'border-ink bg-canvas' : 'border-line hover:border-line-strong',
                    )}
                  >
                    <span className={cx('mt-0.5 size-3.5 shrink-0 rounded-full border-4', alatpayChannel === c.id ? 'border-accent' : 'border-line-strong')} />
                    <span>
                      <span className="block text-xs font-semibold">{c.label}</span>
                      <span className="mt-0.5 block text-xs text-muted">{c.note}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
            {isCod && (
              <div className="mt-4 flex flex-col gap-3">
                <p className="flex gap-2 rounded-control border border-warning/30 bg-warning-soft p-3.5 text-xs text-warning">
                  <Info className="size-4 shrink-0" />
                  Pay-on-delivery needs a {formatNaira(codFee)} commitment fee (25%) paid online now; the balance is due when your order arrives.
                </p>
                <div role="radiogroup" aria-label="Commitment fee payment provider" className="grid gap-2 sm:grid-cols-2">
                  {(
                    [
                      { id: 'alatpay' as PaymentProviderId, label: 'Pay fee with ALATPay', note: 'Recommended' },
                      { id: 'bachs' as PaymentProviderId, label: 'Pay fee with Bachs', note: 'Alternative' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={codFeeProvider === p.id}
                      onClick={() => setCodFeeProvider(p.id)}
                      className={cx(
                        'rounded-control border px-4 py-3 text-left transition-colors',
                        codFeeProvider === p.id ? 'border-ink bg-canvas' : 'border-line hover:border-line-strong',
                      )}
                    >
                      <span className="block text-xs font-semibold">{p.label}</span>
                      <span className="mt-0.5 block text-xs text-muted">{p.note}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="mt-4 text-xs text-muted">
              Payments are processed securely by {values.paymentMethod === 'bachs' ? 'Bachs' : 'ALATPay'} — card details never touch Modave.
            </p>
          </SectionCard>
        </div>

        {/* Summary column */}
        <div className="sticky top-24 flex flex-col gap-4">
          <div className="rounded-card-lg border border-line bg-paper p-5">
            <h2 className="font-display text-lg font-semibold">Your order ({cart.count})</h2>
            <ul className="mt-4 max-h-64 divide-y divide-line overflow-y-auto">
              {cart.lines.map((line) => (
                <li key={`${line.product.id}:${line.size ?? ''}:${line.color ?? ''}`} className="flex items-center gap-3 py-3">
                  <img src={line.product.thumbnail ?? line.product.images[0]} alt="" className="size-14 rounded-control object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-medium">{line.product.name}</p>
                    <p className="text-xs text-muted">
                      {[line.color, line.size].filter(Boolean).join(' / ')}{line.color || line.size ? ' · ' : ''}×{line.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">{formatNaira(line.lineTotal)}</span>
                </li>
              ))}
            </ul>

            {/* Coupon */}
            <div className="mt-4 border-t border-line pt-4">
              {appliedCoupon ? (
                <div className="flex items-center justify-between rounded-control border border-success/30 bg-success-soft px-3.5 py-2.5 text-sm">
                  <span className="inline-flex items-center gap-2 font-medium text-success">
                    <TicketPercent className="size-4" /> {appliedCoupon}
                  </span>
                  <button type="button" className="text-xs text-muted hover:text-danger" onClick={() => setAppliedCoupon(undefined)}>
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon code"
                    aria-label="Coupon code"
                    className="field h-10 text-xs uppercase"
                  />
                  <button type="button" className="btn btn-outline btn-sm" onClick={applyCoupon}>Apply</button>
                </div>
              )}
            </div>
          </div>

          <OrderSummaryCard totals={totals}>
            <button type="button" className="btn btn-accent btn-block btn-lg mt-5" disabled={placing} onClick={placeOrder}>
              {placing ? <Spinner className="size-4 border-white/30 border-t-white" /> : null}
              {placing ? 'Placing order…' : `Place order — ${formatNaira(totals.total)}`}
            </button>
            <p className="mt-3 text-center text-xs text-muted">
              By placing your order you agree to our{' '}
              <Link to="/terms" className="underline underline-offset-2">terms of use</Link>.
            </p>
          </OrderSummaryCard>
        </div>
      </div>
    </div>
  )
}
