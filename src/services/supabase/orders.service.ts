import { appStore, STORAGE_KEYS } from '@/lib/storage'
import { supabase } from '@/lib/supabase'
import type { Order } from '@/types'
import { toOrder } from './mappers'
import type { OrderRow } from './rows'
import type { PlaceOrderInput, PlaceOrderResult } from '@/services/orders'

const ORDER_SELECT = `
  *, order_items ( product_id, name, image_url, variation, unit_price, quantity, line_total ),
     order_events ( event, label, description, created_at )
`

function localOrders(): Order[] {
  return appStore.get<Order[]>(STORAGE_KEYS.recentOrders, [])
}

/** Keep a local copy of placed orders — powers the confirmation page instantly
 * and preserves the record if the backend is unreachable later. */
export function saveLocalOrder(order: Order) {
  appStore.set(STORAGE_KEYS.recentOrders, [order, ...localOrders()].slice(0, 20))
}

/** Public tracking response → partial Order mapped onto domain shape. */
interface TrackResponse {
  ok: boolean
  reason?: string
  order?: {
    orderNumber: string
    placedAt: string
    orderStatus: string
    paymentStatus: string
    paymentMethod: string
    itemCount: number
    timeline: Order['timeline']
    delivery: {
      method: string
      estimate: string | null
      city: string | null
      state: string | null
      trackingNumber: string | null
      carrierName: string | null
      trackingUrl: string | null
      shippedAt: string | null
      deliveredAt: string | null
    }
  }
  details?: Record<string, unknown>
}

function trackResponseToOrder(res: TrackResponse): Order | undefined {
  if (!res.order) return undefined
  const d = res.details as OrderRow | undefined
  if (d?.order_items) {
    return toOrder({
      ...d,
      id: d.order_number ?? '',
      user_id: null,
      order_events: d.order_events ?? [],
      order_items: d.order_items ?? [],
    } as OrderRow)
  }
  const o = res.order
  return {
    id: o.orderNumber,
    orderNumber: o.orderNumber,
    customer: { name: '', email: '' },
    items: [],
    subtotal: 0,
    discount: 0,
    deliveryFee: 0,
    tax: 0,
    total: 0,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus as Order['paymentStatus'],
    orderStatus: o.orderStatus as Order['orderStatus'],
    deliveryMethod: o.delivery.method,
    deliveryEstimate: o.delivery.estimate ?? undefined,
    shippingAddress:
      o.delivery.city || o.delivery.state
        ? ({ city: o.delivery.city ?? '', state: o.delivery.state ?? '', fullName: '', phone: '', line1: '', country: 'Nigeria' } as Order['shippingAddress'])
        : undefined,
    timeline: o.timeline,
    createdAt: o.placedAt,
  }
}

/** Live order operations — server-side creation/tracking via Edge Functions. */
export const supabaseOrderService = {
  async placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
    const { data, error } = await supabase().functions.invoke('create-order', {
      body: {
        lines: input.lines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          variation: [l.color, l.size].filter(Boolean).join(' / ') || undefined,
          name: l.product.name,
        })),
        customer: input.customer,
        paymentMethod: input.paymentMethod,
        deliveryMethod: input.deliveryMethod,
        shippingAddress: input.shippingAddress,
        couponCode: input.couponCode,
        notes: input.notes,
        idempotencyKey: input.idempotencyKey,
        clientTotal: input.totals.total,
      },
    })
    if (error) {
      const response = (error as { context?: Response }).context
      const payload = (await response?.json().catch(() => undefined)) as { reason?: string } | undefined
      return { ok: false, reason: payload?.reason ?? error.message }
    }
    if (!data?.ok) return { ok: false, reason: data?.reason ?? 'Could not place your order.' }

    const row = data.order as OrderRow
    const order: Order = toOrder({ ...row, order_items: data.items ?? [], order_events: data.events ?? [] })
    saveLocalOrder(order)
    return { ok: true, order }
  },

  async trackOrder(orderNumber: string, email?: string): Promise<Order | undefined> {
    const { data, error } = await supabase().functions.invoke('track-order', {
      body: { orderNumber, email },
    })
    if (error) throw error
    if (!data?.ok) return undefined
    return trackResponseToOrder(data as TrackResponse)
  },

  async getByNumber(orderNumber: string): Promise<Order | undefined> {
    const local = localOrders().find(
      (o) => o.orderNumber.toLowerCase() === orderNumber.toLowerCase(),
    )
    return local ?? this.trackOrder(orderNumber)
  },

  async listUserOrders(userId: string): Promise<Order[]> {
    const { data, error } = await supabase()
      .from('orders')
      .select(ORDER_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data as OrderRow[]).map(toOrder)
  },
}
