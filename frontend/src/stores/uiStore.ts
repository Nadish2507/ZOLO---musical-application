import { create } from 'zustand'

export interface LibraryNotice {
  type: 'info' | 'success' | 'error'
  message: string
  actionTo?: string
  actionLabel?: string
}

interface UiState {
  mobileNavOpen: boolean
  queueOpen: boolean
  fullscreenPlayerOpen: boolean
  createPlaylistModalOpen: boolean
  addToPlaylistSongId: string | null
  sleepTimerEndsAt: number | null
  sleepTimerMinutes: number | null
  libraryNotice: LibraryNotice | null
  setMobileNavOpen: (open: boolean) => void
  toggleMobileNav: () => void
  setQueueOpen: (open: boolean) => void
  toggleQueue: () => void
  setFullscreenPlayerOpen: (open: boolean) => void
  toggleFullscreenPlayer: () => void
  setCreatePlaylistModalOpen: (open: boolean) => void
  openAddToPlaylistModal: (songId: string | null) => void
  setSleepTimer: (minutes: number | null) => void
  showLibraryNotice: (notice: LibraryNotice) => void
  clearLibraryNotice: () => void
}

/** Coordinates responsive navigation drawers, queue drawer, fullscreen player, sleep timer, notices, and modals. */
export const useUiStore = create<UiState>((set) => ({
  mobileNavOpen: false,
  queueOpen: false,
  fullscreenPlayerOpen: false,
  createPlaylistModalOpen: false,
  addToPlaylistSongId: null,
  sleepTimerEndsAt: null,
  sleepTimerMinutes: null,
  libraryNotice: null,
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  toggleMobileNav: () => set((state) => ({ mobileNavOpen: !state.mobileNavOpen })),
  setQueueOpen: (open) => set({ queueOpen: open }),
  toggleQueue: () => set((state) => ({ queueOpen: !state.queueOpen })),
  setFullscreenPlayerOpen: (open) => set({ fullscreenPlayerOpen: open }),
  toggleFullscreenPlayer: () =>
    set((state) => ({ fullscreenPlayerOpen: !state.fullscreenPlayerOpen })),
  setCreatePlaylistModalOpen: (open) => set({ createPlaylistModalOpen: open }),
  openAddToPlaylistModal: (songId) => set({ addToPlaylistSongId: songId }),
  setSleepTimer: (minutes) =>
    set({
      sleepTimerMinutes: minutes,
      sleepTimerEndsAt:
        minutes !== null && minutes > 0 ? Date.now() + minutes * 60 * 1000 : null,
    }),
  showLibraryNotice: (libraryNotice) => set({ libraryNotice }),
  clearLibraryNotice: () => set({ libraryNotice: null }),
}))
