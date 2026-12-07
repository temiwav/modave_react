import type { Product } from '@/types'

export type SortOption = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'rating'

export const sortOptions: Array<{ value: SortOption; label: string }> = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
]

export interface ProductFilters {
  query: string
  categories: string[]
  brands: string[]
  minPrice?: number
  maxPrice?: number
  sizes: string[]
  colors: string[]
  inStockOnly: boolean
  onSaleOnly: boolean
  sort: SortOption
}

export const defaultFilters: ProductFilters = {
  query: '',
  categories: [],
  brands: [],
  sizes: [],
  colors: [],
  inStockOnly: false,
  onSaleOnly: false,
  sort: 'featured',
}

function matchesQuery(product: Product, query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [product.name, product.brand, product.description]
    .filter(Boolean)
    .some((field) => String(field).toLowerCase().includes(q))
}

export function filterProducts(products: Product[], filters: ProductFilters): Product[] {
  const filtered = products.filter((product) => {
    if (product.active === false) return false
    if (!matchesQuery(product, filters.query)) return false
    if (filters.categories.length && !filters.categories.includes(product.categoryId)) return false
    if (filters.brands.length && !filters.brands.includes(product.brand ?? '')) return false
    if (filters.minPrice != null && product.price < filters.minPrice) return false
    if (filters.maxPrice != null && product.price > filters.maxPrice) return false
    if (filters.sizes.length && !(product.sizes ?? []).some((s) => filters.sizes.includes(s))) return false
    if (filters.colors.length && !(product.colors ?? []).some((c) => filters.colors.includes(c))) return false
    if (filters.inStockOnly && product.stockStatus === 'out_of_stock') return false
    if (filters.onSaleOnly && !(product.originalPrice && product.originalPrice > product.price)) return false
    return true
  })

  switch (filters.sort) {
    case 'price-asc':
      return [...filtered].sort((a, b) => a.price - b.price)
    case 'price-desc':
      return [...filtered].sort((a, b) => b.price - a.price)
    case 'rating':
      return [...filtered].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    case 'newest':
      return [...filtered].sort(
        (a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
      )
    default:
      return filtered
  }
}

export function countActiveFilters(filters: ProductFilters) {
  return (
    filters.categories.length +
    filters.brands.length +
    filters.sizes.length +
    filters.colors.length +
    (filters.minPrice != null || filters.maxPrice != null ? 1 : 0) +
    (filters.inStockOnly ? 1 : 0) +
    (filters.onSaleOnly ? 1 : 0)
  )
}

export function paginate<T>(items: T[], page: number, perPage: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / perPage))
  const current = Math.min(Math.max(1, page), pageCount)
  return {
    pageCount,
    page: current,
    items: items.slice((current - 1) * perPage, current * perPage),
  }
}
