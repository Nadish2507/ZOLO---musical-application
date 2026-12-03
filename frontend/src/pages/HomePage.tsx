import { useState } from 'react'
import { Play, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AlbumCard } from '@/components/catalog/AlbumCard'
import { ArtistCard } from '@/components/catalog/ArtistCard'
import { GenreCard } from '@/components/catalog/GenreCard'
import { PlaylistCard } from '@/components/catalog/PlaylistCard'
import { SongCard } from '@/components/catalog/SongCard'
import { Artwork } from '@/components/ui/Artwork'
import { Button, buttonClassName } from '@/components/ui/Button'
import { Section } from '@/components/ui/PageHeader'
import {
  catalogueCounts,
  getSongCardById,
  listAlbums,
  listAlbumsByRelease,
  listArtists,
  listGenres,
  listPublicPlaylists,
  listSongsByGenre,
  PREVIEW_CATALOGUE_NOTE,
  spotlightSongs,
} from '@/data/catalogSource'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

export function HomePage() {
  const counts = catalogueCounts()
  const featuredAlbums = listAlbums()
  const newReleases = listAlbumsByRelease()
  const popularArtists = listArtists()
  const genres = listGenres()
  const recommendedPlaylists = listPublicPlaylists()
  const trendingTracks = spotlightSongs()

  const [selectedGenreId, setSelectedGenreId] = useState<string>(genres[0]?.id ?? '')
  const genreTracks = selectedGenreId ? listSongsByGenre(selectedGenreId) : []

  const history = useLibraryStore((state) => state.history)
  const queue = usePlayerStore((state) => state.queue)
  const currentIndex = usePlayerStore((state) => state.currentIndex)
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const selectTrack = usePlayerStore((state) => state.selectTrack)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const togglePlay = usePlayerStore((state) => state.togglePlay)

  // Deduplicate recently played song IDs while preserving most-recent order.
  const recentlyPlayed = history.reduce<NonNullable<ReturnType<typeof getSongCardById>>[]>(
    (acc, entry) => {
      if (acc.some((item) => item.id === entry.songId)) {
        return acc
      }
      const song = getSongCardById(entry.songId)
      if (song) {
        acc.push(song)
      }
      return acc
    },
    [],
  ).slice(0, 6)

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
              {PREVIEW_CATALOGUE_NOTE}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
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
              { label: 'Tracks', value: counts.songs },
              { label: 'Albums', value: counts.albums },
              { label: 'Artists', value: counts.artists },
              { label: 'Playlists', value: counts.playlists },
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
              <Artwork seed={continueTrack.coverSeed} className="h-12 w-12 rounded-xl" />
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

      <Section
        title="Trending Songs"
        description="Spotlight tracks from the preview catalogue (plays clearly labelled demo test tones)."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {trendingTracks.slice(0, 6).map((track) => (
            <SongCard key={track.id} song={track} contextQueue={trendingTracks} />
          ))}
        </div>
      </Section>

      <Section title="New Releases" description="Latest albums and EPs sorted by release year.">
        <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
          {newReleases.map((album) => (
            <AlbumCard key={album.id} album={album} />
          ))}
        </div>
      </Section>

      <Section title="Popular Artists" description="Creators featured across primary and collaborative credits.">
        <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
          {popularArtists.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} />
          ))}
        </div>
      </Section>

      <Section title="Featured Albums" description="Complete releases ready to stream and queue.">
        <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
          {featuredAlbums.map((album) => (
            <AlbumCard key={album.id} album={album} />
          ))}
        </div>
      </Section>

      <Section title="Recommended Playlists" description="Curated sequences for different times of day.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {recommendedPlaylists.map((playlist) => (
            <PlaylistCard
              key={playlist.id}
              id={playlist.id}
              title={playlist.title}
              description={playlist.description}
              songIds={playlist.songIds}
              isPublic={playlist.isPublic}
              badge="ZOLO"
            />
          ))}
        </div>
      </Section>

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

        {genreTracks.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {genreTracks.map((track) => (
              <SongCard key={track.id} song={track} contextQueue={genreTracks} />
            ))}
          </div>
        ) : null}
      </Section>
    </div>
  )
}
