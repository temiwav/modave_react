import type { Category } from '@/types'

/** Storefront categories — power-station catalogue. */
export const categories: Category[] = [
  {
    id: 'power-stations',
    name: 'Power Stations',
    slug: 'power-stations',
    description: 'Portable power stations and solar generators for home, office and travel.',
    image: '/images/products/hithium-heroee-light-1-portable-power-station.jpeg',
    featured: true,
    active: true,
  },
  {
    id: 'solar-charging',
    name: 'Solar & Charging',
    slug: 'solar-charging',
    description: 'Solar panels and charging gear for off-grid and backup power.',
    image: '/images/products/ratel-base-external-solar-panel.jpeg',
    featured: true,
    active: true,
  },
  {
    id: 'accessories',
    name: 'Accessories',
    slug: 'accessories',
    description: 'Inverter sockets, LED lighting and accessories for your power setup.',
    image: '/images/products/ratel-power-inverter-socket-rpi-500.jpeg',
    featured: true,
    active: true,
  },
  {
    id: 'uncategorized',
    name: 'Uncategorized',
    slug: 'uncategorized',
    description: 'Everything else.',
    featured: false,
    active: true,
  },
]

export const categoryById = (id: string) => categories.find((c) => c.id === id)
export const categoryBySlug = (slug: string) => categories.find((c) => c.slug === slug)
