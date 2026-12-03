import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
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
import { useUiStore } from '@/stores/uiStore'

export function AppShell() {
  const queueOpen = useUiStore((state) => state.queueOpen)
  const fullscreenOpen = useUiStore((state) => state.fullscreenPlayerOpen)
  const setQueueOpen = useUiStore((state) => state.setQueueOpen)

  return (
    <div className="flex min-h-dvh bg-canvas text-ink">
      <AudioEngine />
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />

        <main className="hero-glow flex-1 px-4 pt-6 pb-36 sm:px-6 lg:px-8 lg:pb-28">
          <div className="mx-auto max-w-7xl">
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
