const nairaFormatter = new Intl.NumberFormat('en-NG', {
  maximumFractionDigits: 0,
})

/** Whole-Naira display, e.g. ₦12,500 — matches MDV.money() in the original. */
export const formatNaira = (amount: number) =>
  `₦${nairaFormatter.format(Math.round(amount))}`

export const discountPercent = (price: number, originalPrice?: number) =>
  originalPrice && originalPrice > price
    ? Math.round(((originalPrice - price) / originalPrice) * 100)
    : 0

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

export const cx = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ')

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
