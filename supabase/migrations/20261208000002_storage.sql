-- ============================================================================
-- Modave — Storage
-- One public-read bucket `media` with folder conventions:
--   products/        product images + galleries
--   categories/      category tiles
--   brands/          brand logos
--   banners/         hero/promo creatives
--   blog/            editorial imagery
--   testimonials/    customer photos
-- Reads are public (storefront imagery). ALL writes are restricted: the only
-- allowed writers are staff/admin — enforced here via is_staff() — or the
-- service role (the admin-upload-image Edge Function).
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  5242880,  -- 5 MiB
  array['image/jpeg','image/png','image/webp','image/avif','image/svg+xml']
)
on conflict (id) do nothing;

-- Public read for storefront assets.
create policy media_public_read on storage.objects
  for select using (bucket_id = 'media');

-- Writes only via staff/admin (or service role, which bypasses RLS anyway).
create policy media_staff_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and public.is_staff());
create policy media_staff_update on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and public.is_staff());
create policy media_staff_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and public.is_staff());
