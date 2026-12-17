import type { DeliveryMethodId, PaymentMethodId } from '@/types'

export interface PaymentMethod {
  id: PaymentMethodId
  label: string
  description: string
}

/** Checkout payment methods — ALATPay is the primary online provider, Bachs the backup. */
export const paymentMethods: PaymentMethod[] = [
  {
    id: 'alatpay',
    label: 'Pay online — ALATPay',
    description: 'Card, bank transfer or USSD — secure checkout via ALATPay. Recommended.',
  },
  {
    id: 'bachs',
    label: 'Pay online — Bachs',
    description: 'Alternative secure checkout — card or transfer via Bachs.',
  },
  {
    id: 'cash-on-delivery',
    label: 'Pay on delivery',
    description:
      'Pay a small commitment fee online and the balance when your order arrives.',
  },
]

export const paymentMethodLabel = (id: string) =>
  paymentMethods.find((m) => m.id === id)?.label ?? id

export interface DeliveryMethod {
  id: DeliveryMethodId
  label: string
  estimate: string
  note?: string
}

export const deliveryMethods: DeliveryMethod[] = [
  { id: 'standard', label: 'Standard Delivery', estimate: '3–7 days' },
  {
    id: 'express',
    label: 'Express Delivery',
    estimate: '1–3 days',
    note: 'Priority dispatch — twice the standard delivery fee.',
  },
  {
    id: 'pickup',
    label: 'Store Pickup',
    estimate: 'Ready ~6 hours after ordering, same day',
    note: 'Collect your order in store.',
  },
]

export const deliveryMethodInfo = (id: string) =>
  deliveryMethods.find((m) => m.id === id) ?? deliveryMethods[0]!

/** Free standard delivery above this subtotal (₦) — advertised store policy. */
export const FREE_DELIVERY_THRESHOLD = 50_000

export interface DeliveryFeeConfig {
  defaultFee: number
  byState: Record<string, number>
  otherStatesFee: number
}

/** Per-state standard delivery fees (₦) — fallback for cart estimates. */
export const deliveryRates: DeliveryFeeConfig = {
  defaultFee: 3500,
  byState: {
    Lagos: 2500,
    Ogun: 3500,
    Oyo: 3500,
    Osun: 3500,
    Ondo: 3500,
    Ekiti: 3500,
    'FCT (Abuja)': 4000,
  },
  otherStatesFee: 5000,
}

/**
 * Express is 2× standard, pickup is free, standard is free over the
 * free-delivery threshold — mirrors the original store's shipping policy.
 */
export function estimateDeliveryFee(
  subtotal: number,
  state?: string,
  method: DeliveryMethodId = 'standard',
  rates: DeliveryFeeConfig = deliveryRates,
  freeDeliveryThreshold = FREE_DELIVERY_THRESHOLD,
): number {
  if (subtotal <= 0 || method === 'pickup') return 0
  const standard = state
    ? (rates.byState[state] ?? rates.otherStatesFee)
    : rates.defaultFee
  if (method === 'standard' && subtotal >= freeDeliveryThreshold) return 0
  return method === 'express' ? standard * 2 : standard
}

export const nigerianStates = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu',
  'FCT (Abuja)', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina',
  'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo',
  'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
] as const

export const LOW_STOCK_THRESHOLD = 5
