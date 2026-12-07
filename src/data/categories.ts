import type { Category } from '@/types'

/** Storefront categories — mirror the PHP shop-right-sidebar-* pages. */
export const categories: Category[] = [
  {
    id: 'women',
    name: 'Women',
    slug: 'women',
    description: 'Dresses, tops, sets and everyday staples for her.',
    image: '/images/categories/new-in.jpg',
    featured: true,
    active: true,
  },
  {
    id: 'men',
    name: 'Men',
    slug: 'men',
    description: 'Shirts, tees, trousers and essentials for him.',
    image: '/images/categories/men.jpg',
    featured: true,
    active: true,
  },
  {
    id: 'clothing',
    name: 'Clothing',
    slug: 'clothing',
    description: 'Activewear, loungewear and wardrobe basics.',
    image: '/images/categories/clothing.jpg',
    featured: true,
    active: true,
  },
  {
    id: 'bags',
    name: 'Bags',
    slug: 'bags',
    description: 'Handbags, totes, crossbody and occasion pieces.',
    image: '/images/categories/bags.jpg',
    featured: true,
    active: true,
  },
  {
    id: 'shoes',
    name: 'Shoes',
    slug: 'shoes',
    description: 'Sneakers, heels, sandals and everyday footwear.',
    image: '/images/collections/cls-circle4.jpg',
    featured: true,
    active: true,
  },
  {
    id: 'bookings',
    name: 'Bookings',
    slug: 'bookings',
    description: 'Limited drops and pre-order pieces available to reserve.',
    image: '/images/categories/bookings.jpg',
    featured: false,
    active: true,
  },
  {
    id: 'uncategorized',
    name: 'Uncategorized',
    slug: 'uncategorized',
    description: 'Everything else — mixed finds and one-offs.',
    image: '/images/collections/cls-circle6.jpg',
    featured: false,
    active: true,
  },
]

export const categoryById = (id: string) => categories.find((c) => c.id === id)
export const categoryBySlug = (slug: string) => categories.find((c) => c.slug === slug)
