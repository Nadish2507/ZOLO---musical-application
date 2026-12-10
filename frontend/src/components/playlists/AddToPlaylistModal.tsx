import { useEffect, useState, type FormEvent } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchSongById } from '@/api/catalog'
import { getErrorMessage } from '@/api/errors'
import { Button, buttonClassName } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

export function AddToPlaylistModal() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const songId = useUiStore((state) => state.addToPlaylistSongId)
  const openAddToPlaylistModal = useUiStore((state) => state.openAddToPlaylistModal)

  const playlists = useLibraryStore((state) => state.playlists)
  const playlistsLoaded = useLibraryStore((state) => state.playlistsLoaded)
  const likedSongs = useLibraryStore((state) => state.likedSongs)
  const loadUserPlaylists = useLibraryStore((state) => state.loadUserPlaylists)
  const createPlaylist = useLibraryStore((state) => state.createPlaylist)
  const addSongToPlaylist = useLibraryStore((state) => state.addSongToPlaylist)
  const removeSongFromPlaylist = useLibraryStore((state) => state.removeSongFromPlaylist)

  const playerTrack = usePlayerStore((state) =>
    songId ? state.queue.find((item) => item.id === songId) : undefined,
  )

  const [newName, setNewName] = useState('')
  const [songLabel, setSongLabel] = useState<{ title: string; artistName: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!songId) {
      setSongLabel(null)
      setError(null)
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        openAddToPlaylistModal(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [songId, openAddToPlaylistModal])

  useEffect(() => {
    if (!songId) {
      return
    }
    if (isAuthenticated && !playlistsLoaded) {
      void loadUserPlaylists()
    }
    if (playerTrack) {
      setSongLabel({ title: playerTrack.title, artistName: playerTrack.artistName })
      return
    }
    const likedMatch = likedSongs.find((item) => item.id === songId)
    if (likedMatch) {
      setSongLabel({ title: likedMatch.title, artistName: likedMatch.artistName })
      return
    }
    const playlistMatch = playlists
      .flatMap((pl) => pl.tracks ?? [])
      .find((item) => item.id === songId)
    if (playlistMatch) {
      setSongLabel({ title: playlistMatch.title, artistName: playlistMatch.artistName })
      return
    }
    let active = true
    void fetchSongById(songId)
      .then((song) => {
        if (active && song?.title) {
          setSongLabel({ title: song.title, artistName: song.artistName })
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [songId, isAuthenticated, playlistsLoaded, loadUserPlaylists, playerTrack, likedSongs, playlists])

  if (!songId) {
    return null
  }

  const handleQuickCreate = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = newName.trim()
    if (trimmed.length < 2) {
      setError('Playlist name must be at least 2 characters.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const created = await createPlaylist(trimmed)
      await addSongToPlaylist(created.id, songId)
      setNewName('')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const handleToggleMembership = async (playlistId: string, included: boolean) => {
    setBusy(true)
    setError(null)
    try {
      if (included) {
        await removeSongFromPlaylist(playlistId, songId)
      } else {
        await addSongToPlaylist(playlistId, songId)
      }
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add to playlist"
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Add to Playlist</h2>
            {songLabel ? (
              <p className="mt-0.5 text-xs text-muted">
                {songLabel.title} · {songLabel.artistName}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close add to playlist dialog"
            onClick={() => openAddToPlaylistModal(null)}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!isAuthenticated ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-muted">
              Sign in to create playlists and save tracks to your ZOLO library.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => openAddToPlaylistModal(null)}>
                Cancel
              </Button>
              <Link
                to="/login"
                onClick={() => openAddToPlaylistModal(null)}
                className={buttonClassName('primary')}
              >
                Sign in
              </Link>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={(event) => void handleQuickCreate(event)} className="mt-4 flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(event) => {
                  setNewName(event.target.value)
                  if (error) setError(null)
                }}
                placeholder="New playlist name..."
                aria-label="Quick create playlist name"
                className="h-10 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
              />
              <Button type="submit" disabled={busy} className="h-10 gap-1.5 px-4">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </Button>
            </form>

            {error ? (
              <p role="alert" className="mt-2 text-xs text-danger">
                {error}
              </p>
            ) : null}

            <div className="mt-4 max-h-60 space-y-1.5 overflow-y-auto">
              {playlists.length === 0 ? (
                <p className="rounded-xl border border-line bg-canvas/50 p-4 text-center text-xs text-muted">
                  No custom playlists yet. Create one above to add this track.
                </p>
              ) : (
                playlists.map((playlist) => {
                  const included = playlist.songIds.includes(songId)
                  return (
                    <button
                      key={playlist.id}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleMembership(playlist.id, included)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition disabled:opacity-60',
                        included
                          ? 'border-accent/50 bg-accent/15 text-ink'
                          : 'border-line bg-canvas/50 text-muted hover:bg-raised hover:text-ink',
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{playlist.name}</p>
                        <p className="text-[11px] text-muted">{playlist.songIds.length} track(s)</p>
                      </div>
                      {included ? (
                        <Check className="h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
                      ) : (
                        <Plus className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
