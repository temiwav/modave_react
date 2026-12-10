import { orderByNumber, ordersByCustomer } from '@/data/orders'
import { appStore, STORAGE_KEYS } from '@/lib/storage'
import { isSupabaseConfigured, withFallback } from '@/lib/supabase'
import { supabaseOrderService } from '@/services/supabase/orders.service'
import type { Address, CartLine, Order } from '@/types'

/**
 * Order service boundary. placeOrder → the create-order Edge Function
 * (transactional, server-side re-pricing); trackOrder → the public
 * track-order Edge Function (safe projection); listUserOrders → an
 * RLS-scoped `orders` query. Mock localStorage orders remain the fallback
 * when Supabase is unconfigured or the functions aren't deployed yet.
 */
export interface PlaceOrderInput {
  userId: string
  lines: CartLine[]
  customer: { name: string; email: string; phone: string }
  paymentMethod: string
  deliveryMethod: 'standard' | 'express' | 'pickup'
  deliveryEstimate?: string
  shippingAddress?: Address
  couponCode?: string
  notes?: string
  /** Stable per-attempt key — duplicate submissions return the same order. */
  idempotencyKey?: string
  totals: { subtotal: number; discount: number; deliveryFee: number; tax: number; total: number }
}

export interface PlaceOrderResult {
  ok: boolean
  order?: Order
  reason?: string
}

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms))

function generateOrderNumber(now = new Date()): string {
  const date = now.toISOString().slice(2, 10).replace(/-/g, '')
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let random = ''
  const bytes = new Uint8Array(5)
  crypto.getRandomValues(bytes)
  for (const b of bytes) random += alphabet[b % alphabet.length]
  return `MDV-${date}-${random}`
}

function localOrders(): Order[] {
  return appStore.get<Order[]>(STORAGE_KEYS.recentOrders, [])
}

function saveLocalOrder(order: Order) {
  appStore.set(STORAGE_KEYS.recentOrders, [order, ...localOrders()].slice(0, 20))
}

export interface OrderService {
  placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult>
  trackOrder(orderNumber: string, email?: string): Promise<Order | undefined>
  getByNumber(orderNumber: string): Promise<Order | undefined>
  listUserOrders(userId: string): Promise<Order[]>
}

const mockOrderService: OrderService = {
  /** Mock: builds a pending order, no payment, no stock change. */
  async placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
    await delay()
    if (!input.lines.length) return { ok: false, reason: 'Your cart is empty.' }
    const now = new Date().toISOString()
    const orderNumber = generateOrderNumber()
    const isCod = input.paymentMethod === 'cash-on-delivery'
    const order: Order = {
      id: orderNumber,
      orderNumber,
      userId: input.userId,
      customer: input.customer,
      items: input.lines.map((line) => ({
        productId: line.product.id,
        name: line.product.name,
        image: line.product.thumbnail ?? line.product.images[0],
        variation: [line.color, line.size].filter(Boolean).join(' / ') || undefined,
        unitPrice: line.product.price,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
      })),
      subtotal: input.totals.subtotal,
      discount: input.totals.discount,
      deliveryFee: input.totals.deliveryFee,
      tax: input.totals.tax,
      total: input.totals.total,
      paymentMethod: input.paymentMethod,
      paymentStatus: isCod ? 'part-paid' : 'pending',
      orderStatus: 'pending',
      deliveryMethod: input.deliveryMethod,
      deliveryEstimate: input.deliveryEstimate,
      shippingAddress: input.shippingAddress,
      couponCode: input.couponCode,
      notes: input.notes,
      timeline: [
        { event: 'order_created', label: 'Order created', description: 'Your order was placed successfully.', at: now },
        { event: 'payment_pending', label: 'Payment pending', description: 'Waiting for payment confirmation.', at: now },
      ],
      createdAt: now,
      updatedAt: now,
    }
    saveLocalOrder(order)
    return { ok: true, order }
  },

  /** Public tracking — searches mock + locally placed orders by order number. */
  async trackOrder(orderNumber: string, _email?: string): Promise<Order | undefined> {
    await delay()
    return (
      localOrders().find((o) => o.orderNumber.toLowerCase() === orderNumber.toLowerCase()) ??
      orderByNumber(orderNumber)
    )
  },

  async getByNumber(orderNumber: string): Promise<Order | undefined> {
    return this.trackOrder(orderNumber)
  },

  async listUserOrders(userId: string): Promise<Order[]> {
    await delay()
    const local = localOrders().filter((o) => o.userId === userId)
    return [...local, ...ordersByCustomer(userId)].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    )
  },
}

export const orderService: OrderService = {
  /**
   * Strict when Supabase is configured — a failed create-order must surface
   * as an error, never become a phantom localStorage order that the
   * confirmation page would render as a success. Mock orders exist only in
   * unconfigured (demo) mode.
   */
  placeOrder: async (input) => {
    if (!isSupabaseConfigured()) return mockOrderService.placeOrder(input)
    try {
      return await supabaseOrderService.placeOrder(input)
    } catch (error) {
      console.warn('[supabase] create-order failed:', error)
      // FunctionsHttpError carries the raw Response — surface the Edge
      // Function's own reason (e.g. validation, rate limit) when present.
      const ctx = (error as { context?: Response })?.context
      const reason = ctx
        ? await ctx.json().then((d) => (typeof d?.reason === 'string' ? d.reason : undefined)).catch(() => undefined)
        : undefined
      return { ok: false, reason: reason ?? 'We could not reach the checkout service — please try again.' }
    }
  },
  trackOrder: (orderNumber, email) =>
    withFallback(() => supabaseOrderService.trackOrder(orderNumber, email), () => mockOrderService.trackOrder(orderNumber, email)),
  getByNumber: (orderNumber) =>
    withFallback(() => supabaseOrderService.getByNumber(orderNumber), () => mockOrderService.getByNumber(orderNumber)),
  listUserOrders: (userId) =>
    withFallback(() => supabaseOrderService.listUserOrders(userId), () => mockOrderService.listUserOrders(userId)),
}
