import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useShopUi } from '@/context/ShopUiProvider'
import { catalogService } from '@/services/catalog'
import type { Product } from '@/types'
import { formatNaira } from '@/lib/format'

const POPULAR = ['EcoFlow', 'Ratel', 'Solar panel', '1kWh', 'itel', 'Power bank']

/** Full-screen search overlay — posts to /shop?q= like search-result.php. */
export function SearchOverlay() {
  const { searchOpen, setSearchOpen } = useShopUi()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Product[]>([])
  const [all, setAll] = useState<Product[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const close = () => setSearchOpen(false)

  useEffect(() => {
    if (searchOpen) {
      setQuery('')
      setResults([])
      inputRef.current?.focus()
      void catalogService.list().then(setAll)
      document.body.style.overflow = 'hidden'
      const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSearchOpen(false)
      document.addEventListener('keydown', onKey)
      return () => {
        document.removeEventListener('keydown', onKey)
        document.body.style.overflow = ''
      }
    }
  }, [searchOpen, setSearchOpen])

  useEffect(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      setResults([])
      return
    }
    setResults(
      all
        .filter((p) =>
          [p.name, p.brand, p.categoryId].some((f) => String(f).toLowerCase().includes(q)),
        )
        .slice(0, 8),
    )
  }, [query, all])

  if (!searchOpen) return null

  const submit = (q: string) => {
    close()
    navigate(`/shop?q=${encodeURIComponent(q)}`)
  }

  return (
    <div className="fixed inset-0 z-[220] bg-paper/97 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-label="Search">
      <div className="container-page flex h-full flex-col py-6">
        <div className="flex items-center justify-between">
          <img src="/images/logo/logo.svg" alt="Modave" className="h-5 w-auto" />
          <button type="button" aria-label="Close search" onClick={close} className="flex size-10 items-center justify-center rounded-control text-ink hover:bg-canvas-deep">
            <X className="size-5" />
          </button>
        </div>

        <form
          className="mx-auto mt-10 w-full max-w-2xl"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            submit(query)
          }}
        >
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-faint" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for products…"
              aria-label="Search products"
              className="h-14 w-full rounded-card border border-line bg-paper pr-4 pl-12 text-base focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
            />
          </div>
        </form>

        <div className="mx-auto mt-6 w-full max-w-2xl">
          {query.trim() === '' ? (
            <>
              <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">Popular searches</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {POPULAR.map((term) => (
                  <button
                    key={term}
                    type="button"
                    className="rounded-control border border-line px-3.5 py-2 text-sm text-muted transition-colors hover:border-ink hover:text-ink"
                    onClick={() => submit(term)}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </>
          ) : results.length === 0 ? (
            <p className="text-sm text-muted">No products found for “{query}”.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-paper">
              {results.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-canvas"
                    onClick={() => {
                      close()
                      navigate(`/product/${p.slug}`)
                    }}
                  >
                    <img src={p.thumbnail ?? p.images[0]} alt="" className="size-12 rounded-control object-cover" />
                    <span className="flex-1">
                      <span className="block text-sm font-medium text-ink">{p.name}</span>
                      <span className="block text-xs text-muted capitalize">{p.categoryId}</span>
                    </span>
                    <span className="text-sm font-semibold">{formatNaira(p.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
