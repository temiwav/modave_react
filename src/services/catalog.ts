import { brands } from '@/data/brands'
import { categories } from '@/data/categories'
import {
  productById,
  productBySlug,
  products,
  productsByCategory,
  relatedProducts,
} from '@/data/products'
import { withFallback } from '@/lib/supabase'
import { supabaseCatalogService } from '@/services/supabase/catalog.service'
import type { Brand, Category, Product } from '@/types'

/**
 * Catalog service boundary — backed by Supabase PostgreSQL when configured,
 * with the bundled mock catalogue as fallback. Callers never change.
 */
export interface CatalogService {
  list(): Promise<Product[]>
  getById(id: string): Promise<Product | undefined>
  getBySlug(slug: string): Promise<Product | undefined>
  getByIds(ids: string[]): Promise<Product[]>
  listByCategory(categoryId: string): Promise<Product[]>
  listRelated(product: Product, limit?: number): Promise<Product[]>
  listCategories(): Promise<Category[]>
  listBrands(): Promise<Brand[]>
}

const delay = (ms = 60) => new Promise((r) => setTimeout(r, ms))

const mockCatalogService: CatalogService = {
  async list() {
    await delay()
    return products.filter((p) => p.active !== false)
  },
  async getById(id) {
    await delay()
    return productById(id)
  },
  async getBySlug(slug) {
    await delay()
    return productBySlug(slug)
  },
  async getByIds(ids) {
    await delay()
    const set = new Set(ids)
    return products.filter((p) => set.has(p.id))
  },
  async listByCategory(categoryId) {
    await delay()
    return productsByCategory(categoryId).filter((p) => p.active !== false)
  },
  async listRelated(product, limit = 4) {
    await delay()
    return relatedProducts(product, limit)
  },
  async listCategories() {
    await delay()
    return categories.filter((c) => c.active !== false)
  },
  async listBrands() {
    await delay()
    return brands.filter((b) => b.active !== false)
  },
}

export const catalogService: CatalogService = {
  list: () => withFallback(() => supabaseCatalogService.list(), () => mockCatalogService.list()),
  getById: (id) => withFallback(() => supabaseCatalogService.getById(id), () => mockCatalogService.getById(id)),
  getBySlug: (slug) => withFallback(() => supabaseCatalogService.getBySlug(slug), () => mockCatalogService.getBySlug(slug)),
  getByIds: (ids) => withFallback(() => supabaseCatalogService.getByIds(ids), () => mockCatalogService.getByIds(ids)),
  listByCategory: (categoryId) => withFallback(() => supabaseCatalogService.listByCategory(categoryId), () => mockCatalogService.listByCategory(categoryId)),
  listRelated: (product, limit) => withFallback(() => supabaseCatalogService.listRelated(product, limit), () => mockCatalogService.listRelated(product, limit)),
  listCategories: () => withFallback(() => supabaseCatalogService.listCategories(), () => mockCatalogService.listCategories()),
  listBrands: () => withFallback(() => supabaseCatalogService.listBrands(), () => mockCatalogService.listBrands()),
}
