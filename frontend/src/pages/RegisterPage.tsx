import { useState, type FormEvent } from 'react'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '@/api/errors'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { useAuthStore } from '@/stores/authStore'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,24}$/

export function RegisterPage() {
  const navigate = useNavigate()
  const register = useAuthStore((state) => state.register)

  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  const validate = () => {
    const errors: Record<string, string> = {}
    const trimmedName = displayName.trim()
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.displayName = 'Display name must be between 2 and 100 characters.'
    }
    if (!USERNAME_PATTERN.test(username.trim())) {
      errors.username = 'Username must be 3-24 characters (letters, numbers, underscores).'
    }
    if (!EMAIL_PATTERN.test(email.trim()) || email.trim().length > 190) {
      errors.email = 'Enter a valid email address.'
    }
    if (password.length < 8 || password.length > 100) {
      errors.password = 'Password must be between 8 and 100 characters.'
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    if (!validate()) {
      return
    }
    setSubmitting(true)
    try {
      const result = await register({
        displayName: displayName.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
      })
      if (result.established) {
        navigate('/', { replace: true })
      } else {
        navigate('/login', { replace: true })
      }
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
        eyebrow="Create Account"
        title="Join ZOLO"
        description="Registration connects to the Spring Boot API and establishes your authenticated session automatically."
      />

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-accent/35 bg-accent/10 p-4 text-xs text-ink">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
        <p>
          Account creation posts to <code className="text-accent-soft">/api/auth/register</code>.
          No offline mock accounts are simulated when the backend is unavailable.
        </p>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-2xl border border-line bg-surface p-6"
      >
        <TextField
          label="Display Name"
          name="displayName"
          placeholder="Your name"
          value={displayName}
          onChange={(event) => {
            setDisplayName(event.target.value)
            clearFieldError('displayName')
          }}
          error={fieldErrors.displayName}
          required
        />
        <TextField
          label="Username"
          name="username"
          placeholder="Your username"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value)
            clearFieldError('username')
          }}
          error={fieldErrors.username}
          required
        />
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="Your email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            clearFieldError('email')
          }}
          error={fieldErrors.email}
          required
        />
        <TextField
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            clearFieldError('password')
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
        <TextField
          label="Confirm Password"
          type={showConfirmPassword ? 'text' : 'password'}
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value)
            clearFieldError('confirmPassword')
          }}
          error={fieldErrors.confirmPassword}
          trailing={
            <button
              type="button"
              onClick={() => setShowConfirmPassword((value) => !value)}
              aria-label="Toggle password confirmation visibility"
              aria-pressed={showConfirmPassword}
              className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:text-ink"
            >
              {showConfirmPassword ? (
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
          {submitting ? 'Creating account...' : 'Create Account'}
        </Button>

        <p className="text-center text-xs text-muted">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-accent-soft hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  )
}
