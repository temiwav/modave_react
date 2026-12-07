import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef } from 'react'
import type { Product } from '@/types'
import { ProductCard } from './ProductCard'

/** Horizontal product rail — mirrors .mdv-carousel. */
export function ProductCarousel({
  title,
  kicker,
  products,
  viewAllHref,
}: {
  title: string
  kicker?: string
  products: Product[]
  viewAllHref?: string
}) {
  const railRef = useRef<HTMLDivElement>(null)

  const scroll = (dir: 1 | -1) => {
    const rail = railRef.current
    if (!rail) return
    rail.scrollBy({ left: dir * rail.clientWidth * 0.8, behavior: 'smooth' })
  }

  return (
    <section className="section">
      <div className="container-page">
        <div className="flex items-end justify-between gap-4">
          <div>
            {kicker && <p className="kicker">{kicker}</p>}
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">{title}</h2>
          </div>
          <div className="flex items-center gap-2">
            {viewAllHref && (
              <a href={viewAllHref} className="hidden text-sm font-medium text-accent underline-offset-4 hover:underline sm:block">
                View all
              </a>
            )}
            <button type="button" aria-label="Scroll left" onClick={() => scroll(-1)} className="flex size-10 items-center justify-center rounded-control border border-line text-muted transition-colors hover:border-ink hover:text-ink">
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" aria-label="Scroll right" onClick={() => scroll(1)} className="flex size-10 items-center justify-center rounded-control border border-line text-muted transition-colors hover:border-ink hover:text-ink">
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        <div
          ref={railRef}
          className="scrollbar-none -mx-4 mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0"
        >
          {products.map((p) => (
            <div key={p.id} className="w-56 shrink-0 snap-start sm:w-64">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
