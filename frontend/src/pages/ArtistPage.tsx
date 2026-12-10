import { useEffect, useState } from 'react'
import axios from 'axios'
import { AlertCircle, BadgeCheck, ListPlus, Play, RefreshCw, Shuffle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { fetchArtistDetail } from '@/api/catalog'
import { getErrorMessage } from '@/api/errors'
import { AlbumCard } from '@/components/catalog/AlbumCard'
import { ArtistCard } from '@/components/catalog/ArtistCard'
import { SongRow } from '@/components/catalog/SongRow'
import { Artwork } from '@/components/ui/Artwork'
import { Button, buttonClassName } from '@/components/ui/Button'
import { Section } from '@/components/ui/PageHeader'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import type { ArtistDetailResponse } from '@/types/catalog'

export function ArtistPage() {
  const { id = '' } = useParams()
  const [artistData, setArtistData] = useState<ArtistDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  const followedArtistIds = useLibraryStore((state) => state.followedArtistIds)
  const toggleFollowArtist = useLibraryStore((state) => state.toggleFollowArtist)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const addToQueue = usePlayerStore((state) => state.addToQueue)

  useEffect(() => {
    if (!id.trim()) {
      setArtistData(null)
      setNotFound(true)
      setLoading(false)
      return
    }

    const controller = new AbortController()
    let active = true
    setLoading(true)
    setNotFound(false)
    setError(null)
    setArtistData(null)

    void fetchArtistDetail(id, controller.signal)
      .then((data) => {
        if (active) {
          setArtistData(data)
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
        aria-label="Loading artist details"
        className="page-enter space-y-6"
      >
        <div className="h-48 animate-pulse rounded-3xl border border-line bg-surface/80" />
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
        <h1 className="font-display text-2xl font-semibold text-ink">Artist not found</h1>
        <p className="mt-2 text-sm text-muted">No published artist matched identifier "{id}".</p>
        <Link to="/" className={buttonClassName('ghost', 'mt-5')}>
          Back to Home
        </Link>
      </div>
    )
  }

  if (error || !artistData) {
    return (
      <div
        role="alert"
        className="page-enter flex flex-col items-start justify-between gap-4 rounded-2xl border border-danger/40 bg-danger/10 p-6 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          <div>
            <h1 className="font-display text-lg font-semibold text-ink">
              Unable to load artist
            </h1>
            <p className="mt-1 text-xs text-muted">{error ?? 'Unexpected error loading artist.'}</p>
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

  const isFollowing = followedArtistIds.includes(artistData.artist.id)
  const mappedTracks = artistData.tracks.map((track) => toPlayerTrack(track))

  const handleQueuePopular = () => {
    for (const track of mappedTracks) {
      addToQueue(track)
    }
  }

  return (
    <div className="page-enter">
      <div className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-center">
        <Artwork
          seed={artistData.artist.id}
          artworkUrl={artistData.artist.artworkUrl}
          rounded="rounded-full"
          className="h-32 w-32 sm:h-40 sm:w-40"
        />
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.2em] text-accent-soft uppercase">
            {artistData.artist.verified ? (
              <>
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                Verified Artist
              </>
            ) : (
              'Artist'
            )}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">
            {artistData.artist.name}
          </h1>
          {artistData.artist.bio ? (
            <p className="mt-2 max-w-2xl text-sm text-muted">{artistData.artist.bio}</p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              disabled={mappedTracks.length === 0}
              onClick={() => playQueue(mappedTracks, 0, false)}
              className="gap-2"
            >
              <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
              Play Top Tracks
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
              onClick={handleQueuePopular}
              className="gap-2"
            >
              <ListPlus className="h-4 w-4" aria-hidden="true" />
              Add to Queue
            </Button>
            <Button
              variant={isFollowing ? 'quiet' : 'ghost'}
              onClick={() => toggleFollowArtist(artistData.artist.id)}
            >
              {isFollowing ? 'Following' : 'Follow Artist'}
            </Button>
          </div>
        </div>
      </div>

      <Section title="Popular Songs">
        {artistData.tracks.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            No published songs for this artist yet.
          </div>
        ) : (
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {artistData.tracks.map((track, idx) => (
              <SongRow key={track.id} song={track} index={idx + 1} contextQueue={artistData.tracks} />
            ))}
          </div>
        )}
      </Section>

      {artistData.albums.length > 0 ? (
        <Section title="Albums">
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {artistData.albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </Section>
      ) : null}

      {artistData.related.length > 0 ? (
        <Section title="Related Artists">
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {artistData.related.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  )
}
