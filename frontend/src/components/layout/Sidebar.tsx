import { useState, type FormEvent } from 'react'
import { ListMusic, Plus } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { ADMIN_NAV_ITEM, PRIMARY_NAV_ITEMS } from '@/components/layout/navLinks'
import { listPublicPlaylists } from '@/data/catalogSource'
import { cn } from '@/lib/cn'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'

export function Sidebar() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const playlists = useLibraryStore((state) => state.playlists)
  const createPlaylist = useLibraryStore((state) => state.createPlaylist)

  const [creating, setCreating] = useState(false)
  const [playlistName, setPlaylistName] = useState('')

  const publicPlaylists = listPublicPlaylists()

  const handleCreatePlaylist = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = playlistName.trim()
    if (!trimmed) {
      return
    }
    const created = createPlaylist(trimmed)
    setPlaylistName('')
    setCreating(false)
    navigate(`/playlist/${created.id}`)
  }

  return (
    <aside
      aria-label="Primary sidebar"
      className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex"
    >
      <div className="border-b border-line px-5 py-5">
        <Link to="/" className="inline-flex flex-col gap-1 focus-visible:rounded-lg">
          <Logo />
          <span className="text-[11px] tracking-[0.16em] text-muted uppercase">
            Your Sound. Your World.
          </span>
        </Link>
      </div>

      <nav aria-label="Main navigation" className="grid gap-1 px-3 py-4">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  isActive
                    ? 'border border-accent/35 bg-raised text-ink shadow-sm'
                    : 'border border-transparent text-muted hover:bg-white/5 hover:text-ink',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <div className="flex min-h-0 flex-1 flex-col border-t border-line px-3 py-4">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-xs font-semibold tracking-[0.18em] text-muted uppercase">
            Playlists
          </span>
          <button
            type="button"
            aria-label="Create playlist"
            onClick={() => setCreating((value) => !value)}
            className="grid h-7 w-7 place-items-center rounded-lg text-muted transition hover:bg-raised hover:text-ink"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {creating ? (
          <form onSubmit={handleCreatePlaylist} className="mb-3 grid gap-2 px-1">
            <input
              type="text"
              value={playlistName}
              onChange={(event) => setPlaylistName(event.target.value)}
              placeholder="Playlist name..."
              aria-label="New playlist name"
              className="h-9 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink outline-none placeholder:text-muted focus:border-accent"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-accent-deep"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreating(false)
                  setPlaylistName('')
                }}
                className="rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted transition hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
          {playlists.map((playlist) => (
            <NavLink
              key={playlist.id}
              to={`/playlist/${playlist.id}`}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition',
                  isActive
                    ? 'bg-raised text-ink'
                    : 'text-muted hover:bg-white/5 hover:text-ink',
                )
              }
            >
              <ListMusic className="h-3.5 w-3.5 shrink-0 text-accent-soft" aria-hidden="true" />
              <span className="truncate">{playlist.name}</span>
            </NavLink>
          ))}

          {publicPlaylists.map((playlist) => (
            <NavLink
              key={playlist.id}
              to={`/playlist/${playlist.id}`}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition',
                  isActive
                    ? 'bg-raised font-medium text-ink'
                    : 'text-muted hover:bg-white/5 hover:text-ink',
                )
              }
            >
              <span className="truncate">{playlist.title}</span>
              <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-muted">
                ZOLO
              </span>
            </NavLink>
          ))}
        </div>
      </div>

      <div className="border-t border-line p-3">
        <NavLink
          to={ADMIN_NAV_ITEM.to}
          className={({ isActive }) =>
            cn(
              'mb-2 flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition',
              isActive
                ? 'border border-accent/35 bg-raised text-ink'
                : 'text-muted hover:bg-white/5 hover:text-ink',
            )
          }
        >
          <ADMIN_NAV_ITEM.icon className="h-4 w-4 text-accent-soft" aria-hidden="true" />
          <span>{ADMIN_NAV_ITEM.label}</span>
        </NavLink>

        <div className="rounded-xl border border-line bg-canvas/70 p-3">
          {user ? (
            <div className="text-xs">
              <p className="truncate font-medium text-ink">{user.displayName}</p>
              <p className="truncate text-muted">@{user.username}</p>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted">Guest session</span>
              <Link to="/login" className="font-medium text-accent-soft hover:underline">
                Sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
