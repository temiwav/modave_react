/**
 * Site identity and contact configuration for Modave.
 * Contact details are placeholders pending real business details.
 */
export const site = {
  name: 'Modave',
  tagline: 'Portable power stations',
  description:
    'Modave is Nigeria’s power station store — portable power stations, solar generators and backup power accessories delivered nationwide.',
  url: 'https://modave.shop',
  email: 'hello@modave.shop', // placeholder — pending real address
  phone: '+234 (0) 000 000 0000', // placeholder — pending real number
  address: 'Lagos, Nigeria', // placeholder — pending real address
  currency: 'NGN',
  freeDeliveryThreshold: 50_000,
  announcement: 'Free delivery on orders over ₦50,000 · Secure checkout with ALATPay',
  social: {
    instagram: '#',
    facebook: '#',
    x: '#',
    tiktok: '#',
  },
} as const

export const absoluteUrl = (path: string) =>
  `${site.url}${path === '/' ? '/' : path}`
