import { memo, type MouseEvent } from 'react'
import { Globe, Lock, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Artwork } from '@/components/ui/Artwork'
import { getSongCardById } from '@/data/catalogSource'
import { toPlayerTrack } from '@/player/mapTrack'
import { usePlayerStore } from '@/stores/playerStore'
import type { SongCard } from '@/types/catalog'

interface PlaylistCardProps {
  id: string
  title: string
  description?: string | null
  songIds: string[]
  tracks?: SongCard[]
  artworkUrl?: string | null
  isPublic?: boolean
  badge?: string
}

export const PlaylistCard = memo(function PlaylistCard({
  id,
  title,
  description,
  songIds,
  tracks,
  artworkUrl,
  isPublic = true,
  badge,
}: PlaylistCardProps) {
  const playQueue = usePlayerStore((state) => state.playQueue)

  const handlePlay = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const sourceTracks =
      tracks && tracks.length > 0
        ? tracks
        : songIds
            .map((songId) => getSongCardById(songId))
            .filter((song): song is NonNullable<typeof song> => Boolean(song))
    const mapped = sourceTracks.map((song) => toPlayerTrack(song))
    if (mapped.length > 0) {
      playQueue(mapped, 0, false)
    }
  }

  return (
    <Link
      to={`/playlist/${id}`}
      className="lift group flex flex-col rounded-2xl border border-line bg-surface p-3.5"
    >
      <div className="relative">
        <Artwork seed={id} artworkUrl={artworkUrl} className="aspect-square h-auto w-full rounded-xl" />
        {songIds.length > 0 || (tracks && tracks.length > 0) ? (
          <button
            type="button"
            onClick={handlePlay}
            aria-label={`Play playlist ${title}`}
            className="absolute right-2 bottom-2 grid h-10 w-10 place-items-center rounded-full bg-accent text-white opacity-0 shadow-lg transition group-hover:opacity-100 focus-visible:opacity-100 hover:bg-accent-deep"
          >
            <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="truncate text-sm font-medium text-ink group-hover:text-white">{title}</p>
        {badge ? (
          <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-muted">
            {badge}
          </span>
        ) : (
          <span
            className="shrink-0 text-muted"
            title={isPublic ? 'Public playlist' : 'Private playlist'}
          >
            {isPublic ? (
              <Globe className="h-3.5 w-3.5" aria-label="Public" />
            ) : (
              <Lock className="h-3.5 w-3.5" aria-label="Private" />
            )}
          </span>
        )}
      </div>

      <p className="mt-1 line-clamp-2 text-xs text-muted">
        {description || `${songIds.length} track(s)`}
      </p>
    </Link>
  )
})
