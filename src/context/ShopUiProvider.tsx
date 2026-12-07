import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { appStore, STORAGE_KEYS } from '@/lib/storage'
import type { Product } from '@/types'

/**
 * Storefront UI state — cart drawer, search overlay, quick view modal,
 * mobile menu and the compare tray (localStorage-backed like the original).
 */
export interface ShopUiContextValue {
  cartOpen: boolean
  setCartOpen: (open: boolean) => void
  searchOpen: boolean
  setSearchOpen: (open: boolean) => void
  menuOpen: boolean
  setMenuOpen: (open: boolean) => void
  quickView: Product | null
  openQuickView: (product: Product) => void
  closeQuickView: () => void
  compareIds: string[]
  compareHas: (productId: string) => boolean
  toggleCompare: (product: Product) => boolean
  compareOpen: boolean
  setCompareOpen: (open: boolean) => void
}

const ShopUiContext = createContext<ShopUiContextValue | null>(null)

export function useShopUi() {
  const ctx = useContext(ShopUiContext)
  if (!ctx) throw new Error('useShopUi must be used within ShopUiProvider')
  return ctx
}

const MAX_COMPARE = 4

export function ShopUiProvider({ children }: { children: ReactNode }) {
  const [cartOpen, setCartOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [quickView, setQuickView] = useState<Product | null>(null)
  const [compareOpen, setCompareOpen] = useState(false)
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    appStore.get<string[]>(STORAGE_KEYS.compare, []),
  )

  const openQuickView = useCallback((product: Product) => setQuickView(product), [])
  const closeQuickView = useCallback(() => setQuickView(null), [])

  const compareHas = useCallback(
    (productId: string) => compareIds.includes(productId),
    [compareIds],
  )

  const toggleCompare = useCallback(
    (product: Product) => {
      const active = compareIds.includes(product.id)
      const next = active
        ? compareIds.filter((id) => id !== product.id)
        : [...compareIds.slice(-(MAX_COMPARE - 1)), product.id]
      setCompareIds(next)
      appStore.set(STORAGE_KEYS.compare, next)
      return !active
    },
    [compareIds],
  )

  const value = useMemo<ShopUiContextValue>(
    () => ({
      cartOpen,
      setCartOpen,
      searchOpen,
      setSearchOpen,
      menuOpen,
      setMenuOpen,
      quickView,
      openQuickView,
      closeQuickView,
      compareIds,
      compareHas,
      toggleCompare,
      compareOpen,
      setCompareOpen,
    }),
    [
      cartOpen, searchOpen, menuOpen, quickView, openQuickView, closeQuickView,
      compareIds, compareHas, toggleCompare, compareOpen,
    ],
  )

  return <ShopUiContext.Provider value={value}>{children}</ShopUiContext.Provider>
}
