/**
 * Site identity and contact configuration for Modave.
 * Contact details are placeholders pending real business details — the
 * original PHP project used `hello@modave.example` placeholders too.
 */
export const site = {
  name: 'Modave',
  tagline: 'Fashion & lifestyle store',
  description:
    'Modave is a Nigerian fashion and lifestyle store — new arrivals, best sellers and curated collections delivered nationwide.',
  url: 'https://modave.example',
  email: 'hello@modave.example', // placeholder — pending real address
  phone: '+234 (0) 000 000 0000', // placeholder — pending real number
  address: 'Lagos, Nigeria', // placeholder — pending real address
  currency: 'NGN',
  freeDeliveryThreshold: 50_000,
  announcement: 'Free delivery on orders over ₦50,000',
  social: {
    instagram: '#',
    facebook: '#',
    x: '#',
    tiktok: '#',
  },
} as const

export const absoluteUrl = (path: string) =>
  `${site.url}${path === '/' ? '/' : path}`
