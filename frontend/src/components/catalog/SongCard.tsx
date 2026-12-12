import { memo, type MouseEvent } from 'react'
import { FolderPlus, Heart, ListPlus, ListStart, Pause, Play } from 'lucide-react'
import { ArtistCredits } from '@/components/player/ArtistCredits'
import { Artwork } from '@/components/ui/Artwork'
import type { SongCard as SongCardData } from '@/types/catalog'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

interface SongCardProps {
  song: SongCardData
  contextQueue?: SongCardData[]
}

export const SongCard = memo(function SongCard({ song, contextQueue }: SongCardProps) {
  const isCurrent = usePlayerStore(
    (state) => state.queue[state.currentIndex]?.id === song.id,
  )
  const isPlaying = usePlayerStore(
    (state) => state.queue[state.currentIndex]?.id === song.id && state.isPlaying,
  )
  const selectTrack = usePlayerStore((state) => state.selectTrack)
  const play = usePlayerStore((state) => state.play)
  const togglePlay = usePlayerStore((state) => state.togglePlay)
  const addToQueue = usePlayerStore((state) => state.addToQueue)
  const playNext = usePlayerStore((state) => state.playNext)

  const isLiked = useLibraryStore((state) => state.likedSongIds.includes(song.id))
  const toggleLikeSong = useLibraryStore((state) => state.toggleLikeSong)
  const openAddToPlaylistModal = useUiStore((state) => state.openAddToPlaylistModal)

  const handlePlay = () => {
    if (isCurrent) {
      togglePlay()
      return
    }
    const mappedQueue = (contextQueue ?? [song]).map((item) => toPlayerTrack(item))
    selectTrack(toPlayerTrack(song), mappedQueue, true)
  }

  const handleCardClick = (event: MouseEvent<HTMLElement>) => {
    if (
      event.target instanceof Element &&
      event.target.closest('button, a, input, select, textarea')
    ) {
      return
    }
    if (isCurrent) {
      if (!isPlaying) {
        play()
      }
      return
    }
    const mappedQueue = (contextQueue ?? [song]).map((item) => toPlayerTrack(item))
    selectTrack(toPlayerTrack(song), mappedQueue, true)
  }

  const genreLabel =
    song.genres && song.genres.length > 0
      ? song.genres.map((genre) => genre.name).join(', ')
      : song.genreName
  const coverSeed = song.coverSeed || song.albumId || song.id

  return (
    <article
      onClick={handleCardClick}
      className={cn(
        'lift group flex cursor-pointer items-center gap-3 rounded-2xl border bg-surface p-3',
        isCurrent ? 'border-accent/60 bg-raised/90' : 'border-line',
      )}
    >
      <div className="relative shrink-0">
        <Artwork seed={coverSeed} artworkUrl={song.artworkUrl} className="h-14 w-14 rounded-xl" />
        <button
          type="button"
          onClick={handlePlay}
          aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
          className={cn(
            'absolute inset-0 grid place-items-center rounded-xl bg-black/55 text-white transition',
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
          )}
        >
          {isCurrent && isPlaying ? (
            <Pause className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Play className="h-5 w-5 pl-0.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-sm font-medium', isCurrent ? 'text-accent-soft' : 'text-ink')}>
          {song.title}
        </p>
        <p className="truncate text-xs text-muted">
          <ArtistCredits
            artists={song.artists}
            fallbackName={song.artistName}
            fallbackId={song.artistId ?? undefined}
          />
        </p>
        <p className="tabular truncate mt-0.5 text-[11px] text-muted">
          {genreLabel} · {formatTime(song.durationSeconds)}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => void toggleLikeSong(song.id, song)}
          aria-label={isLiked ? `Unlike ${song.title}` : `Like ${song.title}`}
          aria-pressed={isLiked}
          className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-white/10 hover:text-ink"
        >
          <Heart
            className={cn('h-4 w-4', isLiked ? 'fill-accent text-accent' : '')}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={() => playNext(toPlayerTrack(song))}
          aria-label={`Play ${song.title} next`}
          title="Play next"
          className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-white/10 hover:text-ink"
        >
          <ListStart className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => openAddToPlaylistModal(song.id)}
          aria-label={`Add ${song.title} to playlist`}
          title="Add to playlist"
          className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-white/10 hover:text-ink"
        >
          <FolderPlus className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => addToQueue(toPlayerTrack(song))}
          aria-label={`Add ${song.title} to queue`}
          title="Add to queue"
          className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-white/10 hover:text-ink"
        >
          <ListPlus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  )
})
