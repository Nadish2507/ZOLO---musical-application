import { Suspense } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'
import { MobileNav } from '@/components/layout/MobileNav'
import { Sidebar } from '@/components/layout/Sidebar'
import { TopBar } from '@/components/layout/TopBar'
import { AudioEngine } from '@/components/player/AudioEngine'
import { FullscreenPlayer } from '@/components/player/FullscreenPlayer'
import { PlayBar } from '@/components/player/PlayBar'
import { QueuePanel } from '@/components/player/QueuePanel'
import { AddToPlaylistModal } from '@/components/playlists/AddToPlaylistModal'
import { CreatePlaylistModal } from '@/components/playlists/CreatePlaylistModal'
import { RouteFallback } from '@/components/ui/RouteFallback'
import { cn } from '@/lib/cn'
import { useUiStore } from '@/stores/uiStore'

export function AppShell() {
  const queueOpen = useUiStore((state) => state.queueOpen)
  const fullscreenOpen = useUiStore((state) => state.fullscreenPlayerOpen)
  const setQueueOpen = useUiStore((state) => state.setQueueOpen)
  const libraryNotice = useUiStore((state) => state.libraryNotice)
  const clearLibraryNotice = useUiStore((state) => state.clearLibraryNotice)

  return (
    <div className="flex min-h-dvh bg-canvas text-ink">
      <AudioEngine />
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />

        <main className="hero-glow flex-1 px-4 pt-6 pb-36 sm:px-6 lg:px-8 lg:pb-28">
          <div className="mx-auto max-w-7xl">
            {libraryNotice ? (
              <div
                role={libraryNotice.type === 'error' ? 'alert' : 'status'}
                className={cn(
                  'mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg',
                  libraryNotice.type === 'error'
                    ? 'border-danger/45 bg-danger/10 text-ink'
                    : libraryNotice.type === 'success'
                      ? 'border-accent/45 bg-accent/15 text-ink'
                      : 'border-accent/40 bg-surface text-ink',
                )}
              >
                <div className="flex items-center gap-2.5">
                  {libraryNotice.type === 'error' ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                  ) : libraryNotice.type === 'success' ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-accent-soft"
                      aria-hidden="true"
                    />
                  ) : (
                    <Info className="h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
                  )}
                  <span>{libraryNotice.message}</span>
                </div>

                <div className="flex items-center gap-2">
                  {libraryNotice.actionTo && libraryNotice.actionLabel ? (
                    <Link
                      to={libraryNotice.actionTo}
                      onClick={clearLibraryNotice}
                      className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white transition hover:bg-accent-deep"
                    >
                      {libraryNotice.actionLabel}
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={clearLibraryNotice}
                    className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-white/10 hover:text-ink"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : null}

            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      {queueOpen && !fullscreenOpen ? (
        <QueuePanel onClose={() => setQueueOpen(false)} />
      ) : null}

      <PlayBar />
      <FullscreenPlayer />
      <CreatePlaylistModal />
      <AddToPlaylistModal />
      <MobileNav />
    </div>
  )
}
