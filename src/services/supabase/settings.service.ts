import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database.types'
import type { StoreSettings } from '@/types'
import { toStoreSettings } from './mappers'
import type { SettingsRow } from './rows'

/** Live store settings — singleton row, public read / admin write via RLS. */
export const supabaseSettingsService = {
  async get(): Promise<StoreSettings> {
    const { data, error } = await supabase()
      .from('store_settings')
      .select('*')
      .eq('id', true)
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error('Store settings row missing.')
    return toStoreSettings(data as SettingsRow)
  },

  async update(patch: Partial<StoreSettings>): Promise<{ ok: boolean }> {
    const row: Database['public']['Tables']['store_settings']['Update'] = {}
    if (patch.storeName !== undefined) row.store_name = patch.storeName
    if (patch.supportEmail !== undefined) row.support_email = patch.supportEmail
    if (patch.supportPhone !== undefined) row.support_phone = patch.supportPhone
    if (patch.address !== undefined) row.address = patch.address
    if (patch.taxRate !== undefined) row.tax_rate = patch.taxRate
    if (patch.freeDeliveryThreshold !== undefined) row.free_delivery_threshold = patch.freeDeliveryThreshold
    if (patch.deliveryFees !== undefined) row.delivery_fees = patch.deliveryFees
    if (patch.pickup !== undefined) row.pickup = patch.pickup
    if (patch.payments !== undefined) row.payments = patch.payments
    if (patch.social !== undefined) row.social = patch.social
    if (patch.contact !== undefined) row.contact = patch.contact
    if (patch.branding !== undefined) row.branding = patch.branding
    const { error } = await supabase().from('store_settings').update(row).eq('id', true)
    if (error) throw error
    return { ok: true }
  },
}

/** Storefront contact form → contact_messages (public insert via RLS). */
export async function submitContactMessage(input: {
  name: string
  email: string
  subject: string
  message: string
}): Promise<{ ok: boolean; reason?: string }> {
  const { error } = await supabase().from('contact_messages').insert({
    name: input.name.trim(),
    email: input.email.trim(),
    subject: input.subject.trim(),
    message: input.message.trim(),
  })
  if (error) return { ok: false, reason: error.message }
  return { ok: true }
}
