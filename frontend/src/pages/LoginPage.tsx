import { useState, type FormEvent } from 'react'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { login } from '@/api/auth'
import { getErrorMessage } from '@/api/errors'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { useAuthStore } from '@/stores/authStore'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function LoginPage() {
  const navigate = useNavigate()
  const setSession = useAuthStore((state) => state.setSession)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const validate = () => {
    const nextErrors: { email?: string; password?: string } = {}
    if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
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
      const session = await login({ email: email.trim(), password })
      setSession(session)
      navigate('/')
    } catch (error) {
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
          Authentication is wired via Axios to <code className="text-accent-soft">/api/auth/login</code>.
          Until the Spring Boot backend is running, sign-in requests report an API error rather than simulating a session.
        </p>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-2xl border border-line bg-surface p-6"
      >
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: undefined }))
            }
          }}
          error={fieldErrors.email}
          required
        />
        <TextField
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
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
          {submitting ? 'Connecting to ZOLO API...' : 'Sign In'}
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
