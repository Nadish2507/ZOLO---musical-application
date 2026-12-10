import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/router'
import { AudioEngine } from '@/components/player/AudioEngine'
import { QueuePanel } from '@/components/player/QueuePanel'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

describe('Phase 6 QA edge cases: storage safety, sleep timer, unmount cleanup & Escape handling', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
    useUiStore.setState({
      mobileNavOpen: false,
      queueOpen: false,
      fullscreenPlayerOpen: false,
      createPlaylistModalOpen: false,
      addToPlaylistSongId: null,
      sleepTimerEndsAt: null,
      sleepTimerMinutes: null,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('recovers safely when localStorage contains malformed or invalid data', async () => {
    window.localStorage.setItem(
      'zolo.library.v1',
      JSON.stringify({
        followedArtistIds: ['ok-1', 42, null],
        likedSongIds: ['legacy-local-ignored'],
        settings: { streamingQuality: 'invalid-bitrate', autoplayNext: 'yes' },
      }),
    )
    vi.resetModules()
    const { useLibraryStore: reloadedStore } = await import('@/stores/libraryStore')
    const state = reloadedStore.getState()
    expect(state.followedArtistIds).toEqual(['ok-1'])
    expect(state.likedSongIds).toEqual([])
    expect(state.settings.streamingQuality).toBe('320')
    expect(state.settings.autoplayNext).toBe(true)
  })

  it('pauses playback when the sleep timer expires and releases audio on unmount', () => {
    vi.useFakeTimers()
    usePlayerStore.getState().selectTrack(
      {
        id: 'test-1',
        title: 'Test Tone',
        artistName: 'ZOLO',
        artistId: 'zolo',
        albumId: 'alb',
        coverSeed: 'test',
        durationSeconds: 120,
        audioUrl: 'data:audio/wav;base64,demo',
        isDemoAudio: true,
      },
      [],
      true,
    )

    const { unmount } = render(<AudioEngine />)
    expect(usePlayerStore.getState().isPlaying).toBe(true)

    act(() => {
      useUiStore.getState().setSleepTimer(1)
    })

    act(() => {
      vi.advanceTimersByTime(60_000)
    })

    expect(usePlayerStore.getState().isPlaying).toBe(false)
    expect(useUiStore.getState().sleepTimerMinutes).toBeNull()

    const audio = screen.getByTestId('zolo-audio-engine') as HTMLAudioElement
    unmount()
    expect(audio.getAttribute('src')).toBeNull()
  })

  it('closes QueuePanel drawer when Escape key is pressed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<QueuePanel onClose={onClose} />)

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders Suspense RouteFallback while lazy route resolves and displays loaded page', async () => {
    const memoryRouter = createMemoryRouter(routes, { initialEntries: ['/liked'] })
    render(<RouterProvider router={memoryRouter} />)

    expect(await screen.findByRole('heading', { level: 1, name: /liked songs/i })).toBeInTheDocument()
  })
})
