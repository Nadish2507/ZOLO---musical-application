import { memo, type MouseEvent, type ReactNode } from 'react'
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

interface SongRowProps {
  song: SongCardData
  index?: number | null
  contextQueue?: SongCardData[]
  showArtwork?: boolean
  trailing?: ReactNode
}

export const SongRow = memo(function SongRow({
  song,
  index,
  contextQueue,
  showArtwork = true,
  trailing,
}: SongRowProps) {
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

  const handleRowClick = (event: MouseEvent<HTMLDivElement>) => {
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

  return (
    <div
      onClick={handleRowClick}
      className={cn(
        'group flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition hover:bg-white/5',
        isCurrent ? 'bg-raised/70' : '',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {index != null ? (
          <button
            type="button"
            onClick={handlePlay}
            aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs text-muted hover:bg-white/10 hover:text-ink"
          >
            {isCurrent && isPlaying ? (
              <Pause className="h-3.5 w-3.5 text-accent-soft" aria-hidden="true" />
            ) : (
              <>
                <span className="tabular group-hover:hidden">{index}</span>
                <Play className="hidden h-3.5 w-3.5 pl-0.5 group-hover:block" aria-hidden="true" />
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePlay}
            aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-raised text-ink transition hover:bg-accent"
          >
            {isCurrent && isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 pl-0.5" aria-hidden="true" />
            )}
          </button>
        )}

        {showArtwork ? (
          <Artwork
            seed={song.coverSeed || song.albumId || song.id}
            artworkUrl={song.artworkUrl}
            className="h-10 w-10 rounded-lg"
          />
        ) : null}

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
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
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
          className="hidden h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-white/10 hover:text-ink sm:grid"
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

        {trailing}

        <span className="tabular w-11 text-right text-xs text-muted">
          {formatTime(song.durationSeconds)}
        </span>
      </div>
    </div>
  )
})
