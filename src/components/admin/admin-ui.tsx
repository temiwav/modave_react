import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx, formatNaira } from '@/lib/format'

/** Shared admin UI kit — mirrors Squar2Cart's admin-ui pattern, Modave-styled. */

export function AdminPageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
}: {
  title: string
  subtitle?: string
  breadcrumbs?: Array<{ label: string; href?: string }>
  actions?: ReactNode
}) {
  return (
    <div className="mb-6">
      {breadcrumbs && (
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-1 text-xs text-muted">
            {breadcrumbs.map((b, i) => (
              <li key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3" />}
                {b.href ? <Link to={b.href} className="hover:text-ink">{b.label}</Link> : <span className="text-ink">{b.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}

export function AdminCard({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-card-lg border border-line bg-paper p-5', className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function StatCard({
  label,
  value,
  delta,
  icon,
}: {
  label: string
  value: string | number
  delta?: number
  icon?: ReactNode
}) {
  return (
    <div className="rounded-card-lg border border-line bg-paper p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tracking-wide text-muted uppercase">{label}</p>
        {icon}
      </div>
      <p className="mt-2 font-display text-2xl font-semibold">{value}</p>
      {delta != null && (
        <p className={cx('mt-1 text-xs font-medium', delta >= 0 ? 'text-success' : 'text-danger')}>
          {delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}% vs last week
        </p>
      )}
    </div>
  )
}

/* ---------- Simple SVG charts (no chart lib needed) ---------- */

export function BarChart({
  data,
  height = 180,
  format = (v: number) => formatNaira(v),
}: {
  data: Array<{ label: string; value: number }>
  height?: number
  format?: (v: number) => string
}) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <div>
      <div className="flex items-end gap-3" style={{ height }}>
        {data.map((d) => (
          <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
            <span className="text-[10px] text-muted">{format(d.value)}</span>
            <div
              className="w-full max-w-12 rounded-t-[4px] bg-ink/85 transition-all hover:bg-accent"
              style={{ height: `${Math.max(4, (d.value / max) * (height - 30))}px` }}
              title={`${d.label}: ${format(d.value)}`}
            />
            <span className="text-[10px] text-muted">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function LineChart({
  data,
  height = 180,
  format = (v: number) => formatNaira(v),
}: {
  data: Array<{ label: string; value: number }>
  height?: number
  format?: (v: number) => string
}) {
  const max = Math.max(...data.map((d) => d.value), 1)
  const min = Math.min(...data.map((d) => d.value), 0)
  const range = Math.max(max - min, 1)
  const w = 100 / Math.max(data.length - 1, 1)
  const points = data.map((d, i) => `${i * w},${100 - ((d.value - min) / range) * 90 - 5}`).join(' ')
  return (
    <div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label="Trend chart">
        <polyline points={`0,100 ${points} 100,100`} fill="var(--color-accent-soft)" stroke="none" />
        <polyline points={points} fill="none" stroke="var(--color-accent)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-2 flex justify-between text-[10px] text-muted">
        {data.map((d) => (
          <span key={d.label}>{d.label}</span>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted">Peak: {format(max)}</p>
    </div>
  )
}

/* ---------- Data table ---------- */

export function DataTable({
  head,
  children,
  minWidth = 640,
}: {
  head: ReactNode[]
  children: ReactNode
  minWidth?: number
}) {
  return (
    <div className="overflow-x-auto rounded-card-lg border border-line bg-paper">
      <table className="w-full text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-line bg-canvas text-left text-xs font-semibold tracking-wide text-muted uppercase">
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  )
}

export const tdCls = 'px-4 py-3.5 align-middle'

/* ---------- Async data states — every admin page shares these ---------- */

export function AdminLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-card-lg border border-line bg-paper p-8 text-sm text-muted">
      <span className="size-4 animate-spin rounded-full border-2 border-line border-t-accent" />
      {label}…
    </div>
  )
}

export function AdminError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-card-lg border border-danger/30 bg-danger-soft p-8 text-center">
      <p className="text-sm font-medium text-danger">{message}</p>
      <p className="mt-1 text-xs text-muted">
        Check your staff permissions and connection, then retry.
      </p>
      {onRetry && (
        <button type="button" className="btn btn-outline btn-sm mt-4" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}

export function AdminEmpty({
  title,
  message,
  action,
}: {
  title: string
  message?: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-card-lg border border-dashed border-line bg-paper p-10 text-center">
      <p className="font-medium">{title}</p>
      {message && <p className="mt-1 text-sm text-muted">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
