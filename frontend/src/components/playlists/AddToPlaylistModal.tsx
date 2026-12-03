import { useEffect, useState, type FormEvent } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { getSongCardById } from '@/data/catalogSource'
import { cn } from '@/lib/cn'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'

export function AddToPlaylistModal() {
  const songId = useUiStore((state) => state.addToPlaylistSongId)
  const openAddToPlaylistModal = useUiStore((state) => state.openAddToPlaylistModal)

  const playlists = useLibraryStore((state) => state.playlists)
  const createPlaylist = useLibraryStore((state) => state.createPlaylist)
  const addSongToPlaylist = useLibraryStore((state) => state.addSongToPlaylist)
  const removeSongFromPlaylist = useLibraryStore((state) => state.removeSongFromPlaylist)

  const [newName, setNewName] = useState('')

  useEffect(() => {
    if (!songId) {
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

  if (!songId) {
    return null
  }

  const song = getSongCardById(songId)

  const handleQuickCreate = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) {
      return
    }
    const created = createPlaylist(trimmed)
    addSongToPlaylist(created.id, songId)
    setNewName('')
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
            {song ? (
              <p className="mt-0.5 text-xs text-muted">
                {song.title} · {song.artistName}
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

        <form onSubmit={handleQuickCreate} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="New playlist name..."
            aria-label="Quick create playlist name"
            className="h-10 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
          />
          <Button type="submit" className="h-10 gap-1.5 px-4">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </Button>
        </form>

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
                  onClick={() =>
                    included
                      ? removeSongFromPlaylist(playlist.id, songId)
                      : addSongToPlaylist(playlist.id, songId)
                  }
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition',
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
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
