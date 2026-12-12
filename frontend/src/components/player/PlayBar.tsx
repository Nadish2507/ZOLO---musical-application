import { memo } from 'react'
import {
  AlertTriangle,
  Heart,
  ListOrdered,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { ArtistCredits } from '@/components/player/ArtistCredits'
import { Artwork } from '@/components/ui/Artwork'
import { IconButton } from '@/components/ui/IconButton'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

const PlayBarProgress = memo(function PlayBarProgress({
  fallbackDuration,
  canSeek,
}: {
  fallbackDuration: number
  canSeek: boolean
}) {
  const positionSeconds = usePlayerStore((state) => state.positionSeconds)
  const durationSeconds = usePlayerStore((state) => state.durationSeconds)
  const seek = usePlayerStore((state) => state.seek)
  const effectiveDuration = durationSeconds > 0 ? durationSeconds : fallbackDuration

  return (
    <div className="hidden w-full max-w-sm items-center gap-2 md:flex">
      <span className="tabular text-[11px] text-muted">{formatTime(positionSeconds)}</span>
      <input
        type="range"
        aria-label="Playback progress"
        min={0}
        max={effectiveDuration || 100}
        step={0.1}
        value={effectiveDuration > 0 ? Math.min(positionSeconds, effectiveDuration) : 0}
        disabled={!canSeek}
        onChange={(event) => seek(Number(event.target.value))}
        className="seek"
      />
      <span className="tabular text-[11px] text-muted">{formatTime(effectiveDuration)}</span>
    </div>
  )
})

export const PlayBar = memo(function PlayBar() {
  const queue = usePlayerStore((state) => state.queue)
  const currentIndex = usePlayerStore((state) => state.currentIndex)
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const isBuffering = usePlayerStore((state) => state.isBuffering)
  const audioError = usePlayerStore((state) => state.audioError)
  const volume = usePlayerStore((state) => state.volume)
  const muted = usePlayerStore((state) => state.muted)
  const shuffle = usePlayerStore((state) => state.shuffle)
  const repeat = usePlayerStore((state) => state.repeat)

  const togglePlay = usePlayerStore((state) => state.togglePlay)
  const next = usePlayerStore((state) => state.next)
  const previous = usePlayerStore((state) => state.previous)
  const setVolume = usePlayerStore((state) => state.setVolume)
  const toggleMuted = usePlayerStore((state) => state.toggleMuted)
  const toggleShuffle = usePlayerStore((state) => state.toggleShuffle)
  const cycleRepeat = usePlayerStore((state) => state.cycleRepeat)

  const currentTrack = queue[currentIndex] ?? null
  const isLiked = useLibraryStore((state) =>
    currentTrack ? state.likedSongIds.includes(currentTrack.id) : false,
  )
  const toggleLikeSong = useLibraryStore((state) => state.toggleLikeSong)

  const queueOpen = useUiStore((state) => state.queueOpen)
  const toggleQueue = useUiStore((state) => state.toggleQueue)
  const setFullscreenPlayerOpen = useUiStore((state) => state.setFullscreenPlayerOpen)

  const canSeek = Boolean(currentTrack && (currentTrack.audioUrl || currentTrack.hasAudio))

  return (
    <section
      aria-label="Music player"
      className="fixed right-0 bottom-14 left-0 z-30 border-t border-line bg-surface/95 px-3 py-2.5 backdrop-blur-lg sm:px-6 lg:bottom-0"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 md:w-1/3">
          <button
            type="button"
            onClick={() => setFullscreenPlayerOpen(true)}
            aria-label="Open now playing view"
            className="shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Artwork
              seed={currentTrack?.coverSeed ?? 'zolo-player-idle'}
              className="h-11 w-11 rounded-lg"
            />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-medium text-ink">
                {currentTrack?.title ?? 'Select a song to play'}
              </p>
              {currentTrack?.isDemoAudio ? (
                <span className="hidden shrink-0 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent-soft sm:inline">
                  Demo tone
                </span>
              ) : null}
            </div>
            <p className="truncate text-xs text-muted">
              {currentTrack ? (
                <ArtistCredits
                  artists={currentTrack.artists}
                  fallbackName={currentTrack.artistName}
                  fallbackId={currentTrack.artistId}
                />
              ) : (
                'ZOLO · Your Sound. Your World.'
              )}
            </p>
            {audioError ? (
              <p role="alert" className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-danger">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{audioError}</span>
              </p>
            ) : isBuffering ? (
              <p className="mt-0.5 text-[11px] text-accent-soft">Buffering...</p>
            ) : null}
          </div>

          {currentTrack ? (
            <IconButton
              label={isLiked ? 'Unlike song' : 'Like song'}
              pressed={isLiked}
              onClick={() =>
                void toggleLikeSong(currentTrack.id, {
                  id: currentTrack.id,
                  title: currentTrack.title,
                  artistName: currentTrack.artistName,
                  artistId: currentTrack.artistId ?? null,
                  artists: currentTrack.artists ?? [],
                  albumId: currentTrack.albumId,
                  albumTitle: currentTrack.albumTitle ?? 'Single',
                  durationSeconds: currentTrack.durationSeconds,
                  explicitContent: false,
                  coverSeed: currentTrack.coverSeed,
                  artworkUrl: currentTrack.artworkUrl ?? null,
                  genreName: 'Music',
                  genreId: null,
                })
              }
              className="hidden h-8 w-8 shrink-0 sm:grid"
            >
              <Heart
                className={cn('h-4 w-4', isLiked ? 'fill-accent text-accent' : '')}
                aria-hidden="true"
              />
            </IconButton>
          ) : null}
        </div>

        <div className="flex flex-col items-center gap-1 md:w-1/3">
          <div className="flex items-center gap-1 sm:gap-2">
            <IconButton
              label="Toggle shuffle"
              pressed={shuffle}
              title={shuffle ? 'Shuffle enabled' : 'Shuffle disabled'}
              onClick={toggleShuffle}
              className={cn(
                'hidden h-8 w-8 sm:grid',
                shuffle ? 'bg-accent/15 text-accent-soft ring-1 ring-accent/40' : '',
              )}
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
            </IconButton>

            <IconButton
              label="Previous track"
              disabled={!currentTrack}
              onClick={previous}
              className="h-8 w-8"
            >
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </IconButton>

            <IconButton
              label={isPlaying ? 'Pause' : 'Play'}
              emphasis
              disabled={!currentTrack}
              onClick={togglePlay}
              className="h-9 w-9"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
              )}
            </IconButton>

            <IconButton
              label="Next track"
              disabled={!currentTrack}
              onClick={() => next(false)}
              className="h-8 w-8"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </IconButton>

            <IconButton
              label={`Repeat mode: ${repeat}`}
              pressed={repeat !== 'off'}
              onClick={cycleRepeat}
              className="hidden h-8 w-8 sm:grid"
            >
              {repeat === 'one' ? (
                <Repeat1 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Repeat className="h-4 w-4" aria-hidden="true" />
              )}
            </IconButton>
          </div>

          <PlayBarProgress
            fallbackDuration={currentTrack?.durationSeconds ?? 0}
            canSeek={canSeek}
          />
        </div>

        <div className="flex items-center justify-end gap-1.5 md:w-1/3">
          <IconButton
            label="Toggle queue"
            pressed={queueOpen}
            onClick={toggleQueue}
            className="h-9 w-9"
          >
            <ListOrdered className="h-4 w-4" aria-hidden="true" />
          </IconButton>

          <div className="hidden items-center gap-1.5 md:flex">
            <IconButton
              label={muted ? 'Unmute' : 'Mute'}
              onClick={toggleMuted}
              className="h-9 w-9"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </IconButton>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              className="seek w-24"
            />
          </div>

          <IconButton
            label="Expand player"
            onClick={() => setFullscreenPlayerOpen(true)}
            className="h-9 w-9"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </section>
  )
})
