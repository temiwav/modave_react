import type { Brand } from '@/types'

/** Brand partners — logo assets reused from the original project. */
export const brands: Brand[] = [
  { id: 'anvouge', name: 'Anvouge', logo: '/images/brand/anvouge.png', active: true },
  { id: 'carolin', name: 'Carolin', logo: '/images/brand/carolin.png', active: true },
  { id: 'cheryl', name: 'Cheryl', logo: '/images/brand/cheryl.png', active: true },
  { id: 'ecomife', name: 'Ecomife', logo: '/images/brand/ecomife.png', active: true },
  { id: 'panadoxn', name: 'Panadoxn', logo: '/images/brand/panadoxn.png', active: true },
  { id: 'pennyw', name: 'Pennyw', logo: '/images/brand/pennyw.png', active: true },
  { id: 'shangxi', name: 'Shangxi', logo: '/images/brand/shangxi.png', active: true },
  { id: 'sopify', name: 'Sopify', logo: '/images/brand/sopify.png', active: true },
  { id: 'vanfaba', name: 'Vanfaba', logo: '/images/brand/vanfaba.png', active: true },
]

export const brandById = (id: string) => brands.find((b) => b.id === id)
