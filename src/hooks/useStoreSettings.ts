import { useEffect, useState } from 'react'
import { settingsService } from '@/services/settings'
import type { StoreSettings } from '@/types'

/**
 * Shared store-settings fetch — deduped promise, cached for the session so
 * every storefront component reads the same settings without refetching.
 * Falls back to `undefined` until loaded; callers must hide fields whose
 * values aren't configured.
 */
let cache: StoreSettings | undefined
let pending: Promise<StoreSettings | undefined> | undefined

function load(): Promise<StoreSettings | undefined> {
  pending ??= settingsService
    .get()
    .then((s) => {
      cache = s
      return s
    })
    .catch(() => undefined)
  return pending
}

export function useStoreSettings(): { settings: StoreSettings | undefined; loading: boolean } {
  const [settings, setSettings] = useState<StoreSettings | undefined>(cache)
  const [loading, setLoading] = useState(cache === undefined)

  useEffect(() => {
    let live = true
    void load().then((s) => {
      if (live) {
        setSettings(s)
        setLoading(false)
      }
    })
    return () => {
      live = false
    }
  }, [])

  return { settings, loading }
}
