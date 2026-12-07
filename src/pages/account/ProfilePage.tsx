import { useState } from 'react'
import { useAuth } from '@/context/AuthProvider'
import { useToast } from '@/context/ToastProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { Field, TextInput } from '@/components/ui/forms'
import { Spinner } from '@/components/ui/primitives'

export function ProfilePage() {
  usePageMeta({ title: 'Profile' })
  const { session, updateProfile } = useAuth()
  const { toast } = useToast()
  const customer = session?.customer
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    name: customer?.name ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
  })

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const result = await updateProfile({ fullName: form.name.trim(), phone: form.phone.trim() || undefined })
    setBusy(false)
    toast(result.ok ? 'Profile updated.' : (result.reason ?? 'Could not save your profile.'), result.ok ? 'success' : 'error')
  }

  return (
    <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
      <h2 className="text-base font-semibold">Profile</h2>
      <form className="mt-5 grid max-w-lg gap-4" onSubmit={save}>
        <Field label="Full name" required>
          <TextInput value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        </Field>
        <Field label="Email" required hint="Email changes require verification in Phase 2">
          <TextInput type="email" value={form.email} disabled />
        </Field>
        <Field label="Phone">
          <TextInput type="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
        </Field>
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <Spinner className="size-4 border-white/30 border-t-white" />}
            Save changes
          </button>
        </div>
      </form>
    </section>
  )
}
