import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { AlertCircle, Play, RefreshCw, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchCatalogOverview, fetchSongsByGenre } from '@/api/catalog'
import { getErrorMessage } from '@/api/errors'
import { AlbumCard } from '@/components/catalog/AlbumCard'
import { ArtistCard } from '@/components/catalog/ArtistCard'
import { GenreCard } from '@/components/catalog/GenreCard'
import { PlaylistCard } from '@/components/catalog/PlaylistCard'
import { SongCard } from '@/components/catalog/SongCard'
import { Artwork } from '@/components/ui/Artwork'
import { Button, buttonClassName } from '@/components/ui/Button'
import { Section } from '@/components/ui/PageHeader'
import { getSongCardById } from '@/data/catalogSource'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import type { CatalogHomeResponse, SongCard as SongCardType } from '@/types/catalog'

export function HomePage() {
  const [overview, setOverview] = useState<CatalogHomeResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  const [selectedGenreId, setSelectedGenreId] = useState<string>('')
  const [genreTracks, setGenreTracks] = useState<SongCardType[]>([])
  const [genreLoading, setGenreLoading] = useState(false)
  const [genreError, setGenreError] = useState<string | null>(null)
  const [genreRetryTick, setGenreRetryTick] = useState(0)

  const history = useLibraryStore((state) => state.history)
  const queue = usePlayerStore((state) => state.queue)
  const currentIndex = usePlayerStore((state) => state.currentIndex)
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const selectTrack = usePlayerStore((state) => state.selectTrack)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const togglePlay = usePlayerStore((state) => state.togglePlay)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(null)

    void fetchCatalogOverview(controller.signal)
      .then((data) => {
        if (!active) {
          return
        }
        setOverview(data)
        setSelectedGenreId((prev) =>
          prev && data.genres.some((genre) => genre.id === prev) ? prev : (data.genres[0]?.id ?? ''),
        )
      })
      .catch((err: unknown) => {
        if (!active || axios.isCancel(err) || controller.signal.aborted) {
          return
        }
        setError(getErrorMessage(err))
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
  }, [retryTick])

  useEffect(() => {
    if (!selectedGenreId) {
      setGenreTracks([])
      setGenreError(null)
      setGenreLoading(false)
      return
    }

    const controller = new AbortController()
    let active = true
    setGenreLoading(true)
    setGenreError(null)

    void fetchSongsByGenre(selectedGenreId, 0, 12, controller.signal)
      .then((tracks) => {
        if (active) {
          setGenreTracks(tracks)
        }
      })
      .catch((err: unknown) => {
        if (!active || axios.isCancel(err) || controller.signal.aborted) {
          return
        }
        setGenreError(getErrorMessage(err))
      })
      .finally(() => {
        if (active) {
          setGenreLoading(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [selectedGenreId, genreRetryTick])

  const knownSongsById = useMemo(() => {
    const map = new Map<string, SongCardType>()
    if (overview) {
      for (const song of overview.trendingSongs) {
        map.set(song.id, song)
      }
      for (const playlist of overview.recommendedPlaylists) {
        for (const track of playlist.tracks ?? []) {
          map.set(track.id, track)
        }
      }
    }
    for (const track of genreTracks) {
      map.set(track.id, track)
    }
    return map
  }, [overview, genreTracks])

  // Deduplicate recently played song IDs while preserving most-recent order.
  const recentlyPlayed = useMemo(
    () =>
      history
        .reduce<SongCardType[]>((acc, entry) => {
          if (acc.some((item) => item.id === entry.songId)) {
            return acc
          }
          const resolved = knownSongsById.get(entry.songId) ?? getSongCardById(entry.songId)
          if (resolved) {
            acc.push(resolved)
          }
          return acc
        }, [])
        .slice(0, 6),
    [history, knownSongsById],
  )

  const trendingTracks = overview?.trendingSongs ?? []
  const newReleases = overview?.newReleases ?? []
  const featuredAlbums = overview?.featuredAlbums ?? []
  const popularArtists = overview?.popularArtists ?? []
  const recommendedPlaylists = overview?.recommendedPlaylists ?? []
  const genres = overview?.genres ?? []
  const counts = overview?.counts

  const isCatalogueEmpty =
    Boolean(overview) &&
    trendingTracks.length === 0 &&
    featuredAlbums.length === 0 &&
    popularArtists.length === 0 &&
    recommendedPlaylists.length === 0

  const continueTrack =
    queue[currentIndex] ??
    (recentlyPlayed[0] ? toPlayerTrack(recentlyPlayed[0]) : null) ??
    (trendingTracks[0] ? toPlayerTrack(trendingTracks[0]) : null)

  const handleContinueListening = () => {
    if (!continueTrack) {
      return
    }
    if (queue[currentIndex]?.id === continueTrack.id) {
      togglePlay()
      return
    }
    selectTrack(continueTrack, trendingTracks.map((t) => toPlayerTrack(t)), true)
  }

  return (
    <div className="page-enter space-y-10">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface/85 p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium tracking-[0.16em] text-accent-soft uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              ZOLO Music Platform
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl">
              Your Sound. Your World.
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted sm:text-base">
              Curated releases, multi-artist collaborations, and mood discovery powered by the ZOLO catalogue service.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                disabled={trendingTracks.length === 0}
                onClick={() =>
                  playQueue(
                    trendingTracks.map((track) => toPlayerTrack(track)),
                    0,
                    false,
                  )
                }
                className="gap-2"
              >
                <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
                Play Trending
              </Button>
              <Link to="/search" className={buttonClassName('ghost')}>
                Explore Catalogue
              </Link>
              <Link to="/library" className={buttonClassName('quiet')}>
                Your Library
              </Link>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-auto">
            {[
              { label: 'Tracks', value: counts ? counts.songCount : '—' },
              { label: 'Albums', value: counts ? counts.albumCount : '—' },
              { label: 'Artists', value: counts ? counts.artistCount : '—' },
              { label: 'Playlists', value: counts ? counts.playlistCount : '—' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-line bg-raised/80 px-4 py-3 text-center"
              >
                <dt className="text-[11px] tracking-[0.14em] text-muted uppercase">{stat.label}</dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-ink">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {continueTrack ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-canvas/70 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Artwork
                seed={continueTrack.coverSeed}
                artworkUrl={continueTrack.artworkUrl}
                className="h-12 w-12 rounded-xl"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-[0.16em] text-accent-soft uppercase">
                  Continue Listening
                </p>
                <p className="truncate text-sm font-medium text-ink">{continueTrack.title}</p>
                <p className="truncate text-xs text-muted">{continueTrack.artistName}</p>
              </div>
            </div>
            <Button variant="ghost" onClick={handleContinueListening} className="gap-2">
              <Play className="h-3.5 w-3.5 pl-0.5" aria-hidden="true" />
              {queue[currentIndex]?.id === continueTrack.id && isPlaying ? 'Pause' : 'Resume'}
            </Button>
          </div>
        ) : null}
      </section>

      {recentlyPlayed.length > 0 ? (
        <Section
          title="Recently Played"
          description="Your latest playback sessions across ZOLO."
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentlyPlayed.map((track) => (
              <SongCard key={track.id} song={track} contextQueue={recentlyPlayed} />
            ))}
          </div>
        </Section>
      ) : null}

      {loading && !overview ? (
        <div
          role="status"
          aria-live="polite"
          aria-label="Loading music catalogue"
          className="space-y-6"
        >
          <p className="text-xs font-medium tracking-[0.14em] text-accent-soft uppercase">
            Loading catalogue from ZOLO API...
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-2xl border border-line bg-surface/70"
              />
            ))}
          </div>
        </div>
      ) : error && !overview ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-danger/40 bg-danger/10 p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-ink">Unable to load catalogue</p>
              <p className="mt-1 text-xs text-muted">{error}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            onClick={() => setRetryTick((tick) => tick + 1)}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : isCatalogueEmpty ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="text-base font-medium text-ink">No published catalogue items yet.</p>
          <p className="mt-1 text-sm text-muted">
            Publish artists, albums, and tracks in ZOLO to display discovery shelves here.
          </p>
        </div>
      ) : (
        <>
          {trendingTracks.length > 0 ? (
            <Section
              title="Trending Songs"
              description="Most played published tracks across the ZOLO catalogue."
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {trendingTracks.slice(0, 6).map((track) => (
                  <SongCard key={track.id} song={track} contextQueue={trendingTracks} />
                ))}
              </div>
            </Section>
          ) : null}

          {newReleases.length > 0 ? (
            <Section title="New Releases" description="Latest albums and EPs sorted by release date.">
              <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
                {newReleases.map((album) => (
                  <AlbumCard key={album.id} album={album} />
                ))}
              </div>
            </Section>
          ) : null}

          {popularArtists.length > 0 ? (
            <Section title="Popular Artists" description="Creators featured across primary and collaborative credits.">
              <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
                {popularArtists.map((artist) => (
                  <ArtistCard key={artist.id} artist={artist} />
                ))}
              </div>
            </Section>
          ) : null}

          {featuredAlbums.length > 0 ? (
            <Section title="Featured Albums" description="Complete releases ready to play and queue.">
              <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
                {featuredAlbums.map((album) => (
                  <AlbumCard key={album.id} album={album} />
                ))}
              </div>
            </Section>
          ) : null}

          {recommendedPlaylists.length > 0 ? (
            <Section title="Recommended Playlists" description="Curated public sequences for different times of day.">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {recommendedPlaylists.map((playlist) => (
                  <PlaylistCard
                    key={playlist.id}
                    id={playlist.id}
                    title={playlist.title}
                    description={playlist.description}
                    songIds={playlist.songIds}
                    tracks={playlist.tracks}
                    artworkUrl={playlist.artworkUrl}
                    isPublic={playlist.isPublic}
                    badge="ZOLO"
                  />
                ))}
              </div>
            </Section>
          ) : null}

          {genres.length > 0 ? (
            <Section
              title="Explore by Genre"
              description="Dynamic mood & genre discovery shelves."
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {genres.map((genre) => (
                  <GenreCard
                    key={genre.id}
                    genre={genre}
                    selected={selectedGenreId === genre.id}
                    onSelect={setSelectedGenreId}
                  />
                ))}
              </div>

              {genreLoading ? (
                <p role="status" className="mt-4 text-xs text-accent-soft">
                  Loading genre tracks...
                </p>
              ) : genreError ? (
                <div
                  role="alert"
                  className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-xs text-danger"
                >
                  <span>{genreError}</span>
                  <Button
                    variant="ghost"
                    onClick={() => setGenreRetryTick((tick) => tick + 1)}
                    className="gap-1.5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry
                  </Button>
                </div>
              ) : genreTracks.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {genreTracks.map((track) => (
                    <SongCard key={track.id} song={track} contextQueue={genreTracks} />
                  ))}
                </div>
              ) : selectedGenreId ? (
                <p className="mt-4 text-xs text-muted">
                  No published tracks found for this genre yet.
                </p>
              ) : null}
            </Section>
          ) : null}
        </>
      )}
    </div>
  )
}
