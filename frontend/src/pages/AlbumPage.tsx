import { useEffect, useState } from 'react'
import axios from 'axios'
import { AlertCircle, Bookmark, Check, ListPlus, Play, RefreshCw, Shuffle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { fetchAlbumDetail } from '@/api/catalog'
import { getErrorMessage } from '@/api/errors'
import { SongRow } from '@/components/catalog/SongRow'
import { Artwork } from '@/components/ui/Artwork'
import { Button, buttonClassName } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import { formatTime } from '@/lib/format'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import type { AlbumDetailResponse } from '@/types/catalog'

export function AlbumPage() {
  const { id = '' } = useParams()
  const [albumData, setAlbumData] = useState<AlbumDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  const playQueue = usePlayerStore((state) => state.playQueue)
  const addToQueue = usePlayerStore((state) => state.addToQueue)

  const savedAlbumIds = useLibraryStore((state) => state.savedAlbumIds)
  const toggleSaveAlbum = useLibraryStore((state) => state.toggleSaveAlbum)

  useEffect(() => {
    if (!id.trim()) {
      setAlbumData(null)
      setNotFound(true)
      setLoading(false)
      return
    }

    const controller = new AbortController()
    let active = true
    setLoading(true)
    setNotFound(false)
    setError(null)
    setAlbumData(null)

    void fetchAlbumDetail(id, controller.signal)
      .then((data) => {
        if (active) {
          setAlbumData(data)
        }
      })
      .catch((err: unknown) => {
        if (!active || axios.isCancel(err) || controller.signal.aborted) {
          return
        }
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setNotFound(true)
        } else {
          setError(getErrorMessage(err))
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [id, retryTick])

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading album details"
        className="page-enter space-y-6"
      >
        <div className="h-56 animate-pulse rounded-3xl border border-line bg-surface/80" />
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-14 animate-pulse rounded-xl border border-line bg-surface/60"
            />
          ))}
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="page-enter rounded-2xl border border-line bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">Album not found</h1>
        <p className="mt-2 text-sm text-muted">No published album matched identifier "{id}".</p>
        <Link to="/" className={buttonClassName('ghost', 'mt-5')}>
          Back to Home
        </Link>
      </div>
    )
  }

  if (error || !albumData) {
    return (
      <div
        role="alert"
        className="page-enter flex flex-col items-start justify-between gap-4 rounded-2xl border border-danger/40 bg-danger/10 p-6 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          <div>
            <h1 className="font-display text-lg font-semibold text-ink">
              Unable to load album
            </h1>
            <p className="mt-1 text-xs text-muted">{error ?? 'Unexpected error loading album.'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={() => setRetryTick((tick) => tick + 1)}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
          <Link to="/" className={buttonClassName('quiet')}>
            Home
          </Link>
        </div>
      </div>
    )
  }

  const orderedTracks = [...albumData.tracks].sort(
    (a, b) => (a.trackNumber ?? Number.MAX_SAFE_INTEGER) - (b.trackNumber ?? Number.MAX_SAFE_INTEGER),
  )
  const mappedTracks = orderedTracks.map((track) => toPlayerTrack(track))
  const totalSeconds = orderedTracks.reduce((sum, track) => sum + track.durationSeconds, 0)
  const isSaved = savedAlbumIds.includes(albumData.album.id)
  const releaseLabel =
    albumData.album.releaseDate ??
    (albumData.album.releaseYear ? String(albumData.album.releaseYear) : 'Unscheduled')
  const artistLinkId = albumData.artist?.id ?? albumData.album.artistId
  const artistLabel = albumData.artist?.name ?? albumData.album.artistName

  const handleQueueAlbum = () => {
    for (const track of mappedTracks) {
      addToQueue(track)
    }
  }

  return (
    <div className="page-enter">
      <div className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-end">
        <Artwork
          seed={albumData.album.id}
          artworkUrl={albumData.album.artworkUrl}
          className="h-40 w-40 rounded-2xl sm:h-48 sm:w-48"
        />
        <div className="min-w-0 flex-1">
          <PageHeader
            eyebrow={`${albumData.album.albumType} · ${releaseLabel} · ${albumData.tracks.length} tracks · ${formatTime(totalSeconds)}`}
            title={albumData.album.title}
            description={albumData.album.description}
          />
          <div className="flex flex-wrap items-center gap-3">
            {artistLinkId && artistLabel ? (
              <Link
                to={`/artist/${artistLinkId}`}
                className="text-sm font-medium text-accent-soft hover:underline"
              >
                {artistLabel}
              </Link>
            ) : artistLabel ? (
              <span className="text-sm font-medium text-accent-soft">{artistLabel}</span>
            ) : null}
            <Button
              disabled={mappedTracks.length === 0}
              onClick={() => playQueue(mappedTracks, 0, false)}
              className="gap-2"
            >
              <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
              Play Album
            </Button>
            <Button
              variant="ghost"
              disabled={mappedTracks.length === 0}
              onClick={() => playQueue(mappedTracks, 0, true)}
              className="gap-2"
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              Shuffle
            </Button>
            <Button
              variant="ghost"
              disabled={mappedTracks.length === 0}
              onClick={handleQueueAlbum}
              className="gap-2"
            >
              <ListPlus className="h-4 w-4" aria-hidden="true" />
              Queue Album
            </Button>
            <Button
              variant={isSaved ? 'quiet' : 'ghost'}
              onClick={() => toggleSaveAlbum(albumData.album.id)}
              className="gap-2"
            >
              {isSaved ? (
                <>
                  <Check className="h-4 w-4 text-accent-soft" aria-hidden="true" />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  Save Album
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <Section title="Tracklist">
        {orderedTracks.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            No published tracks are available on this album yet.
          </div>
        ) : (
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {orderedTracks.map((track, idx) => (
              <SongRow
                key={track.id}
                song={track}
                index={track.trackNumber ?? idx + 1}
                contextQueue={orderedTracks}
                showArtwork={false}
              />
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}
