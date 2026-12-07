import { Scale, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useShopUi } from '@/context/ShopUiProvider'
import { catalogService } from '@/services/catalog'
import type { Product } from '@/types'
import { formatNaira } from '@/lib/format'

/**
 * Floating compare tray — localStorage-backed like the original storefront.
 * The tray opens the /compare page when ≥2 products are selected.
 */
export function CompareTray() {
  const { compareIds, compareHas, toggleCompare, setCompareOpen } = useShopUi()
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    void catalogService.getByIds(compareIds).then(setProducts)
  }, [compareIds])

  if (products.length === 0) return null

  return (
    <div className="fixed right-4 bottom-16 z-[70] lg:bottom-4" role="region" aria-label="Compare products">
      <div className="flex items-center gap-3 rounded-card border border-line bg-paper p-3 shadow-lg">
        <Scale className="size-4 text-muted" />
        <div className="flex gap-2">
          {products.map((p) => (
            <div key={p.id} className="relative">
              <img src={p.thumbnail ?? p.images[0]} alt={p.name} className="size-11 rounded-control object-cover" />
              <button
                type="button"
                aria-label={`Remove ${p.name} from compare`}
                className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-ink text-[10px] text-white"
                onClick={() => toggleCompare(p)}
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
        {products.length >= 2 ? (
          <Link to="/compare" className="btn btn-primary btn-sm" onClick={() => setCompareOpen(false)}>
            Compare ({products.length})
          </Link>
        ) : (
          <span className="pr-1 text-xs text-muted">Add one more</span>
        )}
        {/* keep hook referenced when tray shortcuts unused */}
        <span className="hidden">{compareHas('')}</span>
      </div>
    </div>
  )
}

/** Shared compare table used by the /compare page. */
export function CompareTable({ products }: { products: Product[] }) {
  if (products.length === 0) return null
  const rows: Array<{ label: string; value: (p: Product) => React.ReactNode }> = [
    { label: 'Price', value: (p) => formatNaira(p.price) },
    { label: 'Brand', value: (p) => p.brand ?? '—' },
    { label: 'Category', value: (p) => p.categoryId },
    { label: 'Colours', value: (p) => p.colors?.join(', ') || '—' },
    { label: 'Sizes', value: (p) => p.sizes?.join(', ') || '—' },
    { label: 'Availability', value: (p) => p.stockStatus.replace(/_/g, ' ') },
    { label: 'Rating', value: (p) => (p.rating != null ? `${p.rating}/5 (${p.reviewCount})` : '—') },
  ]
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr>
            <th className="w-28 p-3 text-left align-bottom" />
            {products.map((p) => (
              <th key={p.id} className="p-3 text-left align-bottom font-normal">
                <Link to={`/product/${p.slug}`} className="group block">
                  <img src={p.thumbnail ?? p.images[0]} alt={p.name} className="aspect-[4/5] w-36 rounded-card object-cover" />
                  <span className="mt-2 block font-medium text-ink group-hover:text-accent">{p.name}</span>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-line">
              <td className="p-3 text-xs font-semibold tracking-wide text-muted uppercase">{row.label}</td>
              {products.map((p) => (
                <td key={p.id} className="p-3 text-ink capitalize">
                  {row.value(p)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
