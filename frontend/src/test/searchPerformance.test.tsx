import { Profiler } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, Route, RouterProvider, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import { TopBar } from '@/components/layout/TopBar'
import { PlayBar } from '@/components/player/PlayBar'
import {
  catalogueCounts,
  listAlbums,
  listAlbumsByRelease,
  listArtists,
  listGenres,
  listPublicPlaylists,
  searchCatalogue,
  spotlightSongs,
} from '@/data/catalogSource'
import { SearchPage } from '@/pages/SearchPage'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useSearchStore } from '@/stores/searchStore'
import type { CatalogSearchResponse } from '@/types/catalog'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(<RouterProvider router={memoryRouter} />)
  return { ...view, router: memoryRouter }
}

describe('ZOLO Global Search Performance & Responsiveness', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
    useSearchStore.setState({ query: '', submitTick: 0 })
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('handles rapid typing, trailing spaces, and backspacing in TopBar without triggering per-keystroke API calls or router pushes', async () => {
    const apiQueries: string[] = []
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === '/genres') {
        return { data: listGenres(), status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/playlists/public') {
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/search') {
        const q = String((config.params as { q?: string } | undefined)?.q ?? '')
        apiQueries.push(q)
        return { data: searchCatalogue(q), status: 200, statusText: 'OK', headers: {}, config }
      }
      throw new Error(`Unexpected request: ${url}`)
    }

    const { router } = renderAt('/search')
    const initialHistoryIndex = window.history.length
    const topInput = await screen.findByRole('searchbox', { name: /global music search/i })
    const pageInput = await screen.findByRole('searchbox', { name: /search page input/i })

    const user = userEvent.setup()
    await user.type(topInput, 'Nova ')
    // Trailing space must be preserved immediately in both inputs without router trimming snapback
    expect(topInput).toHaveValue('Nova ')
    expect(pageInput).toHaveValue('Nova ')

    // Backspace smoothly down to 'No' then type 'va' -> settles at 'Nova'
    await user.type(topInput, '{Backspace}{Backspace}{Backspace}va')
    expect(topInput).toHaveValue('Nova')
    expect(pageInput).toHaveValue('Nova')

    await waitFor(() => {
      expect(apiQueries).toEqual(['Nova'])
      expect(screen.getByText('Glass Harbor')).toBeInTheDocument()
    })

    // URL sync must use replace without pushing history spam on keystrokes
    expect(window.history.length).toBe(initialHistoryIndex)
    expect(router.state.location.search).toBe('?q=Nova')
  })

  it('clears the search field immediately and supports repeated identical searches', async () => {
    const apiQueries: string[] = []
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === '/genres') {
        return { data: listGenres(), status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/playlists/public') {
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/search') {
        const q = String((config.params as { q?: string } | undefined)?.q ?? '')
        apiQueries.push(q)
        return { data: searchCatalogue(q), status: 200, statusText: 'OK', headers: {}, config }
      }
      throw new Error(`Unexpected request: ${url}`)
    }

    const user = userEvent.setup()
    renderAt('/search')

    const topInput = await screen.findByRole('searchbox', { name: /global music search/i })
    await user.type(topInput, 'Violet')
    expect(await screen.findByText('Violet Hour')).toBeInTheDocument()
    expect(apiQueries).toEqual(['Violet'])

    // Clear from TopBar clear button
    await user.click(screen.getByRole('button', { name: /^clear search$/i }))
    expect(topInput).toHaveValue('')
    expect(screen.getByRole('searchbox', { name: /search page input/i })).toHaveValue('')
    expect(screen.queryByRole('heading', { name: /^playlists$/i })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /browse genres/i })).toBeInTheDocument()

    // Repeat the same search again cleanly
    await user.type(topInput, 'Violet')
    expect(await screen.findByText('Violet Hour')).toBeInTheDocument()
    expect(apiQueries).toEqual(['Violet', 'Violet'])
  })

  it('cancels slow in-flight requests and prevents stale responses from overwriting newer searches when typing in TopBar', async () => {
    const slowFirst = deferred<CatalogSearchResponse>()
    const fastSecond = deferred<CatalogSearchResponse>()
    const signals: Array<{ q: string; signal?: AbortSignal }> = []

    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === '/genres') {
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/playlists/public') {
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/search') {
        const q = String((config.params as { q?: string } | undefined)?.q ?? '')
        signals.push({ q, signal: config.signal as AbortSignal | undefined })
        const data = q === 'slow' ? await slowFirst.promise : await fastSecond.promise
        return { data, status: 200, statusText: 'OK', headers: {}, config }
      }
      throw new Error(`Unexpected request: ${url}`)
    }

    const user = userEvent.setup()
    renderAt('/search')

    const topInput = await screen.findByRole('searchbox', { name: /global music search/i })
    await user.type(topInput, 'slow')
    await waitFor(() => expect(signals).toHaveLength(1))

    await user.clear(topInput)
    await user.type(topInput, 'fast')
    await waitFor(() => expect(signals).toHaveLength(2))

    expect(signals[0].signal?.aborted).toBe(true)

    fastSecond.resolve(searchCatalogue('Glass'))
    expect(await screen.findByText('Glass Harbor')).toBeInTheDocument()

    slowFirst.resolve(searchCatalogue('Afterglow'))
    await waitFor(() => {
      expect(screen.getByText('Glass Harbor')).toBeInTheDocument()
      expect(screen.queryByText('Afterglow Maps')).not.toBeInTheDocument()
    })
  })

  it('navigates smoothly between Home and Search without preserving stale queries across separate visits', async () => {
    api.defaults.adapter = async (config) => {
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
      if (url === '/playlists/public') {
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/genres') {
        return { data: listGenres(), status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/search') {
        const q = String((config.params as { q?: string } | undefined)?.q ?? '')
        return { data: searchCatalogue(q), status: 200, statusText: 'OK', headers: {}, config }
      }
      throw new Error(`Unexpected request: ${url}`)
    }

    const user = userEvent.setup()
    renderAt('/')

    const topInput = await screen.findByRole('searchbox', { name: /global music search/i })
    await user.type(topInput, 'Afterglow{enter}')

    expect(await screen.findByRole('heading', { name: /results for "afterglow"/i })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: /search page input/i })).toHaveValue('Afterglow')

    // Navigate back Home then open fresh Search route from sidebar
    await user.click(screen.getAllByRole('link', { name: /^home$/i })[0])
    expect(await screen.findByRole('heading', { name: /trending songs/i })).toBeInTheDocument()

    await user.click(screen.getAllByRole('link', { name: /^search$/i })[0])
    expect(await screen.findByRole('heading', { name: /^search zolo$/i })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: /global music search/i })).toHaveValue('')
    expect(screen.getByRole('searchbox', { name: /search page input/i })).toHaveValue('')
  })

  it('does not rerender SearchPage during active audio playback progress ticks and keeps input responsive', async () => {
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === '/genres') {
        return { data: listGenres(), status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/playlists/public') {
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/search') {
        const q = String((config.params as { q?: string } | undefined)?.q ?? '')
        return { data: searchCatalogue(q), status: 200, statusText: 'OK', headers: {}, config }
      }
      throw new Error(`Unexpected request: ${url}`)
    }

    const track = {
      id: 'song-play-1',
      title: 'Playing Track',
      artistName: 'Nova Ell',
      albumId: 'alb-1',
      durationSeconds: 180,
      coverSeed: 'alb-1',
      audioUrl: 'data:audio/wav;base64,UklGRg==',
    }
    usePlayerStore.getState().selectTrack(track, [track], true)
    usePlayerStore.getState().syncDuration(180)

    let searchSubtreeRenders = 0
    render(
      <MemoryRouter initialEntries={['/search?q=Afterglow']}>
        <Profiler
          id="topbar-and-search"
          onRender={() => {
            searchSubtreeRenders += 1
          }}
        >
          <TopBar />
          <Routes>
            <Route path="/search" element={<SearchPage />} />
          </Routes>
        </Profiler>
        <PlayBar />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Afterglow Maps')).toBeInTheDocument()
    const topInput = screen.getByRole('searchbox', { name: /global music search/i })

    const rendersBeforeTicks = searchSubtreeRenders
    act(() => {
      for (let sec = 1; sec <= 20; sec += 1) {
        usePlayerStore.getState().syncTime(sec * 0.25)
      }
    })
    // Playback progress updates must remain isolated inside PlayBarProgress
    expect(searchSubtreeRenders).toBe(rendersBeforeTicks)

    // Typing / backspacing while playback ticks continue
    fireEvent.change(topInput, { target: { value: 'Afterglow M' } })
    act(() => {
      usePlayerStore.getState().syncTime(6.5)
    })
    fireEvent.change(topInput, { target: { value: 'Afterglow' } })

    expect(topInput).toHaveValue('Afterglow')
    expect(screen.getByRole('searchbox', { name: /search page input/i })).toHaveValue('Afterglow')
  })
})
