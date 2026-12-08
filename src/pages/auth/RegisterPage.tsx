import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { validateEmailField, validatePassword } from '@/lib/validation'
import { Field, TextInput } from '@/components/ui/forms'
import { Spinner } from '@/components/ui/primitives'
import { AuthShell, FormError, GoogleButton } from './LoginPage'

export function RegisterPage() {
  usePageMeta({ title: 'Create account' })
  const { signUp, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const google = async () => {
    setBusy(true)
    const result = await signInWithGoogle()
    setBusy(false)
    if (result.ok) {
      navigate('/account', { replace: true })
      return
    }
    setErrors({ form: result.reason ?? 'Google sign-in failed.' })
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = 'Enter your name.'
    const em = validateEmailField(form.email)
    if (em) next.email = em
    const pw = validatePassword(form.password)
    if (pw) next.password = pw
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    const result = await signUp(form.name, form.email, form.password)
    setBusy(false)
    if (!result.ok) {
      setErrors({ form: result.reason ?? 'Could not create your account.' })
      return
    }
    navigate('/account', { replace: true })
  }

  return (
    <AuthShell title="Create your account" subtitle="Join Modave — faster checkout, order tracking and more">
      {errors.form && <FormError message={errors.form} />}
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field label="Full name" required error={errors.name}>
          <TextInput value={form.name} invalid={!!errors.name} onChange={set('name')} autoComplete="name" placeholder="Adaeze Okafor" />
        </Field>
        <Field label="Email" required error={errors.email}>
          <TextInput type="email" value={form.email} invalid={!!errors.email} onChange={set('email')} autoComplete="email" placeholder="you@example.com" />
        </Field>
        <Field label="Password" required error={errors.password} hint="At least 6 characters">
          <TextInput type="password" value={form.password} invalid={!!errors.password} onChange={set('password')} autoComplete="new-password" placeholder="Choose a password" />
        </Field>
        <Field label="Confirm password" required error={errors.confirm}>
          <TextInput type="password" value={form.confirm} invalid={!!errors.confirm} onChange={set('confirm')} autoComplete="new-password" placeholder="Repeat your password" />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy && <Spinner className="size-4 border-white/30 border-t-white" />}
          Create account
        </button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-faint">
        <span className="h-px flex-1 bg-line" aria-hidden />
        or
        <span className="h-px flex-1 bg-line" aria-hidden />
      </div>
      <GoogleButton onClick={() => void google()} disabled={busy} />
      <p className="mt-4 text-center text-xs text-muted">
        By creating an account you agree to our{' '}
        <Link to="/terms" className="underline underline-offset-2">terms</Link> and{' '}
        <Link to="/privacy-policy" className="underline underline-offset-2">privacy policy</Link>.
      </p>
      <p className="mt-5 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-accent underline-offset-2 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}
