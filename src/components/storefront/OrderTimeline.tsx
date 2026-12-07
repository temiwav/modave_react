import { Check } from 'lucide-react'
import { formatDateTime, cx } from '@/lib/format'
import type { OrderTimelineEntry } from '@/types'

/** Vertical order timeline — mirrors the original tracking timeline UI. */
export function OrderTimeline({ timeline }: { timeline: OrderTimelineEntry[] }) {
  return (
    <ol className="relative flex flex-col gap-0" aria-label="Order timeline">
      {timeline.map((entry, i) => {
        const last = i === timeline.length - 1
        return (
          <li key={`${entry.event}-${i}`} className="relative flex gap-4 pb-6 last:pb-0">
            {!last && <span className="absolute top-6 left-[9px] h-full w-px bg-line" aria-hidden />}
            <span className={cx('relative z-10 mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full', last ? 'bg-accent text-white' : 'bg-ink text-white')}>
              <Check className="size-3" />
            </span>
            <div className="min-w-0 pb-1">
              <p className="text-sm font-semibold text-ink">{entry.label}</p>
              <p className="text-xs text-muted">{formatDateTime(entry.at)}</p>
              {entry.description && <p className="mt-1 text-sm text-muted">{entry.description}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
