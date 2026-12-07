import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { validateEmailField, validatePassword } from '@/lib/validation'
import { Field, TextInput } from '@/components/ui/forms'
import { Spinner } from '@/components/ui/primitives'

export function LoginPage() {
  usePageMeta({ title: 'Sign in' })
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: string } }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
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
    const result = await signIn(email, password)
    setBusy(false)
    if (!result.ok) {
      setErrors({ form: result.reason ?? 'Sign-in failed.' })
      return
    }
    navigate(location.state?.from ?? '/account', { replace: true })
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your Modave account">
      {errors.form && <FormError message={errors.form} />}
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field label="Email" required error={errors.email}>
          <TextInput type="email" value={email} invalid={!!errors.email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
        </Field>
        <Field label="Password" required error={errors.password}>
          <TextInput type="password" value={password} invalid={!!errors.password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Your password" />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-muted">
            <input type="checkbox" className="checkbox" /> Remember me
          </label>
          <Link to="/forgot-password" className="font-medium text-accent underline-offset-2 hover:underline">
            Forgot password?
          </Link>
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy && <Spinner className="size-4 border-white/30 border-t-white" />}
          Sign in
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        New to Modave?{' '}
        <Link to="/register" className="font-medium text-accent underline-offset-2 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  )
}

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className="container-page flex min-h-[70vh] items-center justify-center py-12">
      <div className="w-full max-w-md">
        <div className="text-center">
          <img src="/images/logo/logo.svg" alt="Modave" className="mx-auto h-6 w-auto" />
          <h1 className="mt-6 font-display text-2xl font-bold sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
        </div>
        <div className="mt-8 rounded-card-lg border border-line bg-paper p-6 sm:p-8">{children}</div>
      </div>
    </div>
  )
}

export function FormError({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-control border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
      {message}
    </p>
  )
}
