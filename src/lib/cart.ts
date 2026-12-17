import { estimateDeliveryFee, LOW_STOCK_THRESHOLD, type DeliveryFeeConfig } from '@/config/commerce'
import { isSupabaseConfigured } from '@/lib/supabase'
import type { CartItem, CartLine, DeliveryMethodId, Product } from '@/types'

/** In live mode only real catalogue products (UUID ids) may enter the cart. */
export const isPurchasableProductId = (id: string) =>
  !isSupabaseConfigured() || /^[0-9a-f-]{36}$/i.test(id)

export interface CartChange {
  items: CartItem[]
  added: boolean
}

function sameVariant(a: CartItem, b: { size?: string; color?: string }) {
  return (a.size ?? '') === (b.size ?? '') && (a.color ?? '') === (b.color ?? '')
}

export function addItem(
  items: CartItem[],
  product: Product,
  quantity = 1,
  variant: { size?: string; color?: string } = {},
): CartChange {
  const existing = items.find(
    (item) => item.productId === product.id && sameVariant(item, variant),
  )
  if (existing) {
    return {
      items: items.map((item) =>
        item === existing
          ? { ...item, quantity: Math.min(item.quantity + quantity, product.stock) }
          : item,
      ),
      added: false,
    }
  }
  return {
    items: [...items, { productId: product.id, quantity, ...variant }],
    added: true,
  }
}

export function setItemQuantity(
  items: CartItem[],
  product: Product,
  quantity: number,
  variant: { size?: string; color?: string } = {},
): CartChange {
  if (quantity <= 0) {
    return { items: removeItem(items, product.id, variant).items, added: false }
  }
  return {
    items: items.map((item) =>
      item.productId === product.id && sameVariant(item, variant)
        ? { ...item, quantity: Math.min(quantity, product.stock) }
        : item,
    ),
    added: false,
  }
}

export const removeItem = (
  items: CartItem[],
  productId: string,
  variant: { size?: string; color?: string } = {},
) => ({
  items: items.filter(
    (item) => !(item.productId === productId && sameVariant(item, variant)),
  ),
  added: false,
})

export function toCartLines(
  items: CartItem[],
  catalogue: Record<string, Product>,
): CartLine[] {
  return items.flatMap((item) => {
    const product = catalogue[item.productId]
    if (!product) return []
    const lineTotal = product.price * item.quantity
    return [{ product, quantity: item.quantity, size: item.size, color: item.color, lineTotal }]
  })
}

export const countItems = (items: CartItem[]) =>
  items.reduce((sum, item) => sum + item.quantity, 0)

export interface CartTotals {
  subtotal: number
  discount: number
  deliveryFee: number
  tax: number
  total: number
}

export interface PricingConfig {
  deliveryFees?: DeliveryFeeConfig
  freeDeliveryThreshold?: number
  taxRate?: number
}

export function calculateTotals(
  lines: CartLine[],
  state?: string,
  method?: DeliveryMethodId,
  discount = 0,
  pricing: PricingConfig = {},
): CartTotals {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  const deliveryFee = estimateDeliveryFee(
    subtotal - discount,
    state,
    method,
    pricing.deliveryFees,
    pricing.freeDeliveryThreshold,
  )
  const tax = Math.max(0, Math.round((subtotal - discount) * (pricing.taxRate ?? 0)))
  const total = Math.max(0, subtotal - discount) + deliveryFee + tax
  return { subtotal, discount, deliveryFee, tax, total }
}

export function sanitiseCartItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry) => {
    if (typeof entry !== 'object' || entry == null) return []
    const { productId, quantity, size, color } = entry as Record<string, unknown>
    if (typeof productId !== 'string' || !productId || !isPurchasableProductId(productId)) return []
    const qty = Number(quantity)
    if (!Number.isSafeInteger(qty) || qty <= 0) return []
    return [
      {
        productId,
        quantity: qty,
        ...(typeof size === 'string' && size ? { size } : {}),
        ...(typeof color === 'string' && color ? { color } : {}),
      },
    ]
  })
}

export const stockLabel = (product: Product) =>
  product.stockStatus === 'out_of_stock'
    ? 'Out of stock'
    : product.stock <= LOW_STOCK_THRESHOLD
      ? `Only ${product.stock} left`
      : 'In stock'
