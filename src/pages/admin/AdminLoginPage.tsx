import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePageMeta } from '@/hooks/usePageMeta'
import { validateEmailField, validatePassword } from '@/lib/validation'
import { Field, TextInput } from '@/components/ui/forms'
import { Spinner } from '@/components/ui/primitives'

/** Admin sign-in — UI only; Phase 2 wires Supabase Auth + a server-checked admin role. */
export function AdminLoginPage() {
  usePageMeta({ title: 'Admin sign in', noIndex: true })
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next = {
      email: validateEmailField(email) ?? undefined,
      password: validatePassword(password) ?? undefined,
    }
    setErrors(next)
    if (next.email || next.password) return
    setBusy(true)
    await new Promise((r) => setTimeout(r, 400))
    setBusy(false)
    navigate('/admin')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink p-4">
      <div className="w-full max-w-sm">
        <div className="text-center">
          <img src="/images/logo/logo-white.svg" alt="Modave" className="mx-auto h-6 w-auto" />
          <h1 className="mt-6 font-display text-2xl font-bold text-white">Admin sign in</h1>
          <p className="mt-1.5 text-sm text-white/50">Store management console</p>
        </div>
        <form onSubmit={submit} className="mt-8 flex flex-col gap-4 rounded-card-lg bg-paper p-6" noValidate>
          <Field label="Email" required error={errors.email}>
            <TextInput type="email" value={email} invalid={!!errors.email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="admin@modave.example" />
          </Field>
          <Field label="Password" required error={errors.password}>
            <TextInput type="password" value={password} invalid={!!errors.password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" />
          </Field>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy && <Spinner className="size-4 border-white/30 border-t-white" />}
            Sign in
          </button>
          <p className="text-center text-xs text-muted">Demo — any credentials continue to the dashboard.</p>
        </form>
      </div>
    </div>
  )
}
