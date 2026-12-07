import type { Order, OrderTimelineEntry } from '@/types'

const t = (event: string, label: string, at: string, description?: string): OrderTimelineEntry => ({
  event, label, at, description: description ?? null,
})

const addr = (name: string, phone: string, line1: string, city: string, state: string) => ({
  fullName: name, phone, line1, city, state, country: 'Nigeria', isDefault: true,
})

/** Mock orders — shapes mirror the future `orders` collection. */
export const orders: Order[] = [
  {
    id: 'o-1042', orderNumber: 'MDV-261205-K7QX9', userId: 'cu-003',
    customer: { name: 'Chiamaka Eze', email: 'chiamaka.eze@example.com', phone: '+234 803 456 7890' },
    items: [
      { productId: 'p-b01', name: 'Structured top-handle bag', image: '/images/products/bags/bag-10.png', unitPrice: 95000, quantity: 1, lineTotal: 95000 },
      { productId: 'p-w06', name: 'Oversized graphic tee', image: '/images/products/womens/women-14.jpg', unitPrice: 15500, quantity: 2, lineTotal: 31000 },
    ],
    subtotal: 126000, discount: 0, deliveryFee: 2500, tax: 0, total: 128500,
    paymentMethod: 'paystack', paymentStatus: 'paid', paymentReference: 'MDV_261205K7QX9_1733401200',
    orderStatus: 'delivered', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Chiamaka Eze', '+234 803 456 7890', '12 Admiralty Way, Lekki Phase 1', 'Lekki', 'Lagos'),
    timeline: [
      t('order_created', 'Order created', '2026-12-05T09:12:00Z', 'Your order was placed successfully.'),
      t('payment_successful', 'Payment successful', '2026-12-05T09:13:00Z', 'Payment has been confirmed.'),
      t('order_confirmed', 'Order confirmed', '2026-12-05T11:00:00Z', 'We are preparing your order.'),
      t('shipped', 'Shipped', '2026-12-06T15:30:00Z', 'Your order is on the way.'),
      t('delivered', 'Delivered', '2026-12-07T10:20:00Z', 'Order delivered successfully.'),
    ],
    createdAt: '2026-12-05T09:12:00Z', updatedAt: '2026-12-07T10:20:00Z',
  },
  {
    id: 'o-1041', orderNumber: 'MDV-261204-M3NR2', userId: 'cu-001',
    customer: { name: 'Adaeze Okafor', email: 'adaeze.okafor@example.com', phone: '+234 801 234 5678' },
    items: [
      { productId: 'p-w02', name: 'Ribbed midi dress', image: '/images/products/womens/women-176.jpg', variation: 'Taupe / M', unitPrice: 42000, quantity: 1, lineTotal: 42000 },
      { productId: 'p-w05', name: 'Satin slip skirt', image: '/images/products/womens/women-12.jpg', variation: 'Champagne / S', unitPrice: 31000, quantity: 1, lineTotal: 31000 },
    ],
    subtotal: 73000, discount: 7300, deliveryFee: 2500, tax: 0, total: 68200,
    paymentMethod: 'paystack', paymentStatus: 'paid', paymentReference: 'MDV_261204M3NR2_1733314800',
    orderStatus: 'shipped', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Adaeze Okafor', '+234 801 234 5678', '8 Bishop Aboyade Cole St', 'Victoria Island', 'Lagos'),
    couponCode: 'WELCOME10',
    timeline: [
      t('order_created', 'Order created', '2026-12-04T14:33:00Z'),
      t('payment_successful', 'Payment successful', '2026-12-04T14:34:00Z'),
      t('order_confirmed', 'Order confirmed', '2026-12-04T16:00:00Z'),
      t('shipped', 'Shipped', '2026-12-06T09:10:00Z', 'Your order is on the way.'),
    ],
    createdAt: '2026-12-04T14:33:00Z', updatedAt: '2026-12-06T09:10:00Z',
  },
  {
    id: 'o-1040', orderNumber: 'MDV-261203-T8VW4', userId: 'cu-004',
    customer: { name: 'Ibrahim Musa', email: 'ibrahim.musa@example.com', phone: '+234 804 567 8901' },
    items: [
      { productId: 'p-m06', name: 'Tailored two-piece suit', image: '/images/products/mens/men-14.jpg', variation: 'Charcoal / 50', unitPrice: 145000, quantity: 1, lineTotal: 145000 },
    ],
    subtotal: 145000, discount: 0, deliveryFee: 8000, tax: 0, total: 153000,
    paymentMethod: 'cash-on-delivery', paymentStatus: 'part-paid', paymentReference: 'MDV_261203T8VW4_1733228400',
    orderStatus: 'processing', deliveryMethod: 'express', deliveryEstimate: '1–3 days',
    shippingAddress: addr('Ibrahim Musa', '+234 804 567 8901', '21 Independence Ave', 'Garki', 'FCT (Abuja)'),
    notes: 'COD — 25% commitment fee paid, balance ₦114,750 on delivery.',
    timeline: [
      t('order_created', 'Order created', '2026-12-03T10:05:00Z'),
      t('payment_successful', 'Payment successful', '2026-12-03T10:06:00Z', 'Commitment fee received.'),
      t('order_confirmed', 'Order confirmed', '2026-12-03T12:30:00Z', 'Balance due on delivery.'),
    ],
    createdAt: '2026-12-03T10:05:00Z', updatedAt: '2026-12-03T12:30:00Z',
  },
  {
    id: 'o-1039', orderNumber: 'MDV-261201-P5LC8', userId: 'cu-007',
    customer: { name: 'Blessing Okoro', email: 'blessing.okoro@example.com', phone: '+234 807 890 1234' },
    items: [
      { productId: 'p-c02', name: 'High-rise leggings', image: '/images/products/clothing/activewear-3.jpg', variation: 'Black / M', unitPrice: 21500, quantity: 2, lineTotal: 43000 },
      { productId: 'p-s01', name: 'Ribbed crew socks 3-pack', image: '/images/products/shoes/sock-1.jpg', unitPrice: 8500, quantity: 1, lineTotal: 8500 },
    ],
    subtotal: 51500, discount: 0, deliveryFee: 3500, tax: 0, total: 55000,
    paymentMethod: 'paystack', paymentStatus: 'paid', paymentReference: 'MDV_261201P5LC8_1733055600',
    orderStatus: 'delivered', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Blessing Okoro', '+234 807 890 1234', '5 Awolowo Rd', 'Ikoyi', 'Lagos'),
    createdAt: '2026-12-01T07:40:00Z', updatedAt: '2026-12-04T15:45:00Z',
  },
  {
    id: 'o-1038', orderNumber: 'MDV-261130-Z2YD6', userId: 'cu-002',
    customer: { name: 'Tunde Balogun', email: 'tunde.balogun@example.com', phone: '+234 802 345 6789' },
    items: [
      { productId: 'p-m05', name: 'Quarter-zip knit polo', image: '/images/products/mens/men-12.jpg', variation: 'Navy / XL', unitPrice: 44000, quantity: 1, lineTotal: 44000 },
    ],
    subtotal: 44000, discount: 0, deliveryFee: 3500, tax: 0, total: 47500,
    paymentMethod: 'bank-transfer', paymentStatus: 'pending',
    orderStatus: 'pending', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Tunde Balogun', '+234 802 345 6789', '33 Ring Rd', 'Ibadan', 'Oyo'),
    notes: 'Awaiting bank transfer confirmation.',
    timeline: [
      t('order_created', 'Order created', '2026-11-30T19:22:00Z'),
      t('payment_pending', 'Payment pending', '2026-11-30T19:22:00Z', 'Waiting for payment confirmation.'),
    ],
    createdAt: '2026-11-30T19:22:00Z', updatedAt: '2026-11-30T19:22:00Z',
  },
  {
    id: 'o-1037', orderNumber: 'MDV-261129-Q9FH3', userId: 'cu-005',
    customer: { name: 'Funke Adeleke', email: 'funke.adeleke@example.com', phone: '+234 805 678 9012' },
    items: [
      { productId: 'p-b02', name: 'Bamboo-handle tote', image: '/images/products/bags/bag-15.png', variation: 'Ivory', unitPrice: 88000, quantity: 1, lineTotal: 88000 },
    ],
    subtotal: 88000, discount: 0, deliveryFee: 2500, tax: 0, total: 90500,
    paymentMethod: 'paystack', paymentStatus: 'paid', paymentReference: 'MDV_261129Q9FH3_1732882800',
    orderStatus: 'delivered', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Funke Adeleke', '+234 805 678 9012', '17 Adeola Odeku St', 'Victoria Island', 'Lagos'),
    createdAt: '2026-11-29T13:05:00Z', updatedAt: '2026-12-02T14:30:00Z',
  },
  {
    id: 'o-1036', orderNumber: 'MDV-261128-X4KB7', userId: 'cu-008',
    customer: { name: 'Yusuf Abdullahi', email: 'yusuf.abdullahi@example.com', phone: '+234 808 901 2345' },
    items: [
      { productId: 'p-m02', name: 'Heavyweight crewneck tee', image: '/images/products/mens/men-3.jpg', variation: 'Black / L', unitPrice: 14500, quantity: 3, lineTotal: 43500 },
      { productId: 'p-m08', name: 'Straight-leg denim jeans', image: '/images/products/mens/men-18.jpg', variation: 'Indigo / 34', unitPrice: 39500, quantity: 1, lineTotal: 39500 },
    ],
    subtotal: 83000, discount: 0, deliveryFee: 4000, tax: 0, total: 87000,
    paymentMethod: 'paystack', paymentStatus: 'paid', paymentReference: 'MDV_261128X4KB7_1732796400',
    orderStatus: 'shipped', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Yusuf Abdullahi', '+234 808 901 2345', '9 Ahmadu Bello Way', 'Kaduna', 'Kaduna'),
    createdAt: '2026-11-28T16:48:00Z', updatedAt: '2026-12-01T09:20:00Z',
  },
  {
    id: 'o-1035', orderNumber: 'MDV-261127-J6TM1', userId: 'cu-003',
    customer: { name: 'Chiamaka Eze', email: 'chiamaka.eze@example.com', phone: '+234 803 456 7890' },
    items: [
      { productId: 'p-w09', name: 'Knit co-ord set', image: '/images/products/womens/women-112.jpg', variation: 'Oat / M', unitPrice: 62000, quantity: 1, lineTotal: 62000 },
    ],
    subtotal: 62000, discount: 0, deliveryFee: 2500, tax: 0, total: 64500,
    paymentMethod: 'paystack', paymentStatus: 'paid', paymentReference: 'MDV_261127J6TM1_1732710000',
    orderStatus: 'delivered', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Chiamaka Eze', '+234 803 456 7890', '12 Admiralty Way, Lekki Phase 1', 'Lekki', 'Lagos'),
    createdAt: '2026-11-27T11:30:00Z', updatedAt: '2026-11-30T16:10:00Z',
  },
  {
    id: 'o-1034', orderNumber: 'MDV-261125-D8GW5', userId: 'cu-006',
    customer: { name: 'Emeka Nwosu', email: 'emeka.nwosu@example.com', phone: '+234 806 789 0123' },
    items: [
      { productId: 'p-w11', name: 'Structured blazer', image: '/images/products/womens/women-132.jpg', variation: 'Black / M', unitPrice: 72000, quantity: 1, lineTotal: 72000 },
    ],
    subtotal: 72000, discount: 0, deliveryFee: 3500, tax: 0, total: 75500,
    paymentMethod: 'paystack', paymentStatus: 'refunded', paymentReference: 'MDV_261125D8GW5_1732546800',
    orderStatus: 'refunded', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Emeka Nwosu', '+234 806 789 0123', '44 Okpara Ave', 'Enugu', 'Enugu'),
    notes: 'Refunded — customer returned item (size issue).',
    createdAt: '2026-11-25T09:14:00Z', updatedAt: '2026-11-29T12:00:00Z',
  },
  {
    id: 'o-1033', orderNumber: 'MDV-261124-N3RP9', userId: 'cu-001',
    customer: { name: 'Adaeze Okafor', email: 'adaeze.okafor@example.com', phone: '+234 801 234 5678' },
    items: [
      { productId: 'p-b05', name: 'Quilted chain bag', image: '/images/products/bags/bag-18.webp', variation: 'Black', unitPrice: 76000, quantity: 1, lineTotal: 76000 },
    ],
    subtotal: 76000, discount: 7600, deliveryFee: 2500, tax: 0, total: 70900,
    paymentMethod: 'paystack', paymentStatus: 'paid', paymentReference: 'MDV_261124N3RP9_1732460400',
    orderStatus: 'delivered', deliveryMethod: 'standard', deliveryEstimate: '3–7 days',
    shippingAddress: addr('Adaeze Okafor', '+234 801 234 5678', '8 Bishop Aboyade Cole St', 'Victoria Island', 'Lagos'),
    couponCode: 'WELCOME10',
    createdAt: '2026-11-24T10:02:00Z', updatedAt: '2026-11-28T11:40:00Z',
  },
]

export const orderByNumber = (orderNumber: string) =>
  orders.find((o) => o.orderNumber.toLowerCase() === orderNumber.toLowerCase())
export const ordersByCustomer = (userId: string) =>
  orders.filter((o) => o.userId === userId)
