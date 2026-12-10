import { Check, Heart, RotateCcw, Scale, ShieldCheck, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useShopUi } from '@/context/ShopUiProvider'
import { useToast } from '@/context/ToastProvider'
import { useWishlist } from '@/context/WishlistProvider'
import { useAddToCart } from '@/hooks/useAddToCart'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { stockLabel } from '@/lib/cart'
import { cx, discountPercent } from '@/lib/format'
import { catalogService } from '@/services/catalog'
import { Breadcrumbs, EmptyState, PageLoader, Price, QuantityStepper, Rating, StatusBadge } from '@/components/ui/primitives'
import { ProductCard } from '@/components/product/ProductCard'
import type { Product, ProductSpecifications } from '@/types'

/** Renders the structured specifications as a definition table. */
function SpecificationsTable({ product }: { product: Product }) {
  const specs = (product.specifications ?? {}) as ProductSpecifications
  const rows: Array<[string, string]> = [
    ['Model', specs.model],
    ['SKU', product.sku],
    ['Brand', product.brand],
    ['Battery capacity', specs.capacity],
    ['Rated output', specs.outputPower],
    ['Battery type', specs.batteryType],
    ['Output ports', specs.ports?.length ? specs.ports.join(' · ') : undefined],
    ['Charging inputs', specs.inputs?.length ? specs.inputs.join(' · ') : undefined],
    ['Charging time', specs.chargingTime],
    ['Weight', specs.weight],
    ['Dimensions', specs.dimensions],
    ['Warranty', specs.warranty],
    ['In the box', specs.accessories?.length ? specs.accessories.join(', ') : undefined],
    ...(specs.other ?? []).map((o): [string, string] => [o.label, o.value]),
  ].filter((r): r is [string, string] => Boolean(r[1]))

  if (!rows.length) {
    return <p>Specifications for this product are being confirmed — contact us for details.</p>
  }
  return (
    <dl className="divide-y divide-line rounded-card border border-line">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_1fr] sm:gap-4">
          <dt className="text-xs font-semibold tracking-[0.06em] text-faint uppercase">{label}</dt>
          <dd className="text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data: product, loading } = useAsync(`product:${slug}`, () => catalogService.getBySlug(slug ?? ''))
  usePageMeta({ title: product?.name ?? 'Product' })

  const { data: related } = useAsync(`related:${slug}`, async () =>
    product ? catalogService.listRelated(product, 4) : Promise.resolve([]),
  )
  const { data: categories } = useAsync('categories', () => catalogService.listCategories())

  const wishlist = useWishlist()
  const ui = useShopUi()
  const { toast } = useToast()
  const addToCart = useAddToCart()

  const [activeImg, setActiveImg] = useState(0)
  const [size, setSize] = useState<string>()
  const [color, setColor] = useState<string>()
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState<'description' | 'specifications' | 'delivery'>('description')

  useEffect(() => {
    setActiveImg(0)
    setSize(product?.sizes?.[0])
    setColor(product?.colors?.[0])
    setQty(1)
    setTab('description')
  }, [product])

  if (loading) return <PageLoader label="Loading product" />

  if (!product) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="Product not found"
          message="This product may have sold out or moved."
          action={<Link to="/shop" className="btn btn-primary">Back to shop</Link>}
        />
      </div>
    )
  }

  const cat = categories?.find((c) => c.id === String(product.categoryId))
  const wished = wishlist.has(product.id)
  const compared = ui.compareHas(product.id)
  const outOfStock = product.stockStatus === 'out_of_stock'
  const pct = discountPercent(product.price, product.originalPrice)

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Shop', href: '/shop' },
          ...(cat ? [{ label: cat.name, href: `/shop/${cat.slug}` }] : []),
          { label: product.name },
        ]}
      />

      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div>
          <div className="relative overflow-hidden rounded-card-lg bg-canvas">
            <img
              src={product.images[activeImg] ?? product.thumbnail}
              alt={product.name}
              className="aspect-square w-full object-contain p-8"
            />
            <div className="absolute top-4 left-4 flex gap-1.5">
              {pct > 0 && <span className="badge badge-accent">-{pct}%</span>}
              {product.tags?.includes('new') && <span className="badge badge-ink">New</span>}
            </div>
          </div>
          {product.images.length > 1 && (
            <div className="mt-4 flex gap-3">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`View image ${i + 1}`}
                  aria-current={i === activeImg}
                  onClick={() => setActiveImg(i)}
                  className={cx(
                    'overflow-hidden rounded-control border-2 transition-colors',
                    i === activeImg ? 'border-ink' : 'border-transparent hover:border-line-strong',
                  )}
                >
                  <img src={img} alt="" className="size-20 object-contain p-1.5" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col">
          {product.brand && <p className="kicker">{product.brand}</p>}
          <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">{product.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            {product.rating != null && <Rating value={product.rating} count={product.reviewCount} />}
            <StatusBadge status={product.stockStatus} />
          </div>

          <Price price={product.price} originalPrice={product.originalPrice} className="mt-4 text-2xl" />

          <p className="mt-4 text-sm leading-relaxed text-muted">{product.description}</p>

          {/* Variants */}
          {product.colors && product.colors.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-semibold tracking-[0.1em] text-muted uppercase">
                Colour{color ? ` — ${color}` : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {product.colors.map((c) => (
                  <button key={c} type="button" onClick={() => setColor(c)} className={cx('chip', color === c ? 'chip-active' : 'chip-outline')}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
          {product.sizes && product.sizes.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold tracking-[0.1em] text-muted uppercase">
                Size{size ? ` — ${size}` : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {product.sizes.map((s) => (
                  <button key={s} type="button" onClick={() => setSize(s)} className={cx('chip min-w-11', size === s ? 'chip-active' : 'chip-outline')}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mt-5 flex items-center gap-1.5 text-sm">
            <Check className={cx('size-4', outOfStock ? 'text-danger' : 'text-success')} />
            <span className={outOfStock ? 'text-danger' : 'text-muted'}>{stockLabel(product)}</span>
          </p>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <QuantityStepper value={qty} onChange={setQty} max={Math.max(product.stock, 1)} />
            <button
              type="button"
              className="btn btn-primary flex-1 sm:flex-none sm:px-10"
              disabled={outOfStock}
              onClick={() => addToCart(product, qty, { size, color })}
            >
              {outOfStock ? 'Out of stock' : 'Add to cart'}
            </button>
            <button
              type="button"
              aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
              className={cx(
                'flex size-11 items-center justify-center rounded-control border transition-colors',
                wished ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink hover:border-ink',
              )}
              onClick={() => {
                const on = wishlist.toggle(product)
                toast(on ? 'Added to wishlist.' : 'Removed from wishlist.', 'success')
              }}
            >
              <Heart className={cx('size-5', wished && 'fill-current')} />
            </button>
            <button
              type="button"
              aria-label={compared ? 'Remove from compare' : 'Add to compare'}
              className={cx(
                'flex size-11 items-center justify-center rounded-control border transition-colors',
                compared ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink hover:border-ink',
              )}
              onClick={() => {
                const on = ui.toggleCompare(product)
                toast(on ? 'Added to compare.' : 'Removed from compare.', 'success')
              }}
            >
              <Scale className="size-5" />
            </button>
          </div>

          {/* Reassurance */}
          <div className="mt-8 grid grid-cols-3 gap-3 border-t border-line pt-6 text-center">
            {[
              { icon: Truck, label: 'Nationwide delivery' },
              { icon: RotateCcw, label: '7-day returns' },
              { icon: ShieldCheck, label: 'Secure payment' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex flex-col items-center gap-1.5">
                <Icon className="size-5 text-accent" />
                <span className="text-xs text-muted">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-14">
        <div className="flex gap-1 border-b border-line" role="tablist">
          {(['description', 'specifications', 'delivery'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cx(
                '-mb-px border-b-2 px-4 py-3 text-sm font-medium capitalize transition-colors',
                tab === t ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {t === 'delivery' ? 'Delivery & returns' : t}
            </button>
          ))}
        </div>
        <div className="max-w-3xl py-6 text-sm leading-relaxed text-muted">
          {tab === 'description' && (
            <div className="space-y-3">
              <p>{product.description}</p>
              {(product.details ?? []).length > 0 && (
                <ul className="list-disc space-y-1.5 pl-5">
                  {product.details!.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {tab === 'specifications' && <SpecificationsTable product={product} />}
          {tab === 'delivery' && (
            <div className="space-y-2">
              <p>Standard delivery takes 3–7 working days. Express (1–3 days) is available at checkout. Free standard delivery on orders over ₦50,000.</p>
              <p>Returns are accepted within 7 days of delivery — items must be unused and in original packaging.</p>
            </div>
          )}
        </div>
      </div>

      {/* Related */}
      {related && related.length > 0 && (
        <section className="mt-14">
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-semibold">You may also like</h2>
            {cat && (
              <Link to={`/shop/${cat.slug}`} className="text-sm font-medium text-accent underline-offset-4 hover:underline">
                More {cat.name}
              </Link>
            )}
          </div>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
