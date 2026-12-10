import { useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '@/api/errors'
import { Button, buttonClassName } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'

export function CreatePlaylistModal() {
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const open = useUiStore((state) => state.createPlaylistModalOpen)
  const setOpen = useUiStore((state) => state.setCreatePlaylistModalOpen)
  const createPlaylist = useLibraryStore((state) => state.createPlaylist)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isPublic, setIsPublic] = useState(false)
  const [submitting, setSubmitting] = useState(false)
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

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) {
      setError('Playlist name must be at least 2 characters.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const created = await createPlaylist(name, description, isPublic)
      setName('')
      setDescription('')
      setIsPublic(false)
      setError(null)
      setOpen(false)
      navigate(`/playlist/${created.id}`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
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

        {!isAuthenticated ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-muted">
              Sign in to create and save playlists to your ZOLO library.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Link
                to="/login"
                onClick={() => setOpen(false)}
                className={buttonClassName('primary')}
              >
                Sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 grid gap-4">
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
              <Button variant="ghost" onClick={() => setOpen(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Playlist'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
