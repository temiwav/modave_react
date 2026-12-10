import { coupons } from '@/data/admin'
import { brands } from '@/data/brands'
import { categories } from '@/data/categories'
import { blogPosts, faqGroups } from '@/data/content'
import {
  productById,
  productBySlug,
  products,
  productsByCategory,
  relatedProducts,
} from '@/data/products'
import { isSupabaseConfigured } from '@/lib/supabase'
import { supabaseCatalogService } from '@/services/supabase/catalog.service'
import type { BlogPost, Brand, Category, Coupon, FaqItem, Product } from '@/types'

/**
 * Catalog service boundary — backed by Supabase PostgreSQL when configured.
 * The bundled mock catalogue is used only in demo mode (no Supabase env);
 * a configured deployment never silently falls back to mock data.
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
  getCouponByCode(code: string): Promise<Coupon | undefined>
  listBlogPosts(limit?: number): Promise<BlogPost[]>
  listFaqs(): Promise<FaqItem[]>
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
  async getCouponByCode(code) {
    await delay()
    return coupons.find((c) => c.code.toLowerCase() === code.trim().toLowerCase())
  },
  async listBlogPosts(limit = 20) {
    await delay()
    return blogPosts.slice(0, limit)
  },
  async listFaqs() {
    await delay()
    return faqGroups.flatMap((g) => g.items.map((item) => ({ ...item, group: g.group })))
  },
}

function pick<Args extends unknown[], R>(
  remote: (...args: Args) => Promise<R>,
  mock: (...args: Args) => Promise<R>,
): (...args: Args) => Promise<R> {
  return (...args) => (isSupabaseConfigured() ? remote(...args) : mock(...args))
}

export const catalogService: CatalogService = {
  list: pick(supabaseCatalogService.list, mockCatalogService.list),
  getById: pick(supabaseCatalogService.getById, mockCatalogService.getById),
  getBySlug: pick(supabaseCatalogService.getBySlug, mockCatalogService.getBySlug),
  getByIds: pick(supabaseCatalogService.getByIds, mockCatalogService.getByIds),
  listByCategory: pick(supabaseCatalogService.listByCategory, mockCatalogService.listByCategory),
  listRelated: pick(supabaseCatalogService.listRelated, mockCatalogService.listRelated),
  listCategories: pick(supabaseCatalogService.listCategories, mockCatalogService.listCategories),
  listBrands: pick(supabaseCatalogService.listBrands, mockCatalogService.listBrands),
  getCouponByCode: pick(supabaseCatalogService.getCouponByCode, mockCatalogService.getCouponByCode),
  listBlogPosts: pick(supabaseCatalogService.listBlogPosts, mockCatalogService.listBlogPosts),
  listFaqs: pick(supabaseCatalogService.listFaqs, mockCatalogService.listFaqs),
}
