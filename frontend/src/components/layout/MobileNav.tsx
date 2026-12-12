import { memo, useEffect } from 'react'
import { ListMusic, LogOut, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { ADMIN_NAV_ITEM, MOBILE_BAR_ITEMS, PRIMARY_NAV_ITEMS } from '@/components/layout/navLinks'
import { cn } from '@/lib/cn'
import { hasAdminRole, useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'

export const MobileNav = memo(function MobileNav() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const isAdmin = isAuthenticated && hasAdminRole(user)
  const logout = useAuthStore((state) => state.logout)
  const mobileNavOpen = useUiStore((state) => state.mobileNavOpen)
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen)
  const playlists = useLibraryStore((state) => state.playlists)

  useEffect(() => {
    if (!mobileNavOpen) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileNavOpen, setMobileNavOpen])

  const closeDrawer = () => setMobileNavOpen(false)

  return (
    <>
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={closeDrawer}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          <div className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-line bg-surface p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <Link to="/" onClick={closeDrawer}>
                <Logo />
              </Link>
              <button
                type="button"
                aria-label="Close menu"
                onClick={closeDrawer}
                className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile drawer links" className="mt-4 grid gap-1">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={closeDrawer}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                        isActive ? 'bg-raised text-ink' : 'text-muted hover:bg-white/5 hover:text-ink',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 text-accent-soft" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}

              {isAdmin ? (
                <NavLink
                  to={ADMIN_NAV_ITEM.to}
                  onClick={closeDrawer}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                      isActive
                        ? 'border border-accent/35 bg-raised text-ink shadow-sm'
                        : 'border border-transparent text-muted hover:bg-white/5 hover:text-ink',
                    )
                  }
                >
                  <ADMIN_NAV_ITEM.icon className="h-4 w-4 text-accent-soft" aria-hidden="true" />
                  <span>{ADMIN_NAV_ITEM.label}</span>
                </NavLink>
              ) : null}
            </nav>

            {playlists.length > 0 ? (
              <div className="mt-5 flex-1 overflow-y-auto border-t border-line pt-4">
                <p className="mb-2 px-2 text-xs font-semibold tracking-[0.16em] text-muted uppercase">
                  Your Playlists
                </p>
                <div className="grid gap-1">
                  {playlists.map((playlist) => (
                    <NavLink
                      key={playlist.id}
                      to={`/playlist/${playlist.id}`}
                      onClick={closeDrawer}
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-muted hover:bg-white/5 hover:text-ink"
                    >
                      <ListMusic className="h-3.5 w-3.5 text-accent-soft" aria-hidden="true" />
                      <span className="truncate">{playlist.name}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1" />
            )}

            <div className="border-t border-line pt-4">
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to="/settings"
                    onClick={closeDrawer}
                    className="min-w-0 flex-1 text-xs"
                  >
                    <p className="truncate font-medium text-ink">{user.displayName}</p>
                    <p className="truncate text-muted">@{user.username}</p>
                  </Link>
                  <button
                    type="button"
                    aria-label="Log out"
                    onClick={async () => {
                      closeDrawer()
                      await logout()
                      navigate('/login', { replace: true })
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-ink hover:border-accent/50"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Log out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={closeDrawer}
                    className="flex h-10 items-center justify-center rounded-full border border-line text-xs font-medium text-ink"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeDrawer}
                    className="flex h-10 items-center justify-center rounded-full bg-accent text-xs font-medium text-white"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <nav
        aria-label="Mobile bottom navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid h-14 grid-cols-5 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
      >
        {MOBILE_BAR_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition',
                  isActive ? 'text-accent-soft' : 'text-muted hover:text-ink',
                )
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label.split(' ')[0]}</span>
            </NavLink>
          )
        })}
      </nav>
    </>
  )
})
