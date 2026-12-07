import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { cx } from '@/lib/format'

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
}

/* ---------- Modal (mirrors .mdv-modal) ---------- */

export function Modal({
  open,
  onClose,
  children,
  labelledBy,
  wide,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
  labelledBy?: string
  wide?: boolean
}) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 cursor-default bg-ink/50 animate-fade-in"
        onClick={onClose}
      />
      <div
        className={cx(
          'relative max-h-[90vh] w-full overflow-y-auto rounded-card-lg bg-paper shadow-lg animate-slide-up',
          wide ? 'max-w-4xl' : 'max-w-lg',
        )}
      >
        {children}
      </div>
    </div>
  )
}

export function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-paper px-5 py-4">
      <h2 className="text-base font-semibold">{title}</h2>
      <button type="button" aria-label="Close" onClick={onClose} className="text-muted hover:text-ink">
        <X className="size-5" />
      </button>
    </div>
  )
}

/* ---------- Drawer (mirrors .mdv-drawer) ---------- */

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
  side = 'right',
  width = 'max-w-md',
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
  footer?: ReactNode
  side?: 'right' | 'left'
  width?: string
}) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[210]" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 cursor-default bg-ink/50 animate-fade-in"
        onClick={onClose}
      />
      <div
        className={cx(
          'absolute top-0 flex h-full w-full flex-col bg-paper animate-slide-in',
          width,
          side === 'right' ? 'right-0 shadow-drawer' : 'left-0 shadow-lg [animation-name:none] animate-fade-in',
        )}
      >
        {title !== undefined && (
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-base font-semibold">{title}</h2>
            <button type="button" aria-label="Close" onClick={onClose} className="text-muted hover:text-ink">
              <X className="size-5" />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="border-t border-line p-4">{footer}</div>}
      </div>
    </div>
  )
}

/* ---------- Confirm dialog ---------- */

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message?: string
  confirmLabel?: string
  danger?: boolean
}) {
  if (!open) return null
  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-6">
        <h2 className="text-lg font-semibold">{title}</h2>
        {message && <p className="mt-2 text-sm text-muted">{message}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={cx('btn', danger ? 'btn-danger' : 'btn-primary')}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
