import { ChevronLeft, ChevronRight, Minus, Plus, Star } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx, formatNaira } from '@/lib/format'

/* ---------- Feedback states ---------- */

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-block size-5 animate-spin rounded-full border-2 border-line border-t-ink',
        className,
      )}
      role="status"
      aria-label="Loading"
    />
  )
}

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted">
      <Spinner className="size-7" />
      <p className="text-sm">{label}…</p>
    </div>
  )
}

export function EmptyState({
  title,
  message,
  action,
  icon,
}: {
  title: string
  message?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong bg-canvas px-6 py-14 text-center">
      {icon && <div className="text-faint">{icon}</div>}
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {message && <p className="max-w-sm text-sm text-muted">{message}</p>}
      {action}
    </div>
  )
}

/* ---------- Price ---------- */

export function Price({
  price,
  originalPrice,
  className,
}: {
  price: number
  originalPrice?: number
  className?: string
}) {
  return (
    <span className={cx('inline-flex items-baseline gap-2', className)}>
      <span className="font-display font-semibold">{formatNaira(price)}</span>
      {originalPrice && originalPrice > price && (
        <span className="text-sm text-faint line-through">{formatNaira(originalPrice)}</span>
      )}
    </span>
  )
}

/* ---------- Rating stars ---------- */

export function Rating({ value = 0, count, className }: { value?: number; count?: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1', className)}>
      <span className="inline-flex" aria-label={`Rated ${value} out of 5`}>
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            className={cx('size-3.5', i < Math.round(value) ? 'fill-warning text-warning' : 'text-line-strong')}
          />
        ))}
      </span>
      {count != null && <span className="text-xs text-muted">({count})</span>}
    </span>
  )
}

/* ---------- Breadcrumbs ---------- */

export function Breadcrumbs({
  items,
  className,
}: {
  items: Array<{ label: string; href?: string }>
  className?: string
}) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-faint">/</span>}
            {item.href ? (
              <Link to={item.href} className="hover:text-ink">
                {item.label}
              </Link>
            ) : (
              <span className="text-ink">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

/* ---------- Pagination ---------- */

export function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}) {
  if (pageCount <= 1) return null
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1)
  return (
    <nav className="flex items-center justify-center gap-1.5" aria-label="Pagination">
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft className="size-4" />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          aria-current={p === page ? 'page' : undefined}
          className={cx(
            'size-9 rounded-control border text-sm font-medium transition-colors',
            p === page
              ? 'border-ink bg-ink text-white'
              : 'border-line bg-paper text-muted hover:border-ink hover:text-ink',
          )}
          onClick={() => onChange(p)}
        >
          {p}
        </button>
      ))}
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight className="size-4" />
      </button>
    </nav>
  )
}

/* ---------- Quantity stepper (mirrors .mdv-qty) ---------- */

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  size = 'md',
}: {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  size?: 'sm' | 'md'
}) {
  const h = size === 'sm' ? 'h-9' : 'h-11'
  const btn = size === 'sm' ? 'w-9' : 'w-11'
  return (
    <div className={cx('inline-flex items-stretch overflow-hidden rounded-control border border-line', h)}>
      <button
        type="button"
        aria-label="Decrease quantity"
        className={cx('flex items-center justify-center text-muted transition-colors hover:bg-canvas disabled:opacity-40', btn)}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus className="size-4" />
      </button>
      <span className="flex w-11 items-center justify-center border-x border-line text-sm font-semibold" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        className={cx('flex items-center justify-center text-muted transition-colors hover:bg-canvas disabled:opacity-40', btn)}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}

/* ---------- Status badge (order/payment/customer statuses) ---------- */

const STATUS_TONES: Record<string, string> = {
  pending: 'badge-warning',
  processing: 'badge-info',
  'part-paid': 'badge-info',
  paid: 'badge-success',
  shipped: 'badge-info',
  delivered: 'badge-success',
  cancelled: 'badge-danger',
  failed: 'badge-danger',
  refunded: 'badge-danger',
  expired: 'badge-danger',
  active: 'badge-success',
  suspended: 'badge-danger',
  in_stock: 'badge-success',
  low_stock: 'badge-warning',
  out_of_stock: 'badge-danger',
  preorder: 'badge-info',
  sent: 'badge-success',
  draft: 'badge-outline',
}

export function StatusBadge({ status }: { status?: string }) {
  const tone = STATUS_TONES[status ?? ''] ?? 'badge-outline'
  const label = (status ?? 'unknown').replace(/[-_]/g, ' ')
  return <span className={cx('badge', tone)}>{label}</span>
}
