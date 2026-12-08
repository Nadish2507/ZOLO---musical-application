import type { ReactNode } from 'react'
import { ShieldAlert } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { buttonClassName } from '@/components/ui/Button'
import { RouteFallback } from '@/components/ui/RouteFallback'
import { hasAdminRole, useAuthStore } from '@/stores/authStore'

interface GuardProps {
  children?: ReactNode
}

function getSafeRedirectTarget(state: unknown): string {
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

export function RequireAuth({ children }: GuardProps) {
  const location = useLocation()
  const isInitializing = useAuthStore((state) => state.isInitializing)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)

  if (isInitializing) {
    return <RouteFallback />
  }

  if (!isAuthenticated) {
    if (location.pathname === '/login') {
      return null
    }
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return children ? <>{children}</> : <Outlet />
}

export function RequireAdmin({ children }: GuardProps) {
  const location = useLocation()
  const isInitializing = useAuthStore((state) => state.isInitializing)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const user = useAuthStore((state) => state.user)

  if (isInitializing) {
    return <RouteFallback />
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  if (!hasAdminRole(user)) {
    return (
      <div className="page-enter mx-auto max-w-lg rounded-2xl border border-danger/35 bg-surface p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-danger" aria-hidden="true" />
        <h1 className="mt-3 font-display text-2xl font-semibold text-ink">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-muted">
          Your account does not hold <code className="text-accent-soft">ROLE_ADMIN</code>. Protected
          admin actions are enforced by the Spring Boot backend.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/" className={buttonClassName('ghost')}>
            Back to Home
          </Link>
        </div>
      </div>
    )
  }

  return children ? <>{children}</> : <Outlet />
}

export function GuestOnlyRoute({ children }: GuardProps) {
  const location = useLocation()
  const isInitializing = useAuthStore((state) => state.isInitializing)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)

  if (isInitializing) {
    return <RouteFallback />
  }

  if (isAuthenticated) {
    const target = getSafeRedirectTarget(location.state)
    return <Navigate to={target} replace />
  }

  return children ? <>{children}</> : <Outlet />
}
