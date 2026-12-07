/**
 * Namespaced localStorage wrapper — the Phase-1 persistence boundary for
 * cart, wishlist, compare and the mock session. Cart/wishlist can gain
 * server-side (Supabase) sync in Phase 2 without touching call sites.
 */
export interface KeyValueStore {
  get<T>(key: string, fallback: T): T
  set(key: string, value: unknown): void
  remove(key: string): void
}

function createBrowserStore(namespace: string): KeyValueStore {
  const prefix = `${namespace}:`
  const available =
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  const memory = new Map<string, string>()

  const read = (key: string): string | null => {
    if (!available) return memory.get(prefix + key) ?? null
    try {
      return window.localStorage.getItem(prefix + key)
    } catch {
      return null
    }
  }

  return {
    get<T>(key: string, fallback: T): T {
      const raw = read(key)
      if (raw == null) return fallback
      try {
        return JSON.parse(raw) as T
      } catch {
        return fallback
      }
    },
    set(key: string, value: unknown) {
      const raw = JSON.stringify(value)
      if (!available) {
        memory.set(prefix + key, raw)
        return
      }
      try {
        window.localStorage.setItem(prefix + key, raw)
      } catch {
        // storage full/blocked — non-fatal in Phase 1
      }
    },
    remove(key: string) {
      if (!available) {
        memory.delete(prefix + key)
        return
      }
      try {
        window.localStorage.removeItem(prefix + key)
      } catch {
        // ignore
      }
    },
  }
}

export const appStore: KeyValueStore = createBrowserStore('modave')

export const STORAGE_KEYS = {
  cart: 'cart',
  wishlist: 'wishlist',
  compare: 'compare',
  session: 'session',
  recentOrders: 'recent-orders',
  recentlyViewed: 'recently-viewed',
} as const
