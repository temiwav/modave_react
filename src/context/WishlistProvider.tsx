import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { appStore, STORAGE_KEYS } from '@/lib/storage'
import { catalogService } from '@/services/catalog'
import type { Product } from '@/types'

export interface WishlistContextValue {
  ids: string[]
  products: Product[]
  count: number
  has: (productId: string) => boolean
  toggle: (product: Product) => boolean
  remove: (productId: string) => void
  clear: () => void
}

const WishlistContext = createContext<WishlistContextValue | null>(null)

export function useWishlist() {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider')
  return ctx
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(() =>
    appStore.get<string[]>(STORAGE_KEYS.wishlist, []),
  )
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    let cancelled = false
    catalogService.getByIds(ids).then((found) => {
      if (!cancelled) setProducts(found)
    })
    return () => {
      cancelled = true
    }
  }, [ids])

  const commit = useCallback((next: string[]) => {
    setIds(next)
    appStore.set(STORAGE_KEYS.wishlist, next)
  }, [])

  const has = useCallback((productId: string) => ids.includes(productId), [ids])

  const toggle = useCallback(
    (product: Product) => {
      const active = ids.includes(product.id)
      commit(active ? ids.filter((id) => id !== product.id) : [...ids, product.id])
      return !active
    },
    [ids, commit],
  )

  const remove = useCallback(
    (productId: string) => commit(ids.filter((id) => id !== productId)),
    [ids, commit],
  )

  const clear = useCallback(() => commit([]), [commit])

  const value = useMemo<WishlistContextValue>(
    () => ({ ids, products, count: ids.length, has, toggle, remove, clear }),
    [ids, products, has, toggle, remove, clear],
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}
