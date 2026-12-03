import { useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'

export function CreatePlaylistModal() {
  const navigate = useNavigate()
  const open = useUiStore((state) => state.createPlaylistModalOpen)
  const setOpen = useUiStore((state) => state.setCreatePlaylistModalOpen)
  const createPlaylist = useLibraryStore((state) => state.createPlaylist)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isPublic, setIsPublic] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOpen])

  if (!open) {
    return null
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) {
      setError('Playlist name must be at least 2 characters.')
      return
    }
    const created = createPlaylist(name, description, isPublic)
    setName('')
    setDescription('')
    setIsPublic(false)
    setError(null)
    setOpen(false)
    navigate(`/playlist/${created.id}`)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create playlist"
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">Create Playlist</h2>
          <button
            type="button"
            aria-label="Close create playlist dialog"
            onClick={() => setOpen(false)}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid gap-4">
          <TextField
            label="Playlist Name"
            name="playlistName"
            placeholder="Midnight Synth Sessions"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (error) {
                setError(null)
              }
            }}
            error={error ?? undefined}
            autoFocus
          />

          <div className="grid gap-2">
            <label htmlFor="playlist-description" className="text-sm text-ink">
              Description
            </label>
            <textarea
              id="playlist-description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional notes about the mood or sequence..."
              className="w-full rounded-xl border border-line bg-canvas p-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
            />
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/70 px-4 py-3 text-sm">
            <div>
              <p className="font-medium text-ink">Public playlist</p>
              <p className="text-xs text-muted">Allow other ZOLO listeners to discover it.</p>
            </div>
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
              className="h-4 w-4 accent-[#8B5CF6]"
            />
          </label>

          <div className="mt-2 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Playlist</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
