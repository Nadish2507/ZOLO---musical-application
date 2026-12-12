import { memo, useEffect, useState } from 'react'
import {
  AlertTriangle,
  ChevronDown,
  FolderPlus,
  Heart,
  ListMusic,
  Moon,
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
import { Link } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { ArtistCredits } from '@/components/player/ArtistCredits'
import { QueuePanel } from '@/components/player/QueuePanel'
import { Artwork } from '@/components/ui/Artwork'
import { IconButton } from '@/components/ui/IconButton'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

export const FullscreenPlayer = memo(function FullscreenPlayer() {
  const fullscreenOpen = useUiStore((state) => state.fullscreenPlayerOpen)
  if (!fullscreenOpen) {
    return null
  }
  return <FullscreenPlayerContent />
})

function FullscreenPlayerContent() {
  const setFullscreenOpen = useUiStore((state) => state.setFullscreenPlayerOpen)
  const [mobileTab, setMobileTab] = useState<'player' | 'queue'>('player')

  const queue = usePlayerStore((state) => state.queue)
  const currentIndex = usePlayerStore((state) => state.currentIndex)
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const isBuffering = usePlayerStore((state) => state.isBuffering)
  const audioError = usePlayerStore((state) => state.audioError)
  const positionSeconds = usePlayerStore((state) => state.positionSeconds)
  const durationSeconds = usePlayerStore((state) => state.durationSeconds)
  const volume = usePlayerStore((state) => state.volume)
  const muted = usePlayerStore((state) => state.muted)
  const shuffle = usePlayerStore((state) => state.shuffle)
  const repeat = usePlayerStore((state) => state.repeat)

  const togglePlay = usePlayerStore((state) => state.togglePlay)
  const next = usePlayerStore((state) => state.next)
  const previous = usePlayerStore((state) => state.previous)
  const seek = usePlayerStore((state) => state.seek)
  const setVolume = usePlayerStore((state) => state.setVolume)
  const toggleMuted = usePlayerStore((state) => state.toggleMuted)
  const toggleShuffle = usePlayerStore((state) => state.toggleShuffle)
  const cycleRepeat = usePlayerStore((state) => state.cycleRepeat)

  const likedSongIds = useLibraryStore((state) => state.likedSongIds)
  const toggleLikeSong = useLibraryStore((state) => state.toggleLikeSong)
  const openAddToPlaylistModal = useUiStore((state) => state.openAddToPlaylistModal)
  const sleepTimerMinutes = useUiStore((state) => state.sleepTimerMinutes)
  const setSleepTimer = useUiStore((state) => state.setSleepTimer)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFullscreenOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setFullscreenOpen])

  const track = queue[currentIndex] ?? null
  const isLiked = track ? likedSongIds.includes(track.id) : false
  const canSeek = Boolean(track && (track.audioUrl || track.hasAudio))
  const effectiveDuration = durationSeconds > 0 ? durationSeconds : (track?.durationSeconds ?? 0)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen now playing"
      className="fixed inset-0 z-50 flex flex-col bg-canvas/98 backdrop-blur-2xl"
    >
      <header className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-8">
        <Logo />

        <div className="flex items-center gap-2">
          <div className="flex rounded-full border border-line bg-surface p-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('player')}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium transition',
                mobileTab === 'player' ? 'bg-accent text-white' : 'text-muted',
              )}
            >
              Player
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('queue')}
              className={cn(
                'flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition',
                mobileTab === 'queue' ? 'bg-accent text-white' : 'text-muted',
              )}
            >
              <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
              Queue ({queue.length})
            </button>
          </div>

          <IconButton
            label="Close fullscreen player"
            onClick={() => setFullscreenOpen(false)}
          >
            <ChevronDown className="h-5 w-5" aria-hidden="true" />
          </IconButton>
        </div>
      </header>

      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 gap-6 overflow-y-auto p-4 sm:p-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div
          className={cn(
            'flex flex-col items-center justify-center',
            mobileTab === 'queue' ? 'hidden lg:flex' : 'flex',
          )}
        >
          <Artwork
            seed={track?.coverSeed ?? 'zolo-now-playing'}
            className="aspect-square w-full max-w-xs rounded-3xl shadow-2xl sm:max-w-sm"
          />

          <div className="mt-6 w-full max-w-md text-center">
            <div className="flex items-center justify-center gap-2">
              <h1 className="truncate font-display text-2xl font-bold text-ink sm:text-3xl">
                {track?.title ?? 'No track selected'}
              </h1>
              {track ? (
                <>
                  <IconButton
                    label={isLiked ? 'Unlike song' : 'Like song'}
                    pressed={isLiked}
                    onClick={() =>
                      void toggleLikeSong(track.id, {
                        id: track.id,
                        title: track.title,
                        artistName: track.artistName,
                        artistId: track.artistId ?? null,
                        artists: track.artists ?? [],
                        albumId: track.albumId,
                        albumTitle: track.albumTitle ?? 'Single',
                        durationSeconds: track.durationSeconds,
                        explicitContent: false,
                        coverSeed: track.coverSeed,
                        artworkUrl: track.artworkUrl ?? null,
                        genreName: 'Music',
                        genreId: null,
                      })
                    }
                    className="h-9 w-9 shrink-0"
                  >
                    <Heart
                      className={cn('h-5 w-5', isLiked ? 'fill-accent text-accent' : '')}
                      aria-hidden="true"
                    />
                  </IconButton>
                  <IconButton
                    label="Add current track to playlist"
                    onClick={() => openAddToPlaylistModal(track.id)}
                    className="h-9 w-9 shrink-0"
                  >
                    <FolderPlus className="h-5 w-5" aria-hidden="true" />
                  </IconButton>
                </>
              ) : null}
            </div>

            {track ? (
              <p className="mt-1 text-sm text-muted">
                <ArtistCredits
                  artists={track.artists}
                  fallbackName={track.artistName}
                  fallbackId={track.artistId}
                  onNavigate={() => setFullscreenOpen(false)}
                />
                {track.albumTitle ? (
                  <>
                    {' · '}
                    {track.albumId ? (
                      <Link
                        to={`/album/${track.albumId}`}
                        onClick={() => setFullscreenOpen(false)}
                        className="hover:text-ink hover:underline"
                      >
                        {track.albumTitle}
                      </Link>
                    ) : (
                      <span>{track.albumTitle}</span>
                    )}
                  </>
                ) : null}
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted">Choose any song to begin playback.</p>
            )}

            {track?.isDemoAudio ? (
              <span className="mt-2 inline-block rounded-full border border-accent/40 bg-accent/15 px-3 py-0.5 text-[11px] font-medium text-accent-soft">
                {track.audioLabel ?? 'Demo audio'} · Preview tone until Spring Boot stream API
              </span>
            ) : null}

            {audioError ? (
              <p
                role="alert"
                className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{audioError}</span>
              </p>
            ) : null}

            <div className="mt-6 flex items-center gap-3">
              <span className="tabular w-10 text-right text-xs text-muted">
                {formatTime(positionSeconds)}
              </span>
              <input
                type="range"
                aria-label="Fullscreen seek slider"
                min={0}
                max={effectiveDuration || 100}
                step={0.1}
                value={effectiveDuration > 0 ? Math.min(positionSeconds, effectiveDuration) : 0}
                disabled={!canSeek}
                onChange={(event) => seek(Number(event.target.value))}
                className="seek flex-1"
              />
              <span className="tabular w-10 text-left text-xs text-muted">
                {formatTime(effectiveDuration)}
              </span>
            </div>

            <div className="mt-5 flex items-center justify-center gap-3 sm:gap-4">
              <IconButton
                label="Toggle shuffle"
                pressed={shuffle}
                title={shuffle ? 'Shuffle enabled' : 'Shuffle disabled'}
                onClick={toggleShuffle}
                className={shuffle ? 'bg-accent/15 text-accent-soft ring-1 ring-accent/40' : ''}
              >
                <Shuffle className="h-5 w-5" aria-hidden="true" />
              </IconButton>

              <IconButton
                label="Previous track"
                disabled={!track}
                onClick={previous}
              >
                <SkipBack className="h-5 w-5" aria-hidden="true" />
              </IconButton>

              <IconButton
                label={isPlaying ? 'Pause' : 'Play'}
                emphasis
                disabled={!track}
                onClick={togglePlay}
                className="h-14 w-14"
              >
                {isPlaying ? (
                  <Pause className="h-6 w-6" aria-hidden="true" />
                ) : (
                  <Play className="h-6 w-6 pl-0.5" aria-hidden="true" />
                )}
              </IconButton>

              <IconButton
                label="Next track"
                disabled={!track}
                onClick={() => next(false)}
              >
                <SkipForward className="h-5 w-5" aria-hidden="true" />
              </IconButton>

              <IconButton
                label={`Repeat mode: ${repeat}`}
                pressed={repeat !== 'off'}
                onClick={cycleRepeat}
              >
                {repeat === 'one' ? (
                  <Repeat1 className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Repeat className="h-5 w-5" aria-hidden="true" />
                )}
              </IconButton>
            </div>

            <div className="mt-5 flex items-center justify-center gap-3">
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
                aria-label="Fullscreen volume"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                className="seek max-w-44"
              />
            </div>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted">
              <Moon className="h-3.5 w-3.5 text-accent-soft" aria-hidden="true" />
              <label htmlFor="fullscreen-sleep-timer">Sleep timer</label>
              <select
                id="fullscreen-sleep-timer"
                value={sleepTimerMinutes ?? ''}
                onChange={(event) => {
                  const val = event.target.value
                  setSleepTimer(val ? Number(val) : null)
                }}
                className="rounded-lg border border-line bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-accent"
              >
                <option value="">Off</option>
                <option value="15">15 min</option>
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </select>
            </div>

            {isBuffering ? (
              <p className="mt-2 text-xs text-accent-soft">Buffering audio...</p>
            ) : null}
          </div>
        </div>

        <div
          className={cn(
            'min-h-0',
            mobileTab === 'player' ? 'hidden lg:block' : 'block',
          )}
        >
          <QueuePanel embedded />
        </div>
      </div>
    </div>
  )
}
