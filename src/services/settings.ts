import { storeSettings } from '@/data/admin'
import { withFallback } from '@/lib/supabase'
import { submitContactMessage, supabaseSettingsService } from '@/services/supabase/settings.service'
import type { StoreSettings } from '@/types'

/**
 * Settings service boundary — reads the `store_settings` singleton row
 * (public read / admin write via RLS) when Supabase is configured,
 * otherwise the bundled mock document.
 */
const delay = (ms = 40) => new Promise((r) => setTimeout(r, ms))

const mockSettingsService = {
  async get(): Promise<StoreSettings> {
    await delay()
    return storeSettings
  },
  async update(_patch: Partial<StoreSettings>): Promise<{ ok: boolean }> {
    await delay()
    return { ok: true }
  },
}

export const settingsService = {
  get: () => withFallback(() => supabaseSettingsService.get(), () => mockSettingsService.get()),
  update: (patch: Partial<StoreSettings>) =>
    withFallback(() => supabaseSettingsService.update(patch), () => mockSettingsService.update(patch)),
  /** Contact form — real insert when configured; demo mode accepts silently. */
  submitContact: (input: { name: string; email: string; subject: string; message: string }) =>
    withFallback(() => submitContactMessage(input), async () => {
      await delay()
      return { ok: true as const }
    }),
}
