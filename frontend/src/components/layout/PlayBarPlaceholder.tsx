import { ListOrdered, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import { Artwork } from '@/components/ui/Artwork'
import { IconButton } from '@/components/ui/IconButton'

export function PlayBarPlaceholder() {
  return (
    <section
      aria-label="Persistent music player placeholder"
      className="fixed right-0 bottom-14 left-0 z-30 border-t border-line bg-surface/95 px-3 py-2.5 backdrop-blur-lg sm:px-6 lg:bottom-0"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 md:w-1/3">
          <Artwork seed="zolo-player-shell" className="h-11 w-11 rounded-lg" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">ZOLO Player Ready</p>
            <p className="truncate text-xs text-muted">
              Phase 3 layout shell · Audio engine arrives in Phase 4
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-1 md:w-1/3">
          <div className="flex items-center gap-1 sm:gap-2">
            <IconButton label="Shuffle (Phase 4)" disabled className="hidden h-8 w-8 sm:grid">
              <Shuffle className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton label="Previous track (Phase 4)" disabled className="h-8 w-8">
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton label="Play (Phase 4)" emphasis disabled className="h-9 w-9">
              <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
            </IconButton>
            <IconButton label="Next track (Phase 4)" disabled className="h-8 w-8">
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton label="Repeat (Phase 4)" disabled className="hidden h-8 w-8 sm:grid">
              <Repeat className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>

          <div className="hidden w-full max-w-sm items-center gap-2 md:flex">
            <span className="tabular text-[11px] text-muted">0:00</span>
            <input
              type="range"
              aria-label="Playback progress placeholder"
              min={0}
              max={100}
              value={0}
              disabled
              readOnly
              className="seek"
            />
            <span className="tabular text-[11px] text-muted">0:00</span>
          </div>
        </div>

        <div className="hidden items-center justify-end gap-2 md:flex md:w-1/3">
          <IconButton label="Queue (Phase 4)" disabled className="h-9 w-9">
            <ListOrdered className="h-4 w-4" aria-hidden="true" />
          </IconButton>
          <Volume2 className="h-4 w-4 text-muted" aria-hidden="true" />
          <input
            type="range"
            aria-label="Volume placeholder"
            min={0}
            max={100}
            value={80}
            disabled
            readOnly
            className="seek w-24"
          />
        </div>
      </div>
    </section>
  )
}
