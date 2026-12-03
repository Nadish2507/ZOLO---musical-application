import { useEffect } from 'react'
import { ArrowDown, ArrowUp, ListMusic, Trash2, X } from 'lucide-react'
import { Artwork } from '@/components/ui/Artwork'
import { ArtistCredits } from '@/components/player/ArtistCredits'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import { usePlayerStore } from '@/stores/playerStore'

interface QueuePanelProps {
  onClose?: () => void
  embedded?: boolean
}

export function QueuePanel({ onClose, embedded = false }: QueuePanelProps) {
  const queue = usePlayerStore((state) => state.queue)
  const currentIndex = usePlayerStore((state) => state.currentIndex)
  const jumpToIndex = usePlayerStore((state) => state.jumpToIndex)
  const removeFromQueue = usePlayerStore((state) => state.removeFromQueue)
  const reorderQueue = usePlayerStore((state) => state.reorderQueue)
  const clearQueue = usePlayerStore((state) => state.clearQueue)

  useEffect(() => {
    if (embedded || !onClose) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [embedded, onClose])

  return (
    <aside
      aria-label="Playback queue"
      className={cn(
        'flex flex-col bg-surface',
        embedded
          ? 'h-full rounded-2xl border border-line p-4'
          : 'fixed top-16 right-0 bottom-28 z-40 w-full max-w-sm border-l border-line p-4 shadow-2xl lg:bottom-20',
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <ListMusic className="h-4 w-4 text-accent-soft" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-ink">
            Playback Queue ({queue.length})
          </h2>
        </div>
        <div className="flex items-center gap-1">
          {queue.length > 0 ? (
            <button
              type="button"
              onClick={clearQueue}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-muted transition hover:bg-raised hover:text-danger"
            >
              Clear
            </button>
          ) : null}
          {onClose ? (
            <button
              type="button"
              aria-label="Close queue"
              onClick={onClose}
              className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {queue.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <ListMusic className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-ink">Your queue is empty</p>
          <p className="mt-1 text-xs text-muted">
            Play any track or add songs to build your listening session.
          </p>
        </div>
      ) : (
        <ul className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1">
          {queue.map((track, index) => {
            const isCurrent = index === currentIndex
            return (
              <li
                key={`${track.id}-${index}`}
                className={cn(
                  'group flex items-center gap-2.5 rounded-xl border p-2 transition',
                  isCurrent
                    ? 'border-accent/45 bg-raised'
                    : 'border-transparent bg-canvas/40 hover:border-line hover:bg-raised/60',
                )}
              >
                <button
                  type="button"
                  onClick={() => jumpToIndex(index)}
                  aria-label={`Play ${track.title} from queue`}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <Artwork seed={track.coverSeed} className="h-10 w-10 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'truncate text-xs font-medium',
                        isCurrent ? 'text-accent-soft' : 'text-ink',
                      )}
                    >
                      {track.title}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {track.artistName} · {formatTime(track.durationSeconds)}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    aria-label={`Move ${track.title} up`}
                    disabled={index === 0}
                    onClick={() => reorderQueue(index, index - 1)}
                    className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-white/10 hover:text-ink disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${track.title} down`}
                    disabled={index === queue.length - 1}
                    onClick={() => reorderQueue(index, index + 1)}
                    className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-white/10 hover:text-ink disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${track.title} from queue`}
                    onClick={() => removeFromQueue(index)}
                    className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-danger/15 hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {queue[currentIndex] ? (
        <div className="mt-3 border-t border-line pt-2 text-[11px] text-muted">
          Now playing: <ArtistCredits artists={queue[currentIndex]?.artists} fallbackName={queue[currentIndex]!.artistName} fallbackId={queue[currentIndex]!.artistId} />
        </div>
      ) : null}
    </aside>
  )
}
