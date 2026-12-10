import { supabase } from '@/lib/supabase'
import type { BlogPost, Brand, Category, Coupon, FaqItem, Product } from '@/types'
import { toBrand, toCategory, toProduct } from './mappers'
import type { BlogPostRow, BrandRow, CategoryRow, CouponRow, FaqRow, ProductRow } from './rows'

const isUuid = (value: string) => /^[0-9a-f-]{36}$/i.test(value)

const toCoupon = (r: CouponRow): Coupon => ({
  id: r.id,
  code: r.code,
  description: r.description ?? undefined,
  discountType: r.discount_type,
  discountValue: r.discount_value,
  minimumPurchase: r.minimum_purchase ?? undefined,
  maximumDiscount: r.maximum_discount ?? undefined,
  usageLimit: r.usage_limit ?? undefined,
  usedCount: r.used_count,
  startDate: r.start_date ?? undefined,
  endDate: r.end_date ?? undefined,
  active: r.active,
})

const toBlogPost = (r: BlogPostRow): BlogPost => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  excerpt: r.excerpt,
  content: r.content ?? [],
  image: r.image_url ?? '',
  author: r.author,
  category: r.category ?? '',
  date: r.published_at ?? '',
  readMinutes: r.read_minutes ?? undefined,
})

const toFaqItem = (r: FaqRow): FaqItem => ({
  question: r.question,
  answer: r.answer,
  group: r.group_name ?? undefined,
})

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
    const valid = ids.filter(isUuid)
    if (!valid.length) return []
    const { data, error } = await supabase()
      .from('products')
      .select(PRODUCT_SELECT)
      .in('id', valid)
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

  async getCouponByCode(code: string): Promise<Coupon | undefined> {
    const { data, error } = await supabase()
      .from('coupons')
      .select('*')
      .ilike('code', code.trim())
      .limit(1)
      .maybeSingle()
    if (error) throw error
    return data ? toCoupon(data as CouponRow) : undefined
  },

  async listBlogPosts(limit = 20): Promise<BlogPost[]> {
    const { data, error } = await supabase()
      .from('blog_posts')
      .select('*')
      .eq('active', true)
      .order('published_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    return (data as BlogPostRow[]).map(toBlogPost)
  },

  async listFaqs(): Promise<FaqItem[]> {
    const { data, error } = await supabase()
      .from('faqs')
      .select('*')
      .eq('active', true)
      .order('sort_order')
    if (error) throw error
    return (data as FaqRow[]).map(toFaqItem)
  },
}
