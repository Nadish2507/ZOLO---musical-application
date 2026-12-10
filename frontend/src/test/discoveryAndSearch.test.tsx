import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosAdapter } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import {
  catalogueCounts,
  getAlbumPage,
  getArtistPage,
  listAlbums,
  listAlbumsByRelease,
  listArtists,
  listGenres,
  listPublicPlaylists,
  listSongsByGenre,
  searchCatalogue,
  spotlightSongs,
} from '@/data/catalogSource'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

function createCatalogAdapter(): AxiosAdapter {
  return async (config) => {
    const url = config.url ?? ''
    if (url === '/catalog/overview') {
      const counts = catalogueCounts()
      return {
        data: {
          counts: {
            songCount: counts.songs,
            albumCount: counts.albums,
            artistCount: counts.artists,
            playlistCount: counts.playlists,
            genreCount: listGenres().length,
          },
          trendingSongs: spotlightSongs(),
          newReleases: listAlbumsByRelease(),
          featuredAlbums: listAlbums(),
          popularArtists: listArtists(),
          recommendedPlaylists: listPublicPlaylists(),
          genres: listGenres(),
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }
    if (url === '/songs') {
      const genre = (config.params as { genre?: string } | undefined)?.genre
      return {
        data: genre ? listSongsByGenre(genre) : spotlightSongs(),
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }
    if (url === '/genres') {
      return { data: listGenres(), status: 200, statusText: 'OK', headers: {}, config }
    }
    if (url === '/search') {
      const q = String((config.params as { q?: string } | undefined)?.q ?? '')
      return { data: searchCatalogue(q), status: 200, statusText: 'OK', headers: {}, config }
    }
    if (url.startsWith('/albums/')) {
      const id = decodeURIComponent(url.replace('/albums/', ''))
      const detail = getAlbumPage(id)
      if (!detail) {
        throw new AxiosError('Not Found', 'ERR_BAD_REQUEST', config, undefined, {
          status: 404,
          statusText: 'Not Found',
          headers: {},
          config,
          data: { message: 'Album not found.' },
        })
      }
      return { data: detail, status: 200, statusText: 'OK', headers: {}, config }
    }
    if (url.startsWith('/artists/')) {
      const id = decodeURIComponent(url.replace('/artists/', ''))
      const detail = getArtistPage(id)
      if (!detail) {
        throw new AxiosError('Not Found', 'ERR_BAD_REQUEST', config, undefined, {
          status: 404,
          statusText: 'Not Found',
          headers: {},
          config,
          data: { message: 'Artist not found.' },
        })
      }
      return { data: detail, status: 200, statusText: 'OK', headers: {}, config }
    }
    throw new Error(`Unexpected request: ${url}`)
  }
}

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('Phase 5 & 9B Home, Search, Album & Artist pages', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
    api.defaults.adapter = createCatalogAdapter()
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('renders Home discovery sections and switches dynamic genre tracks', async () => {
    const user = userEvent.setup()
    useLibraryStore.getState().recordHistory('glass-harbor', 'session-hist-1')

    renderAt('/')
    expect(await screen.findByRole('heading', { name: /recently played/i })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: /trending songs/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /new releases/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /popular artists/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /recommended playlists/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /quiet jazz/i }))
    expect((await screen.findAllByText('Room Tone')).length).toBeGreaterThan(0)
  })

  it('supports search suggestions, search history, and category tabs', async () => {
    const user = userEvent.setup()
    renderAt('/search')

    await user.click(await screen.findByRole('button', { name: /nova ell/i }))
    expect(screen.getByRole('heading', { name: /results for "nova ell"/i })).toBeInTheDocument()
    expect(useLibraryStore.getState().searchHistory).toContain('Nova Ell')

    await user.click(screen.getByRole('tab', { name: /albums/i }))
    expect(await screen.findByText('Afterglow Maps')).toBeInTheDocument()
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
