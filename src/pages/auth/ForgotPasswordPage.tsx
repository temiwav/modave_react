import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { validateEmailField } from '@/lib/validation'
import { Field, TextInput } from '@/components/ui/forms'
import { Spinner } from '@/components/ui/primitives'
import { AuthShell, FormError } from './LoginPage'

export function ForgotPasswordPage() {
  usePageMeta({ title: 'Reset password' })
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const err = validateEmailField(email)
    setError(err ?? undefined)
    if (err) return
    setBusy(true)
    const result = await requestPasswordReset(email)
    setBusy(false)
    if (!result.ok) {
      setError(result.reason ?? 'Could not send reset email.')
      return
    }
    setSent(true)
  }

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we'll send you a reset link">
      {sent ? (
        <div className="mt-6 text-center">
          <p className="rounded-control border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
            If an account exists for {email}, a reset link is on its way.
          </p>
          <Link to="/login" className="btn btn-primary btn-block mt-5">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
          {error && error === 'Could not send reset email.' && <FormError message={error} />}
          <Field label="Email" required error={error && error !== 'Could not send reset email.' ? error : undefined}>
            <TextInput type="email" value={email} invalid={!!error} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
          </Field>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy && <Spinner className="size-4 border-white/30 border-t-white" />}
            Send reset link
          </button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        Remembered it?{' '}
        <Link to="/login" className="font-medium text-accent underline-offset-2 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  )
}
