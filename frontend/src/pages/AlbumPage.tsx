import { Bookmark, Check, ListPlus, Play, Shuffle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { SongRow } from '@/components/catalog/SongRow'
import { Artwork } from '@/components/ui/Artwork'
import { Button } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import { getAlbumPage } from '@/data/catalogSource'
import { formatTime } from '@/lib/format'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

export function AlbumPage() {
  const { id = '' } = useParams()
  const albumData = getAlbumPage(id)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const addToQueue = usePlayerStore((state) => state.addToQueue)

  const savedAlbumIds = useLibraryStore((state) => state.savedAlbumIds)
  const toggleSaveAlbum = useLibraryStore((state) => state.toggleSaveAlbum)

  if (!albumData) {
    return (
      <div className="page-enter rounded-2xl border border-line bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">Album not found</h1>
        <p className="mt-2 text-sm text-muted">No album matched identifier "{id}".</p>
        <Link to="/" className="mt-5 inline-block">
          <Button variant="ghost">Back to Home</Button>
        </Link>
      </div>
    )
  }

  const mappedTracks = albumData.tracks.map((track) => toPlayerTrack(track))
  const totalSeconds = albumData.tracks.reduce((sum, track) => sum + track.durationSeconds, 0)
  const isSaved = savedAlbumIds.includes(albumData.album.id)

  const handleQueueAlbum = () => {
    for (const track of mappedTracks) {
      addToQueue(track)
    }
  }

  return (
    <div className="page-enter">
      <div className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-end">
        <Artwork seed={albumData.album.id} className="h-40 w-40 rounded-2xl sm:h-48 sm:w-48" />
        <div className="min-w-0 flex-1">
          <PageHeader
            eyebrow={`${albumData.album.albumType} · ${albumData.album.releaseYear} · ${albumData.tracks.length} tracks · ${formatTime(totalSeconds)}`}
            title={albumData.album.title}
            description={albumData.album.description}
          />
          <div className="flex flex-wrap items-center gap-3">
            {albumData.artist ? (
              <Link
                to={`/artist/${albumData.artist.id}`}
                className="text-sm font-medium text-accent-soft hover:underline"
              >
                {albumData.artist.name}
              </Link>
            ) : null}
            <Button onClick={() => playQueue(mappedTracks, 0, false)} className="gap-2">
              <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
              Play Album
            </Button>
            <Button variant="ghost" onClick={() => playQueue(mappedTracks, 0, true)} className="gap-2">
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              Shuffle
            </Button>
            <Button variant="ghost" onClick={handleQueueAlbum} className="gap-2">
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
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {albumData.tracks.map((track) => (
            <SongRow
              key={track.id}
              song={track}
              index={track.trackNumber}
              contextQueue={albumData.tracks}
              showArtwork={false}
            />
          ))}
        </div>
      </Section>
    </div>
  )
}
