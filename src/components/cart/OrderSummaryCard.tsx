import { formatNaira } from '@/lib/format'
import type { CartTotals } from '@/lib/cart'

/** Shared order-totals block used by cart, checkout and confirmation. */
export function OrderSummaryCard({
  totals,
  deliveryNote,
  children,
}: {
  totals: CartTotals
  deliveryNote?: string
  children?: React.ReactNode
}) {
  const rows: Array<[string, string | null]> = [
    ['Subtotal', formatNaira(totals.subtotal)],
    totals.discount > 0 ? ['Discount', `−${formatNaira(totals.discount)}`] : [null as never, null],
    ['Delivery', totals.deliveryFee > 0 ? formatNaira(totals.deliveryFee) : 'Free'],
    totals.tax > 0 ? ['Tax', formatNaira(totals.tax)] : [null as never, null],
  ]
  return (
    <div className="rounded-card-lg border border-line bg-paper p-5">
      <h3 className="font-display text-lg font-semibold">Order summary</h3>
      <dl className="mt-4 flex flex-col gap-2.5 text-sm">
        {rows.map(([label, value], i) =>
          label ? (
            <div key={i} className="flex items-center justify-between">
              <dt className="text-muted">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {deliveryNote && <p className="mt-3 text-xs text-muted">{deliveryNote}</p>}
      <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
        <span className="text-sm font-medium">Total</span>
        <span className="font-display text-xl font-semibold">{formatNaira(totals.total)}</span>
      </div>
      {children}
    </div>
  )
}
