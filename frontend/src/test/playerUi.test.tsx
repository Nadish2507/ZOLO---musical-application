import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import {
  catalogueCounts,
  listAlbums,
  listAlbumsByRelease,
  listArtists,
  listGenres,
  listPublicPlaylists,
  listSongsByGenre,
  spotlightSongs,
} from '@/data/catalogSource'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('ZOLO Phase 4 Player UI & AudioEngine', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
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
      return { data: [], status: 200, statusText: 'OK', headers: {}, config }
    }
    usePlayerStore.setState({
      volume: 0.8,
      muted: false,
      shuffle: false,
      repeat: 'off',
    })
    useUiStore.setState({
      mobileNavOpen: false,
      queueOpen: false,
      fullscreenPlayerOpen: false,
      createPlaylistModalOpen: false,
    })
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('plays a multi-artist track, renders artist links, and logs a unique history session', async () => {
    const user = userEvent.setup()
    renderAt('/')

    await user.click(await screen.findByRole('button', { name: /^play kite season$/i }))

    const player = screen.getByRole('region', { name: /music player/i })
    expect(within(player).getByText('Kite Season')).toBeInTheDocument()
    expect(within(player).getByText('Demo tone')).toBeInTheDocument()
    expect(within(player).getByRole('link', { name: 'Kite District' })).toHaveAttribute(
      'href',
      '/artist/kite-district',
    )
    expect(within(player).getByRole('link', { name: 'Sable Kids' })).toHaveAttribute(
      'href',
      '/artist/sable-kids',
    )

    const history = useLibraryStore.getState().history
    expect(history).toHaveLength(1)
    expect(history[0]?.songId).toBe('kite-season')
    expect(history[0]?.sessionId).toMatch(/^session-/)
  })

  it('handles audio element events: loadedmetadata, timeupdate, waiting, ended, and error', async () => {
    const user = userEvent.setup()
    renderAt('/')

    const playBtns = await screen.findAllByRole('button', { name: /^play glass harbor$/i })
    await user.click(playBtns[0]!)
    const audio = screen.getByTestId('zolo-audio-engine') as HTMLAudioElement

    Object.defineProperty(audio, 'duration', { configurable: true, value: 214 })
    fireEvent.loadedMetadata(audio)
    expect(usePlayerStore.getState().durationSeconds).toBe(214)

    Object.defineProperty(audio, 'currentTime', { configurable: true, value: 42 })
    fireEvent.timeUpdate(audio)
    expect(usePlayerStore.getState().positionSeconds).toBe(42)

    fireEvent.waiting(audio)
    expect(screen.getByText('Buffering...')).toBeInTheDocument()

    fireEvent.canPlay(audio)
    expect(screen.queryByText('Buffering...')).not.toBeInTheDocument()

    fireEvent.ended(audio)
    expect(usePlayerStore.getState().currentIndex).toBe(1)

    fireEvent.error(audio)
    expect(screen.getByRole('alert')).toHaveTextContent(/unable to play/i)
    expect(usePlayerStore.getState().isPlaying).toBe(false)
  })

  it('opens QueuePanel and FullscreenPlayer and supports queue operations', async () => {
    const user = userEvent.setup()
    renderAt('/')

    const addBtns = await screen.findAllByRole('button', { name: /add glass harbor to queue/i })
    await user.click(addBtns[0]!)
    await user.click(screen.getAllByRole('button', { name: /add window seat to queue/i })[0]!)

    await user.click(screen.getByRole('button', { name: /toggle queue/i }))
    const queueAside = screen.getByRole('complementary', { name: /playback queue/i })
    expect(within(queueAside).getByText(/playback queue \(2\)/i)).toBeInTheDocument()

    await user.click(within(queueAside).getByRole('button', { name: /move window seat up/i }))
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual(['window-seat', 'glass-harbor'])

    await user.click(within(queueAside).getByRole('button', { name: /remove glass harbor from queue/i }))
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual(['window-seat'])

    await user.click(screen.getByRole('button', { name: /expand player/i }))
    expect(screen.getByRole('dialog', { name: /fullscreen now playing/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /close fullscreen player/i }))
    expect(screen.queryByRole('dialog', { name: /fullscreen now playing/i })).not.toBeInTheDocument()
  })
})
