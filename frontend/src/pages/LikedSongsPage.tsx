import { useState } from 'react'
import { Heart, Play, Shuffle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SongRow } from '@/components/catalog/SongRow'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { getSongCardById } from '@/data/catalogSource'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

export function LikedSongsPage() {
  const likedSongIds = useLibraryStore((state) => state.likedSongIds)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const [filter, setFilter] = useState('')

  const likedSongs = likedSongIds
    .map((id) => getSongCardById(id))
    .filter((song): song is NonNullable<typeof song> => Boolean(song))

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
        description={`${likedSongs.length} liked track(s) in your ZOLO collection.`}
        action={
          likedSongs.length > 0 ? (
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

      {likedSongs.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <Heart className="mx-auto h-8 w-8 text-accent-soft" aria-hidden="true" />
          <p className="mt-3 text-base font-medium text-ink">No liked songs yet</p>
          <p className="mt-1 text-sm text-muted">
            Click the heart icon on any song card or in the player to add it here.
          </p>
          <Link to="/" className="mt-5 inline-block">
            <Button variant="ghost">Discover Music</Button>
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
