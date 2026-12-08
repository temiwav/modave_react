import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { validateEmailField, validatePassword } from '@/lib/validation'
import { Field, TextInput } from '@/components/ui/forms'
import { Spinner } from '@/components/ui/primitives'

export function LoginPage() {
  usePageMeta({ title: 'Sign in' })
  const { signIn, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: string } }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)

  const google = async () => {
    setBusy(true)
    const result = await signInWithGoogle()
    setBusy(false)
    if (!result.ok) {
      setErrors({ form: result.reason ?? 'Google sign-in failed.' })
      return
    }
    navigate(location.state?.from ?? '/account', { replace: true })
  }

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
      <div className="my-5 flex items-center gap-3 text-xs text-faint">
        <span className="h-px flex-1 bg-line" aria-hidden />
        or
        <span className="h-px flex-1 bg-line" aria-hidden />
      </div>
      <GoogleButton onClick={() => void google()} disabled={busy} />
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

export function GoogleButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="btn btn-outline btn-block" onClick={onClick} disabled={disabled}>
      <svg className="size-4" viewBox="0 0 24 24" aria-hidden>
        <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.5h6.5c-.1 1.1-.8 2.7-2.4 3.8l-.02.15 3.5 2.7.24.03c2.2-2 3.5-5 3.5-9z"/>
        <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.2-6.9-5.1l-.14.01-3.6 2.8-.05.14C3.3 21.3 7.3 24 12 24z"/>
        <path fill="#FBBC05" d="M5.1 14.3A7.9 7.9 0 0 1 4.7 12c0-.8.14-1.6.36-2.3l-.01-.16-3.65-2.83-.12.06A11.9 11.9 0 0 0 0 12c0 1.9.46 3.7 1.28 5.3l3.82-3z"/>
        <path fill="#EA4335" d="M12 4.6c2.3 0 3.8 1 4.7 1.8l3.4-3.3C18.1 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.28 6.7l3.83 3c1-2.9 3.7-5.1 6.9-5.1z"/>
      </svg>
      Continue with Google
    </button>
  )
}

export function FormError({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-control border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
      {message}
    </p>
  )
}
