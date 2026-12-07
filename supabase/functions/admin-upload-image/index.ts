// admin-upload-image — authenticated staff image upload to the `media` bucket.
// Verifies the caller's JWT + staff/admin role, validates the file (magic
// bytes + size cap), then writes to a generated path — direct client writes
// to storage stay denied even though the bucket is public-read.
import { callerUser, isStaffUser, json, preflight, serviceClient } from '../_shared/supabase.ts'

const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_FOLDERS = new Set(['products', 'categories', 'brands', 'banners', 'blog', 'testimonials'])

// Magic-byte signatures for the accepted raster formats.
const SIGNATURES: Array<{ mime: string; ext: string; match: (b: Uint8Array) => boolean }> = [
  { mime: 'image/jpeg', ext: 'jpg', match: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/png', ext: 'png',
    match: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  {
    mime: 'image/webp', ext: 'webp',
    match: (b) =>
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
]

Deno.serve(async (req: Request) => {
  const pre = preflight(req)
  if (pre) return pre
  if (req.method !== 'POST') return json(req, { ok: false, reason: 'Method not allowed.' }, 405)

  const user = await callerUser(req)
  if (!user) return json(req, { ok: false, reason: 'Sign in required.' }, 401)
  if (!(await isStaffUser(user))) {
    return json(req, { ok: false, reason: 'Administrator access required.' }, 403)
  }

  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  const folder = String(form?.get('folder') ?? 'products')
  if (!ALLOWED_FOLDERS.has(folder)) {
    return json(req, { ok: false, reason: 'Invalid upload folder.' }, 400)
  }
  if (!(file instanceof File) || file.size === 0) {
    return json(req, { ok: false, reason: 'Choose an image to upload.' }, 400)
  }
  if (file.size > MAX_BYTES) {
    return json(req, { ok: false, reason: 'Images must be under 5 MB.' }, 400)
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const sig = SIGNATURES.find((s) => s.match(bytes))
  if (!sig) {
    return json(req, { ok: false, reason: 'Only JPEG, PNG or WebP images are allowed.' }, 400)
  }

  const path = `${folder}/${crypto.randomUUID()}.${sig.ext}`
  const db = serviceClient()
  const { error } = await db.storage.from('media').upload(path, bytes, {
    contentType: sig.mime,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) return json(req, { ok: false, reason: 'Upload failed. Please try again.' }, 500)

  const { data: pub } = db.storage.from('media').getPublicUrl(path)
  return json(req, { ok: true, path, url: pub.publicUrl })
})
