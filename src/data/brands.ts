import type { Brand } from '@/types'

/** Brands carried by the power-station catalogue (wordmarks only — no logo assets). */
export const brands: Brand[] = [
  { id: 'yoobao', name: 'Yoobao', active: true },
  { id: 'sbaoh', name: 'SBAOH', active: true },
  { id: 'itel', name: 'itel Energy', active: true },
  { id: 'colasolar', name: 'Colasolar', active: true },
  { id: 'ecoflow', name: 'EcoFlow', active: true },
  { id: 'hithium', name: 'HiTHIUM', active: true },
  { id: 'oraimo', name: 'oraimo', active: true },
  { id: 'vanpa', name: 'VANPA', active: true },
  { id: 'duravolt', name: 'Duravolt', active: true },
  { id: 'ratel', name: 'Ratel', active: true },
]

export const brandById = (id: string) => brands.find((b) => b.id === id)
