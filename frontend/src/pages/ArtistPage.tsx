import { BadgeCheck, ListPlus, Play, Shuffle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { AlbumCard } from '@/components/catalog/AlbumCard'
import { ArtistCard } from '@/components/catalog/ArtistCard'
import { SongRow } from '@/components/catalog/SongRow'
import { Artwork } from '@/components/ui/Artwork'
import { Button } from '@/components/ui/Button'
import { Section } from '@/components/ui/PageHeader'
import { getArtistPage } from '@/data/catalogSource'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

export function ArtistPage() {
  const { id = '' } = useParams()
  const artistData = getArtistPage(id)
  const followedArtistIds = useLibraryStore((state) => state.followedArtistIds)
  const toggleFollowArtist = useLibraryStore((state) => state.toggleFollowArtist)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const addToQueue = usePlayerStore((state) => state.addToQueue)

  if (!artistData) {
    return (
      <div className="page-enter rounded-2xl border border-line bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">Artist not found</h1>
        <p className="mt-2 text-sm text-muted">No artist matched identifier "{id}".</p>
        <Link to="/" className="mt-5 inline-block">
          <Button variant="ghost">Back to Home</Button>
        </Link>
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
        <Artwork seed={artistData.artist.id} rounded="rounded-full" className="h-32 w-32 sm:h-40 sm:w-40" />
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
          <p className="mt-2 max-w-2xl text-sm text-muted">{artistData.artist.bio}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => playQueue(mappedTracks, 0, false)} className="gap-2">
              <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
              Play Top Tracks
            </Button>
            <Button variant="ghost" onClick={() => playQueue(mappedTracks, 0, true)} className="gap-2">
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              Shuffle
            </Button>
            <Button variant="ghost" onClick={handleQueuePopular} className="gap-2">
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
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {artistData.tracks.map((track, idx) => (
            <SongRow key={track.id} song={track} index={idx + 1} contextQueue={artistData.tracks} />
          ))}
        </div>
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
