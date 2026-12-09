import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { usePageMeta } from '@/hooks/usePageMeta'
import { validatePassword } from '@/lib/validation'
import { Field, TextInput } from '@/components/ui/forms'
import { Spinner } from '@/components/ui/primitives'
import { AuthShell, FormError } from './LoginPage'

/**
 * Landing target for Supabase password-recovery links. The recovery token
 * is exchanged for a session automatically by the client SDK; this page
 * then calls updateUser({ password }) inside that session.
 */
export function ResetPasswordPage() {
  usePageMeta({ title: 'Choose a new password' })
  const { session, isReady, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const err = validatePassword(password)
    if (err) {
      setError(err)
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)
    if (!result.ok) {
      setError(result.reason ?? 'Could not update your password.')
      return
    }
    navigate('/account')
  }

  return (
    <AuthShell title="Choose a new password" subtitle="Set a new password for your account">
      {isReady && !session ? (
        <div className="mt-6 text-center">
          <FormError message="This reset link is invalid or has expired." />
          <Link to="/forgot-password" className="btn btn-primary btn-block mt-5">
            Request a new link
          </Link>
        </div>
      ) : !isReady ? (
        <div className="mt-8 flex justify-center">
          <Spinner className="size-6 border-line border-t-accent" />
        </div>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="mt-6 flex flex-col gap-4" noValidate>
          {error && <FormError message={error} />}
          <Field label="New password" required>
            <TextInput
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="••••••••"
            />
          </Field>
          <Field label="Confirm password" required>
            <TextInput
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              placeholder="••••••••"
            />
          </Field>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy && <Spinner className="size-4 border-white/30 border-t-white" />}
            Update password
          </button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        <Link to="/login" className="font-medium text-accent underline-offset-2 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  )
}
