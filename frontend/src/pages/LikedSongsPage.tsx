import { useEffect, useState } from 'react'
import { AlertCircle, Heart, Play, RefreshCw, Shuffle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SongRow } from '@/components/catalog/SongRow'
import { Button, buttonClassName } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { toPlayerTrack } from '@/player/mapTrack'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

export function LikedSongsPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const likedSongs = useLibraryStore((state) => state.likedSongs)
  const likesLoading = useLibraryStore((state) => state.likesLoading)
  const likesLoaded = useLibraryStore((state) => state.likesLoaded)
  const likesError = useLibraryStore((state) => state.likesError)
  const loadLikedSongs = useLibraryStore((state) => state.loadLikedSongs)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const [filter, setFilter] = useState('')

  useEffect(() => {
    if (isAuthenticated && !likesLoaded && !likesLoading && !likesError) {
      void loadLikedSongs()
    }
  }, [isAuthenticated, likesLoaded, likesLoading, likesError, loadLikedSongs])

  const visibleSongs = filter.trim()
    ? likedSongs.filter((song) => {
        const q = filter.trim().toLowerCase()
        return song.title.toLowerCase().includes(q) || song.artistName.toLowerCase().includes(q)
      })
    : likedSongs

  const mappedTracks = visibleSongs.map((song) => toPlayerTrack(song))

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Library"
        title="Liked Songs"
        description={
          isAuthenticated
            ? `${likedSongs.length} liked track(s) in your ZOLO collection.`
            : 'Sign in to access and manage your saved ZOLO favorites.'
        }
        action={
          isAuthenticated && likedSongs.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => playQueue(mappedTracks, 0, false)} className="gap-2">
                <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
                Play All
              </Button>
              <Button variant="ghost" onClick={() => playQueue(mappedTracks, 0, true)} className="gap-2">
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                Shuffle
              </Button>
            </div>
          ) : undefined
        }
      />

      {!isAuthenticated ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <Heart className="mx-auto h-8 w-8 text-accent-soft" aria-hidden="true" />
          <p className="mt-3 text-base font-medium text-ink">Sign in to view Liked Songs</p>
          <p className="mt-1 text-sm text-muted">
            Your favorites are synced securely to your ZOLO account.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/login" state={{ from: '/liked' }} className={buttonClassName('primary')}>
              Sign in
            </Link>
            <Link to="/" className={buttonClassName('ghost')}>
              Discover Music
            </Link>
          </div>
        </div>
      ) : likesLoading && likedSongs.length === 0 ? (
        <div role="status" aria-label="Loading liked songs" className="space-y-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-14 animate-pulse rounded-xl border border-line bg-surface/60"
            />
          ))}
        </div>
      ) : likesError && likedSongs.length === 0 ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-danger/40 bg-danger/10 p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-ink">Unable to load liked songs</p>
              <p className="mt-1 text-xs text-muted">{likesError}</p>
            </div>
          </div>
          <Button variant="ghost" onClick={() => void loadLikedSongs()} className="gap-2">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : likedSongs.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <Heart className="mx-auto h-8 w-8 text-accent-soft" aria-hidden="true" />
          <p className="mt-3 text-base font-medium text-ink">No liked songs yet</p>
          <p className="mt-1 text-sm text-muted">
            Click the heart icon on any song card or in the player to add it here.
          </p>
          <Link to="/" className={buttonClassName('ghost', 'mt-5')}>
            Discover Music
          </Link>
        </div>
      ) : (
        <>
          <input
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter liked songs..."
            aria-label="Filter liked songs"
            className="h-10 w-full max-w-sm rounded-xl border border-line bg-surface px-3.5 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
          />

          {visibleSongs.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
              No liked songs matched "{filter}".
            </div>
          ) : (
            <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {visibleSongs.map((song, idx) => (
                <SongRow key={song.id} song={song} index={idx + 1} contextQueue={visibleSongs} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
