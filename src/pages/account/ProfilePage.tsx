import { useState } from 'react'
import { useAuth } from '@/context/AuthProvider'
import { useToast } from '@/context/ToastProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { Field, TextInput } from '@/components/ui/forms'

export function ProfilePage() {
  usePageMeta({ title: 'Profile' })
  const { session } = useAuth()
  const { toast } = useToast()
  const customer = session?.customer
  const [form, setForm] = useState({
    name: customer?.name ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
  })

  return (
    <section className="rounded-card-lg border border-line bg-paper p-5 sm:p-6">
      <h2 className="text-base font-semibold">Profile</h2>
      <form
        className="mt-5 grid max-w-lg gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          toast('Profile updated (mock — Phase 2 will persist this).', 'success')
        }}
      >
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
          <button type="submit" className="btn btn-primary">Save changes</button>
        </div>
      </form>
    </section>
  )
}
