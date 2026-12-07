import { storeSettings } from '@/data/admin'
import type { StoreSettings } from '@/types'

/**
 * Settings service boundary — Phase 1 returns the bundled mock document.
 * Phase 2: read/write a `store_settings` table (RLS: public read for
 * storefront-facing settings, admin-only write).
 */
const delay = (ms = 40) => new Promise((r) => setTimeout(r, ms))

export const settingsService = {
  async get(): Promise<StoreSettings> {
    await delay()
    return storeSettings
  },
  /** Mock write — admin settings UI is functional but not persisted. */
  async update(_patch: Partial<StoreSettings>): Promise<{ ok: boolean }> {
    await delay()
    return { ok: true }
  },
}
