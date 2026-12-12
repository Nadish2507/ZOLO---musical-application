import { useState, type FormEvent } from 'react'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '@/api/errors'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { useAuthStore } from '@/stores/authStore'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,50}$/

function resolvePostLoginPath(state: unknown): string {
  if (!state || typeof state !== 'object' || !('from' in state)) {
    return '/'
  }
  const from = (state as { from?: unknown }).from
  if (typeof from !== 'string' || !from.startsWith('/')) {
    return '/'
  }
  if (from.startsWith('/login') || from.startsWith('/register')) {
    return '/'
  }
  return from
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const login = useAuthStore((state) => state.login)

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const validate = () => {
    const nextErrors: Record<string, string> = {}
    const trimmedIdentifier = identifier.trim()
    if (!trimmedIdentifier) {
      nextErrors.identifier = 'Username or email is required.'
    } else if (trimmedIdentifier.includes('@')) {
      if (!EMAIL_PATTERN.test(trimmedIdentifier)) {
        nextErrors.identifier = 'Enter a valid email address.'
      }
    } else if (!USERNAME_PATTERN.test(trimmedIdentifier)) {
      nextErrors.identifier =
        'Enter a valid username (3–50 characters, no spaces) or email address.'
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.'
    }
    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    if (!validate()) {
      return
    }
    setSubmitting(true)
    try {
      await login({ identifier: identifier.trim(), password })
      navigate(resolvePostLoginPath(location.state), { replace: true })
    } catch (error) {
      const serverFields = getFieldErrors(error)
      if (Object.keys(serverFields).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...serverFields }))
      }
      setErrorMessage(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page-enter mx-auto max-w-md">
      <PageHeader
        eyebrow="Account"
        title="Sign in to ZOLO"
        description="Connects directly to the ZOLO Spring Boot authentication API using in-memory JWT and secure HttpOnly refresh cookies."
      />

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-accent/35 bg-accent/10 p-4 text-xs text-ink">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
        <p>
          Authentication posts to <code className="text-accent-soft">/api/auth/login</code>.
          Access tokens remain strictly in memory and rotate automatically via HttpOnly cookies.
        </p>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-2xl border border-line bg-surface p-6"
      >
        <TextField
          label="Username or Email"
          type="text"
          name="identifier"
          autoComplete="username"
          placeholder="Enter your username or email"
          value={identifier}
          onChange={(event) => {
            setIdentifier(event.target.value)
            if (fieldErrors.identifier || fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, identifier: undefined, email: undefined }))
            }
          }}
          error={fieldErrors.identifier ?? fieldErrors.email}
          required
        />
        <TextField
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }))
            }
          }}
          error={fieldErrors.password}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label="Toggle password visibility"
              aria-pressed={showPassword}
              className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          }
          required
        />

        {errorMessage ? (
          <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
            {errorMessage}
          </p>
        ) : null}

        <Button type="submit" disabled={submitting} className="mt-1 w-full">
          {submitting ? 'Signing in...' : 'Sign In'}
        </Button>

        <p className="text-center text-xs text-muted">
          Need a ZOLO account?{' '}
          <Link to="/register" className="font-medium text-accent-soft hover:underline">
            Register
          </Link>
        </p>
      </form>
    </div>
  )
}
