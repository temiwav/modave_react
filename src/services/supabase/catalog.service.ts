import { supabase } from '@/lib/supabase'
import type { Brand, Category, Product } from '@/types'
import { toBrand, toCategory, toProduct } from './mappers'
import type { BrandRow, CategoryRow, ProductRow } from './rows'

const PRODUCT_SELECT =
  '*, categories!products_category_id_fkey(slug), brands!products_brand_id_fkey(slug,name), product_images(url,sort_order,is_primary)'

/** Live catalogue implementation — same surface as the mock service. */
export const supabaseCatalogService = {
  async list(): Promise<Product[]> {
    const { data, error } = await supabase()
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('active', true)
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data as ProductRow[]).map(toProduct)
  },

  async getById(id: string): Promise<Product | undefined> {
    const { data, error } = await supabase()
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('id', id)
      .maybeSingle()
    if (error) throw error
    return data ? toProduct(data as ProductRow) : undefined
  },

  async getBySlug(slug: string): Promise<Product | undefined> {
    const { data, error } = await supabase()
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('slug', slug)
      .eq('active', true)
      .maybeSingle()
    if (error) throw error
    return data ? toProduct(data as ProductRow) : undefined
  },

  async getByIds(ids: string[]): Promise<Product[]> {
    if (!ids.length) return []
    const { data, error } = await supabase()
      .from('products')
      .select(PRODUCT_SELECT)
      .in('id', ids)
    if (error) throw error
    return (data as ProductRow[]).map(toProduct)
  },

  async listByCategory(categoryId: string): Promise<Product[]> {
    const { data, error } = await supabase()
      .from('products')
      .select(`${PRODUCT_SELECT}, categories!products_category_id_fkey!inner(slug)`)
      .eq('categories.slug', categoryId)
      .eq('active', true)
    if (error) throw error
    return (data as ProductRow[]).map(toProduct)
  },

  async listRelated(product: Product, limit = 4): Promise<Product[]> {
    const { data, error } = await supabase()
      .from('products')
      .select(`${PRODUCT_SELECT}, categories!products_category_id_fkey!inner(slug)`)
      .eq('categories.slug', product.categoryId)
      .eq('active', true)
      .neq('id', product.id)
      .limit(limit)
    if (error) throw error
    return (data as ProductRow[]).map(toProduct)
  },

  async listCategories(): Promise<Category[]> {
    const { data, error } = await supabase()
      .from('categories')
      .select('*')
      .eq('active', true)
      .order('sort_order')
    if (error) throw error
    return (data as CategoryRow[]).map(toCategory)
  },

  async listBrands(): Promise<Brand[]> {
    const { data, error } = await supabase()
      .from('brands')
      .select('*')
      .eq('active', true)
      .order('name')
    if (error) throw error
    return (data as BrandRow[]).map(toBrand)
  },
}
