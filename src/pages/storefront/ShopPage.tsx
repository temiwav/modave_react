import { LayoutGrid, List, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { catalogService } from '@/services/catalog'
import {
  countActiveFilters,
  defaultFilters,
  filterProducts,
  paginate,
  sortOptions,
  type ProductFilters,
  type SortOption,
} from '@/lib/productFilters'
import { ProductCard } from '@/components/product/ProductCard'
import { Breadcrumbs, EmptyState, Pagination } from '@/components/ui/primitives'
import { FilterButton, FilterDrawer, FilterPanel } from '@/components/storefront/ShopFilters'

const PER_PAGE = 12

/** Shop + category listing — mirrors shop-left-sidebar pages. */
export function ShopPage() {
  const { category } = useParams<{ category: string }>()
  const { data: allCategories } = useAsync('categories', () => catalogService.listCategories())
  const { data: allProducts } = useAsync('products', () => catalogService.list())
  const cat = category ? allCategories?.find((c) => c.slug === category) : undefined
  const [searchParams, setSearchParams] = useSearchParams()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [filters, setFilters] = useState<ProductFilters>(() => ({
    ...defaultFilters,
    query: searchParams.get('q') ?? '',
    categories: cat ? [cat.id] : [],
  }))
  const [page, setPage] = useState(1)
  const [grid, setGrid] = useState<'grid' | 'list'>('grid')

  usePageMeta({ title: cat ? cat.name : 'Shop' })

  // Sync when navigating between category routes or arriving from search
  useEffect(() => {
    setFilters((f) => ({
      ...f,
      query: searchParams.get('q') ?? '',
      categories: cat ? [cat.id] : [],
    }))
    setPage(1)
  }, [cat, searchParams])

  const updateQuery = (q: string) => {
    setFilters((f) => ({ ...f, query: q }))
    const next = new URLSearchParams(searchParams)
    if (q) next.set('q', q)
    else next.delete('q')
    setSearchParams(next, { replace: true })
  }

  const filtered = useMemo(() => filterProducts(allProducts ?? [], filters), [allProducts, filters])
  const paged = useMemo(() => paginate(filtered, page, PER_PAGE), [filtered, page])
  const active = countActiveFilters(filters)

  const setFilter = (next: ProductFilters) => {
    setFilters(next)
    setPage(1)
  }

  return (
    <div className="container-page py-8 sm:py-10">
      {/* Page header — mirrors .mdv-page-title */}
      <div className="rounded-card-lg bg-canvas px-6 py-8 sm:px-10 sm:py-12" style={{ backgroundImage: 'linear-gradient(to right, rgba(23,20,18,0.04), transparent)' }}>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Shop', href: '/shop' },
            ...(cat ? [{ label: cat.name }] : []),
          ]}
        />
        <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">{cat ? cat.name : 'Shop all'}</h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          {cat?.description ?? 'Every piece in the store — new arrivals, best sellers and one-off finds.'}
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[240px_1fr]">
        {/* Sidebar filters — desktop */}
        <aside className="hidden lg:block" aria-label="Product filters">
          <div className="sticky top-24">
            <FilterPanel filters={filters} onChange={setFilter} />
          </div>
        </aside>

        <div>
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <FilterButton active={active} onClick={() => setDrawerOpen(true)} />
            <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
              <input
                type="search"
                value={filters.query}
                onChange={(e) => updateQuery(e.target.value)}
                placeholder="Search products…"
                aria-label="Search products"
                className="field pl-10"
              />
            </div>
            <p className="text-sm text-muted" aria-live="polite">
              <span className="font-semibold text-ink">{filtered.length}</span> products
            </p>
            <div className="ml-auto flex items-center gap-2">
              <label className="sr-only" htmlFor="sort">Sort by</label>
              <select
                id="sort"
                className="field h-10 w-auto text-xs"
                value={filters.sort}
                onChange={(e) => setFilter({ ...filters, sort: e.target.value as SortOption })}
              >
                {sortOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <div className="hidden rounded-control border border-line p-0.5 sm:flex">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={grid === 'grid'}
                  onClick={() => setGrid('grid')}
                  className={`flex size-8 items-center justify-center rounded-[6px] ${grid === 'grid' ? 'bg-ink text-white' : 'text-muted'}`}
                >
                  <LayoutGrid className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={grid === 'list'}
                  onClick={() => setGrid('list')}
                  className={`flex size-8 items-center justify-center rounded-[6px] ${grid === 'list' ? 'bg-ink text-white' : 'text-muted'}`}
                >
                  <List className="size-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Grid / list */}
          {paged.items.length === 0 ? (
            <EmptyState
              title="No products match your filters"
              message="Try clearing some filters or searching for something else."
              action={
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setFilter({ ...defaultFilters, query: '', sort: filters.sort })}>
                  Clear filters
                </button>
              }
            />
          ) : grid === 'grid' ? (
            <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
              {paged.items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <ul className="mt-8 divide-y divide-line">
              {paged.items.map((p) => (
                <li key={p.id} className="flex gap-5 py-5">
                  <img src={p.thumbnail ?? p.images[0]} alt={p.name} className="size-28 shrink-0 rounded-card object-cover sm:size-36" />
                  <div className="flex flex-1 flex-col">
                    {p.brand && <span className="text-xs text-muted">{p.brand}</span>}
                    <Link to={`/product/${p.slug}`} className="mt-0.5 font-medium hover:text-accent">{p.name}</Link>
                    <p className="mt-1 line-clamp-2 max-w-lg text-sm text-muted">{p.description}</p>
                    <span className="mt-auto pt-2 font-display font-semibold">₦{p.price.toLocaleString('en-NG')}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-10">
            <Pagination page={paged.page} pageCount={paged.pageCount} onChange={setPage} />
          </div>
        </div>
      </div>

      <FilterDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} filters={filters} onChange={setFilter} />
    </div>
  )
}
