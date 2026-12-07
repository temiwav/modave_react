import { Scale } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CompareTable } from '@/components/product/CompareTray'
import { useShopUi } from '@/context/ShopUiProvider'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { catalogService } from '@/services/catalog'
import { Breadcrumbs, EmptyState, PageLoader } from '@/components/ui/primitives'

export function ComparePage() {
  usePageMeta({ title: 'Compare products' })
  const { compareIds } = useShopUi()
  const { data: products, loading } = useAsync(`compare:${compareIds.join(',')}`, () =>
    catalogService.getByIds(compareIds),
  )

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Compare' }]} />
      <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Compare products</h1>

      {loading ? (
        <PageLoader />
      ) : !products || products.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={<Scale className="size-10" />}
            title="Nothing to compare yet"
            message="Tap the compare icon on products to line them up side by side."
            action={<Link to="/shop" className="btn btn-primary">Browse products</Link>}
          />
        </div>
      ) : products.length === 1 ? (
        <div className="mt-10">
          <EmptyState
            icon={<Scale className="size-10" />}
            title="Add one more product"
            message="Comparing works best with at least two products."
            action={<Link to="/shop" className="btn btn-primary">Keep browsing</Link>}
          />
        </div>
      ) : (
        <div className="mt-8 overflow-hidden rounded-card-lg border border-line bg-paper">
          <CompareTable products={products} />
        </div>
      )}
    </div>
  )
}
