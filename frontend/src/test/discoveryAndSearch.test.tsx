import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/router'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('Phase 5 Home, Search, Album & Artist pages', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
  })

  it('renders Home discovery sections and switches dynamic genre tracks', async () => {
    const user = userEvent.setup()
    useLibraryStore.getState().recordHistory('glass-harbor', 'session-hist-1')

    renderAt('/')
    expect(await screen.findByRole('heading', { name: /recently played/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /trending songs/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /new releases/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /popular artists/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /recommended playlists/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /quiet jazz/i }))
    expect(screen.getAllByText('Room Tone').length).toBeGreaterThan(0)
  })

  it('supports search suggestions, search history, and category tabs', async () => {
    const user = userEvent.setup()
    renderAt('/search')

    await user.click(await screen.findByRole('button', { name: /nova ell/i }))
    expect(screen.getByRole('heading', { name: /results for "nova ell"/i })).toBeInTheDocument()
    expect(useLibraryStore.getState().searchHistory).toContain('Nova Ell')

    await user.click(screen.getByRole('tab', { name: /albums/i }))
    expect(screen.getByText('Afterglow Maps')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^songs$/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /clear search query/i }))
    expect(screen.getByRole('heading', { name: /recent searches/i })).toBeInTheDocument()
  })

  it('allows saving and queuing an album, and following an artist', async () => {
    const user = userEvent.setup()
    const albumView = renderAt('/album/afterglow-maps')

    await user.click(await screen.findByRole('button', { name: /save album/i }))
    expect(useLibraryStore.getState().savedAlbumIds).toContain('afterglow-maps')

    await user.click(screen.getByRole('button', { name: /queue album/i }))
    expect(usePlayerStore.getState().queue.length).toBe(5)
    albumView.unmount()

    renderAt('/artist/nova-ell')
    await user.click(await screen.findByRole('button', { name: /follow artist/i }))
    expect(useLibraryStore.getState().followedArtistIds).toContain('nova-ell')
  })
})
