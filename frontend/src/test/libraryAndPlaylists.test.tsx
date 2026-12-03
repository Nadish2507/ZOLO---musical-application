import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/router'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('Phase 5 Playlists, Library, Liked & History', () => {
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

  it('creates a playlist via modal, adds, reorders, renames, toggles visibility, and deletes', async () => {
    const user = userEvent.setup({ delay: null })
    renderAt('/library')

    await user.click(await screen.findByRole('button', { name: /new playlist/i }))
    const createDialog = screen.getByRole('dialog', { name: /create playlist/i })
    await user.type(within(createDialog).getByLabelText(/playlist name/i), 'Night Mix')
    await user.click(within(createDialog).getByRole('button', { name: /^create playlist$/i }))

    expect(await screen.findByRole('heading', { name: 'Night Mix' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /add songs/i }))
    const addButtons = screen.getAllByRole('button', { name: /^add$/i })
    await user.click(addButtons[0]!)
    await user.click(addButtons[1]!)

    const playlist = useLibraryStore.getState().playlists[0]!
    expect(playlist.songIds).toHaveLength(2)
    const firstId = playlist.songIds[0]!
    const secondId = playlist.songIds[1]!

    const moveUpButtons = screen.getAllByRole('button', { name: /up in playlist/i })
    await user.click(moveUpButtons[1]!)
    expect(useLibraryStore.getState().playlists[0]!.songIds).toEqual([secondId, firstId])

    await user.click(screen.getByRole('button', { name: /private/i }))
    expect(useLibraryStore.getState().playlists[0]!.isPublic).toBe(true)

    await user.click(screen.getByRole('button', { name: /rename/i }))
    const editInput = screen.getByLabelText(/edit playlist name/i)
    await user.clear(editInput)
    await user.type(editInput, 'After Hours')
    await user.click(screen.getByRole('button', { name: /save changes/i }))
    expect(screen.getByRole('heading', { name: 'After Hours' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /delete/i }))
    expect(useLibraryStore.getState().playlists).toHaveLength(0)
  }, 15000)

  it('renders LikedSongsPage and HistoryPage with filtering and clear actions', async () => {
    const user = userEvent.setup()
    useLibraryStore.getState().toggleLikeSong('glass-harbor')
    useLibraryStore.getState().toggleLikeSong('window-seat')
    useLibraryStore.getState().recordHistory('glass-harbor', 'session-1')
    // Duplicate sessionId must not create duplicate record
    useLibraryStore.getState().recordHistory('glass-harbor', 'session-1')
    expect(useLibraryStore.getState().history).toHaveLength(1)

    renderAt('/liked')
    expect(await screen.findByText('Glass Harbor')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/filter liked songs/i), 'Window')
    expect(screen.queryByText('Glass Harbor')).not.toBeInTheDocument()
    expect(screen.getByText('Window Seat')).toBeInTheDocument()

    renderAt('/history')
    expect(await screen.findByText(/1 unique playback session/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /clear history/i }))
    expect(useLibraryStore.getState().history).toHaveLength(0)
  })
})
