import { useEffect, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, LogOut, Menu, Search, UserRound, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { logout } from '@/api/auth'
import { Logo } from '@/components/brand/Logo'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'

export function TopBar() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const toggleMobileNav = useUiStore((state) => state.toggleMobileNav)

  const urlQuery = location.pathname === '/search' ? (searchParams.get('q') ?? '') : ''
  const [query, setQuery] = useState(urlQuery)

  useEffect(() => {
    if (location.pathname === '/search') {
      setQuery(urlQuery)
    }
  }, [location.pathname, urlQuery])

  const submitSearch = (value: string) => {
    const trimmed = value.trim()
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submitSearch(query)
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={toggleMobileNav}
          aria-label="Open navigation menu"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink transition hover:border-accent/50 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <Link to="/" className="shrink-0 lg:hidden" aria-label="ZOLO Home">
          <Logo wordmark={false} />
        </Link>

        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-muted transition hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => navigate(1)}
            aria-label="Go forward"
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-muted transition hover:text-ink"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} role="search" className="relative min-w-0 flex-1 max-w-xl">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              const nextValue = event.target.value
              setQuery(nextValue)
              if (location.pathname === '/search') {
                submitSearch(nextValue)
              }
            }}
            placeholder="Search songs, albums, artists, playlists..."
            aria-label="Global music search"
            className="h-10 w-full rounded-full border border-line bg-surface pr-9 pl-10 text-sm text-ink outline-none transition placeholder:text-muted focus:border-accent focus:bg-raised"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                if (location.pathname === '/search') {
                  navigate('/search')
                }
              }}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </form>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {user ? (
          <>
            <Link
              to="/settings"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-ink transition hover:border-accent/45"
            >
              <UserRound className="h-4 w-4 text-accent-soft" aria-hidden="true" />
              <span className="hidden sm:inline">{user.displayName}</span>
            </Link>
            <button
              type="button"
              aria-label="Log out"
              onClick={async () => {
                try {
                  await logout()
                } catch {
                  // Always clear in-memory session
                } finally {
                  clearSession()
                }
              }}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-muted transition hover:text-ink"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <Link
              to="/login"
              className="inline-flex h-9 items-center rounded-full border border-line px-3.5 text-xs font-medium text-ink transition hover:border-accent/50 hover:bg-white/5 sm:h-10 sm:px-4 sm:text-sm"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="hidden h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-white transition hover:bg-accent-deep sm:inline-flex"
            >
              Register
            </Link>
          </>
        )}
      </div>
    </header>
  )
}
