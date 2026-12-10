import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  addItem,
  countItems,
  isPurchasableProductId,
  removeItem,
  sanitiseCartItems,
  setItemQuantity,
  toCartLines,
  type CartChange,
} from '@/lib/cart'
import { appStore, STORAGE_KEYS } from '@/lib/storage'
import { catalogService } from '@/services/catalog'
import type { CartItem, CartLine, Product } from '@/types'

export interface CartContextValue {
  items: CartItem[]
  lines: CartLine[]
  count: number
  isReady: boolean
  add: (product: Product, quantity?: number, variant?: { size?: string; color?: string }) => CartChange
  setQuantity: (product: Product, quantity: number, variant?: { size?: string; color?: string }) => void
  remove: (productId: string, variant?: { size?: string; color?: string }) => void
  clear: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}

const loadItems = () => {
  const stored = appStore.get<unknown>(STORAGE_KEYS.cart, [])
  const clean = sanitiseCartItems(stored)
  if (JSON.stringify(clean) !== JSON.stringify(stored)) appStore.set(STORAGE_KEYS.cart, clean)
  return clean
}

/**
 * Cart is device-local (localStorage) in Phase 1 — same boundary the
 * original site's MDV.cart used. Phase 2 can optionally sync to a
 * server-side cart (Supabase) without changing this context's API.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadItems)
  const [catalogue, setCatalogue] = useState<Record<string, Product>>({})
  const [isReady, setIsReady] = useState(() => items.length === 0)
  const itemsRef = useRef(items)
  const catalogueRef = useRef<Record<string, Product>>({})

  const remember = useCallback((entries: Record<string, Product>) => {
    catalogueRef.current = { ...catalogueRef.current, ...entries }
    setCatalogue(catalogueRef.current)
  }, [])

  const commit = useCallback((next: CartItem[]) => {
    itemsRef.current = next
    setItems(next)
    appStore.set(STORAGE_KEYS.cart, next)
  }, [])

  // Re-hydrate restored cart items against the catalogue — drops removed
  // products and clamps quantities to stock.
  useEffect(() => {
    const restored = itemsRef.current
    if (restored.length === 0) return
    let cancelled = false
    catalogService
      .getByIds(restored.map((item) => item.productId))
      .then((found) => {
        if (cancelled) return
        const byId = {
          ...Object.fromEntries(found.map((p) => [p.id, p])),
          ...catalogueRef.current,
        }
        remember(byId)
        const reconciled = itemsRef.current.flatMap((item) => {
          const product = byId[item.productId]
          if (!product) return []
          const quantity = Math.min(item.quantity, product.stock)
          return quantity > 0 ? [item.quantity === quantity ? item : { ...item, quantity }] : []
        })
        commit(reconciled)
      })
      .finally(() => {
        if (!cancelled) setIsReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [commit, remember])

  const add = useCallback<CartContextValue['add']>(
    (product, quantity = 1, variant = {}) => {
      if (!isPurchasableProductId(product.id)) {
        return { items: itemsRef.current, added: false }
      }
      const change = addItem(itemsRef.current, product, quantity, variant)
      remember({ [product.id]: product })
      commit(change.items)
      return change
    },
    [commit, remember],
  )

  const setQuantity = useCallback<CartContextValue['setQuantity']>(
    (product, quantity, variant = {}) => {
      const change = setItemQuantity(itemsRef.current, product, quantity, variant)
      commit(change.items)
    },
    [commit],
  )

  const remove = useCallback<CartContextValue['remove']>(
    (productId, variant = {}) => {
      commit(removeItem(itemsRef.current, productId, variant).items)
    },
    [commit],
  )

  const clear = useCallback(() => commit([]), [commit])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      lines: toCartLines(items, catalogue),
      count: countItems(items),
      isReady,
      add,
      setQuantity,
      remove,
      clear,
    }),
    [items, catalogue, isReady, add, setQuantity, remove, clear],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
