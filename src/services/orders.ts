import { orderByNumber, ordersByCustomer } from '@/data/orders'
import { appStore, STORAGE_KEYS } from '@/lib/storage'
import type { Address, CartLine, Order } from '@/types'

/**
 * Order service boundary. Phase 1 stores locally-generated orders in
 * localStorage alongside the bundled mock orders.
 * Phase 2: placeOrder → a server-side order-creation Edge Function (server
 * re-pricing, transactional insert); trackOrder → a public Edge Function
 * (RLS-scoped, no cross-customer leakage); listUserOrders → a Supabase
 * `orders` query scoped to the authenticated user.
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

export const orderService = {
  /** Phase-1 mock: builds a pending order, no payment, no stock change. */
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
  async trackOrder(orderNumber: string): Promise<Order | undefined> {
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
