import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'
import type {
  Album,
  AlbumDetailResponse,
  Artist,
  ArtistDetailResponse,
  CatalogHomeResponse,
  CatalogSearchResponse,
  Genre,
  Playlist,
  SongSummary,
} from '@/types/catalog'

const GENRE_SYNTH: Genre = {
  id: 'synth-wave',
  name: 'Synth Wave',
  description: 'Analog synthscapes',
  trackCount: 4,
}

const GENRE_SOUL: Genre = {
  id: 'neo-soul',
  name: 'Neo Soul',
  description: 'Warm nocturnal grooves',
  trackCount: 2,
}

const ARTIST_MAIN: Artist = {
  id: 'artist-nova',
  name: 'Nova Vale',
  bio: 'Late-night electronic producer.',
  verified: true,
  artworkUrl: null,
}

const ARTIST_GUEST: Artist = {
  id: 'artist-kairo',
  name: 'Kairo',
  bio: 'Vocalist and multi-instrumentalist.',
  verified: false,
  artworkUrl: null,
}

const ARTIST_RELATED: Artist = {
  id: 'artist-sable',
  name: 'Sable Dune',
  bio: 'Ambient collaborator.',
  verified: true,
  artworkUrl: null,
}

const ALBUM_SAMPLE: Album = {
  id: 'album-nightlines',
  title: 'Nightlines',
  artistId: 'artist-nova',
  artistName: 'Nova Vale',
  releaseYear: 2025,
  releaseDate: '2025-05-01',
  albumType: 'ALBUM',
  description: 'Full studio LP.',
  artworkUrl: null,
  trackCount: 2,
}

const ALBUM_NEW_RELEASE: Album = {
  id: 'album-echo-ep',
  title: 'Echo Harbor EP',
  artistId: 'artist-nova',
  artistName: 'Nova Vale',
  releaseYear: 2026,
  releaseDate: '2026-01-12',
  albumType: 'EP',
  description: null,
  artworkUrl: null,
  trackCount: 1,
}

const SONG_TRACK_1: SongSummary = {
  id: 'song-orbit',
  title: 'Orbit One',
  artistName: 'Nova Vale',
  artistId: 'artist-nova',
  artists: [{ id: 'artist-nova', name: 'Nova Vale', role: 'PRIMARY', displayOrder: 1 }],
  albumId: 'album-nightlines',
  albumTitle: 'Nightlines',
  durationSeconds: 204,
  explicitContent: false,
  coverSeed: 'album-nightlines',
  artworkUrl: null,
  genreName: 'Synth Wave',
  genreId: 'synth-wave',
  genres: [GENRE_SYNTH],
  trackNumber: 1,
  releaseDate: '2025-05-01',
  playCount: 5400,
}

const SONG_TRACK_2: SongSummary = {
  id: 'song-duet',
  title: 'Velvet Horizon',
  artistName: 'Nova Vale feat. Kairo',
  artistId: 'artist-nova',
  artists: [
    { id: 'artist-nova', name: 'Nova Vale', role: 'PRIMARY', displayOrder: 1 },
    { id: 'artist-kairo', name: 'Kairo', role: 'FEATURED', displayOrder: 2 },
  ],
  albumId: 'album-nightlines',
  albumTitle: 'Nightlines',
  durationSeconds: 188,
  explicitContent: false,
  coverSeed: 'album-nightlines',
  artworkUrl: null,
  genreName: 'Neo Soul',
  genreId: 'neo-soul',
  genres: [GENRE_SOUL],
  trackNumber: 2,
  releaseDate: '2025-05-01',
  playCount: 4100,
}

const PLAYLIST_CURATED: Playlist = {
  id: 'playlist-late',
  title: 'Midnight Drive',
  description: 'Curated night drives.',
  artworkUrl: null,
  isPublic: true,
  songIds: ['song-orbit', 'song-duet'],
  tracks: [SONG_TRACK_1, SONG_TRACK_2],
}

const HOME_OVERVIEW: CatalogHomeResponse = {
  counts: {
    songCount: 2,
    albumCount: 2,
    artistCount: 3,
    playlistCount: 1,
    genreCount: 2,
  },
  trendingSongs: [SONG_TRACK_1],
  newReleases: [ALBUM_NEW_RELEASE],
  featuredAlbums: [ALBUM_SAMPLE],
  popularArtists: [ARTIST_MAIN, ARTIST_RELATED],
  recommendedPlaylists: [PLAYLIST_CURATED],
  genres: [GENRE_SYNTH, GENRE_SOUL],
}

const EMPTY_OVERVIEW: CatalogHomeResponse = {
  counts: {
    songCount: 0,
    albumCount: 0,
    artistCount: 0,
    playlistCount: 0,
    genreCount: 0,
  },
  trendingSongs: [],
  newReleases: [],
  featuredAlbums: [],
  popularArtists: [],
  recommendedPlaylists: [],
  genres: [],
}

function makeAxiosError(
  status: number,
  message: string,
  config: InternalAxiosRequestConfig,
): AxiosError {
  return new AxiosError(message, 'ERR_BAD_REQUEST', config, undefined, {
    status,
    statusText: status === 404 ? 'Not Found' : 'Server Error',
    headers: {},
    config,
    data: { message },
  })
}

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
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('Phase 9B Stage 5 — Live Catalogue Pages', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
    useUiStore.setState({ fullscreenPlayerOpen: false })
    api.defaults.adapter = originalAdapter
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  describe('HomePage', () => {
    it('shows a loading skeleton, renders live overview sections, filters by genre, and plays tracks', async () => {
      const overviewGate = deferred<CatalogHomeResponse>()
      const requests: Array<{ url: string; genre?: string }> = []

      const adapter: AxiosAdapter = async (config) => {
        const url = config.url ?? ''
        const genre = (config.params as { genre?: string } | undefined)?.genre
        requests.push({ url, genre })

        if (url === '/catalog/overview') {
          const data = await overviewGate.promise
          return { data, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (url === '/songs') {
          return {
            data: genre === 'neo-soul' ? [SONG_TRACK_2] : [SONG_TRACK_1, SONG_TRACK_2],
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          }
        }
        throw new Error(`Unexpected request: ${url}`)
      }
      api.defaults.adapter = adapter

      const user = userEvent.setup()
      renderAt('/')

      expect(
        await screen.findByRole('status', { name: /loading music catalogue/i }),
      ).toBeInTheDocument()

      overviewGate.resolve(HOME_OVERVIEW)

      expect((await screen.findAllByText('Orbit One')).length).toBeGreaterThan(0)
      expect(screen.getByText('Echo Harbor EP')).toBeInTheDocument()
      expect(screen.getByText('Nightlines')).toBeInTheDocument()
      expect(screen.getByText('Sable Dune')).toBeInTheDocument()
      expect(screen.getByText('Midnight Drive')).toBeInTheDocument()
      expect(screen.queryByRole('status', { name: /loading music catalogue/i })).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /neo soul/i }))
      expect(await screen.findByText('Velvet Horizon')).toBeInTheDocument()
      expect(requests.some((req) => req.url === '/songs' && req.genre === 'neo-soul')).toBe(true)

      await user.click(screen.getByRole('button', { name: /^play velvet horizon$/i }))
      const playerAfterHomePlay = usePlayerStore.getState()
      expect(playerAfterHomePlay.queue[playerAfterHomePlay.currentIndex]?.id).toBe('song-duet')
    })

    it('shows an error alert on overview failure and recovers via Retry', async () => {
      let attempt = 0
      api.defaults.adapter = async (config) => {
        if (config.url === '/catalog/overview') {
          attempt += 1
          if (attempt === 1) {
            throw makeAxiosError(503, 'Catalogue temporarily offline.', config)
          }
          return { data: HOME_OVERVIEW, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (config.url === '/songs') {
          return { data: [SONG_TRACK_1], status: 200, statusText: 'OK', headers: {}, config }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/')

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Unable to load catalogue')
      expect(alert).toHaveTextContent('Catalogue temporarily offline.')

      await user.click(screen.getByRole('button', { name: /retry/i }))
      expect((await screen.findAllByText('Orbit One')).length).toBeGreaterThan(0)
    })

    it('renders the empty catalogue message when no published items exist', async () => {
      api.defaults.adapter = async (config) => {
        if (config.url === '/catalog/overview') {
          return { data: EMPTY_OVERVIEW, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (config.url === '/songs') {
          return { data: [], status: 200, statusText: 'OK', headers: {}, config }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      renderAt('/')

      expect(await screen.findByText(/no published catalogue items yet/i)).toBeInTheDocument()
    })

    it('shows a genre filter error alert and retries loading songs for the selected genre', async () => {
      let soulAttempts = 0
      api.defaults.adapter = async (config) => {
        if (config.url === '/catalog/overview') {
          return { data: HOME_OVERVIEW, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (config.url === '/songs') {
          const genre = (config.params as { genre?: string } | undefined)?.genre
          if (genre === 'neo-soul') {
            soulAttempts += 1
            if (soulAttempts === 1) {
              throw makeAxiosError(500, 'Genre query failed.', config)
            }
            return { data: [SONG_TRACK_2], status: 200, statusText: 'OK', headers: {}, config }
          }
          return { data: [SONG_TRACK_1], status: 200, statusText: 'OK', headers: {}, config }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/')

      await screen.findAllByText('Orbit One')
      await user.click(screen.getByRole('button', { name: /neo soul/i }))

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Genre query failed.')

      await user.click(screen.getByRole('button', { name: /retry/i }))
      expect(await screen.findByText('Velvet Horizon')).toBeInTheDocument()
    })
  })

  describe('SearchPage', () => {
    it('debounces search input, filters by category tabs, and renders empty results', async () => {
      const queries: string[] = []
      api.defaults.adapter = async (config) => {
        if (config.url === '/genres') {
          return { data: [GENRE_SYNTH, GENRE_SOUL], status: 200, statusText: 'OK', headers: {}, config }
        }
        if (config.url === '/search') {
          const q = String((config.params as { q?: string } | undefined)?.q ?? '')
          queries.push(q)
          const empty: CatalogSearchResponse = {
            songs: [],
            albums: [],
            artists: [],
            playlists: [],
            genres: [],
          }
          if (q === 'night') {
            return {
              data: {
                songs: [SONG_TRACK_1],
                albums: [ALBUM_SAMPLE],
                artists: [ARTIST_MAIN],
                playlists: [PLAYLIST_CURATED],
                genres: [GENRE_SYNTH],
              } satisfies CatalogSearchResponse,
              status: 200,
              statusText: 'OK',
              headers: {},
              config,
            }
          }
          return { data: empty, status: 200, statusText: 'OK', headers: {}, config }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/search')

      expect(await screen.findByText('Synth Wave')).toBeInTheDocument()

      const input = await screen.findByLabelText(/search page input/i)
      await user.type(input, 'night')

      expect(await screen.findByRole('heading', { name: /results for "night"/i })).toBeInTheDocument()
      await waitFor(() => {
        expect(screen.getByText('Orbit One')).toBeInTheDocument()
      })

      expect(queries).toEqual(['night'])

      await user.click(screen.getByRole('tab', { name: /albums/i }))
      expect(screen.getByText('Nightlines')).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: /^songs$/i })).not.toBeInTheDocument()

      await user.click(screen.getByRole('tab', { name: /playlists/i }))
      expect(screen.getByText('Midnight Drive')).toBeInTheDocument()

      await user.clear(input)
      await user.type(input, 'zzznomatch')
      expect(await screen.findByText(/no results matched "zzznomatch"/i)).toBeInTheDocument()
    })

    it('ignores stale out-of-order search responses and aborts superseded requests', async () => {
      const firstGate = deferred<CatalogSearchResponse>()
      const secondGate = deferred<CatalogSearchResponse>()
      const signals: Array<{ q: string; signal?: AbortSignal }> = []

      api.defaults.adapter = async (config) => {
        if (config.url === '/genres') {
          return { data: [GENRE_SYNTH], status: 200, statusText: 'OK', headers: {}, config }
        }
        if (config.url === '/search') {
          const q = String((config.params as { q?: string } | undefined)?.q ?? '')
          signals.push({ q, signal: config.signal as AbortSignal | undefined })
          const data = q === 'first' ? await firstGate.promise : await secondGate.promise
          return { data, status: 200, statusText: 'OK', headers: {}, config }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/search')

      const input = await screen.findByLabelText(/search page input/i)
      await user.type(input, 'first')
      await waitFor(() => expect(signals).toHaveLength(1))

      await user.clear(input)
      await user.type(input, 'second')
      await waitFor(() => expect(signals).toHaveLength(2))

      expect(signals[0].signal?.aborted).toBe(true)

      secondGate.resolve({
        songs: [SONG_TRACK_2],
        albums: [],
        artists: [],
        playlists: [],
        genres: [],
      })

      expect(await screen.findByText('Velvet Horizon')).toBeInTheDocument()

      firstGate.resolve({
        songs: [SONG_TRACK_1],
        albums: [],
        artists: [],
        playlists: [],
        genres: [],
      })

      await waitFor(() => {
        expect(screen.getByText('Velvet Horizon')).toBeInTheDocument()
        expect(screen.queryByText('Orbit One')).not.toBeInTheDocument()
      })
    })

    it('shows a search error alert and retries the search query', async () => {
      let attempts = 0
      api.defaults.adapter = async (config) => {
        if (config.url === '/genres') {
          return { data: [], status: 200, statusText: 'OK', headers: {}, config }
        }
        if (config.url === '/search') {
          attempts += 1
          if (attempts === 1) {
            throw makeAxiosError(500, 'Search backend unavailable.', config)
          }
          return {
            data: {
              songs: [SONG_TRACK_1],
              albums: [],
              artists: [],
              playlists: [],
              genres: [],
            } satisfies CatalogSearchResponse,
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/search?q=orbit')

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Search backend unavailable.')

      await user.click(screen.getByRole('button', { name: /retry/i }))
      expect((await screen.findAllByText('Orbit One')).length).toBeGreaterThan(0)
    })
  })

  describe('AlbumPage', () => {
    it('loads album details, renders ordered tracklist, and plays or queues the album', async () => {
      const albumGate = deferred<AlbumDetailResponse>()
      api.defaults.adapter = async (config) => {
        if (config.url === '/albums/album-nightlines') {
          const data = await albumGate.promise
          return { data, status: 200, statusText: 'OK', headers: {}, config }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/album/album-nightlines')

      expect(
        await screen.findByRole('status', { name: /loading album details/i }),
      ).toBeInTheDocument()

      albumGate.resolve({
        album: ALBUM_SAMPLE,
        artist: ARTIST_MAIN,
        tracks: [SONG_TRACK_2, SONG_TRACK_1],
      })

      expect(await screen.findByRole('heading', { name: 'Nightlines' })).toBeInTheDocument()
      expect(screen.getAllByRole('link', { name: 'Nova Vale' })[0]).toHaveAttribute(
        'href',
        '/artist/artist-nova',
      )

      const track1Button = screen.getByRole('button', { name: /^play orbit one$/i })
      const track2Button = screen.getByRole('button', { name: /^play velvet horizon$/i })
      const pos1 = track1Button.compareDocumentPosition(track2Button)
      expect(pos1 & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

      await user.click(screen.getByRole('button', { name: /^play album$/i }))
      const playerAfterAlbumPlay = usePlayerStore.getState()
      expect(playerAfterAlbumPlay.queue[playerAfterAlbumPlay.currentIndex]?.id).toBe('song-orbit')
      expect(playerAfterAlbumPlay.queue.map((item) => item.id)).toEqual(['song-orbit', 'song-duet'])

      usePlayerStore.getState().clearQueue()
      await user.click(screen.getByRole('button', { name: /^queue album$/i }))
      expect(usePlayerStore.getState().queue.map((item) => item.id)).toEqual(['song-orbit', 'song-duet'])
    })

    it('renders Album not found on 404', async () => {
      api.defaults.adapter = async (config) => {
        if (config.url?.startsWith('/albums/')) {
          throw makeAxiosError(404, 'Album not found.', config)
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      renderAt('/album/missing-album-id')

      expect(await screen.findByRole('heading', { name: /album not found/i })).toBeInTheDocument()
      expect(screen.getByText(/missing-album-id/i)).toBeInTheDocument()
    })

    it('shows error state and retries loading album on server failure', async () => {
      let attempts = 0
      api.defaults.adapter = async (config) => {
        if (config.url === '/albums/album-nightlines') {
          attempts += 1
          if (attempts === 1) {
            throw makeAxiosError(500, 'Album lookup failed.', config)
          }
          return {
            data: {
              album: ALBUM_SAMPLE,
              artist: ARTIST_MAIN,
              tracks: [SONG_TRACK_1],
            } satisfies AlbumDetailResponse,
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/album/album-nightlines')

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Unable to load album')
      expect(alert).toHaveTextContent('Album lookup failed.')

      await user.click(screen.getByRole('button', { name: /retry/i }))
      expect(await screen.findByRole('heading', { name: 'Nightlines' })).toBeInTheDocument()
    })
  })

  describe('ArtistPage', () => {
    it('loads artist details, multi-artist tracks, albums, and related artists', async () => {
      const artistGate = deferred<ArtistDetailResponse>()
      api.defaults.adapter = async (config) => {
        if (config.url === '/artists/artist-nova') {
          const data = await artistGate.promise
          return { data, status: 200, statusText: 'OK', headers: {}, config }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/artist/artist-nova')

      expect(
        await screen.findByRole('status', { name: /loading artist details/i }),
      ).toBeInTheDocument()

      artistGate.resolve({
        artist: ARTIST_MAIN,
        tracks: [SONG_TRACK_1, SONG_TRACK_2],
        albums: [ALBUM_SAMPLE, ALBUM_NEW_RELEASE],
        related: [ARTIST_RELATED, ARTIST_GUEST],
      })

      expect(await screen.findByRole('heading', { name: 'Nova Vale' })).toBeInTheDocument()
      expect(screen.getByText(/verified artist/i)).toBeInTheDocument()
      expect(screen.getByText('Late-night electronic producer.')).toBeInTheDocument()
      expect(screen.getByText('Velvet Horizon')).toBeInTheDocument()
      expect(screen.getByText('Echo Harbor EP')).toBeInTheDocument()
      expect(screen.getByText('Sable Dune')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /^play top tracks$/i }))
      const playerAfterArtistPlay = usePlayerStore.getState()
      expect(playerAfterArtistPlay.queue[playerAfterArtistPlay.currentIndex]?.id).toBe('song-orbit')

      await user.click(screen.getByRole('button', { name: /^follow artist$/i }))
      expect(useLibraryStore.getState().followedArtistIds).toContain('artist-nova')
    })

    it('renders Artist not found on 404', async () => {
      api.defaults.adapter = async (config) => {
        if (config.url?.startsWith('/artists/')) {
          throw makeAxiosError(404, 'Artist not found.', config)
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      renderAt('/artist/unknown-artist-id')

      expect(await screen.findByRole('heading', { name: /artist not found/i })).toBeInTheDocument()
      expect(screen.getByText(/unknown-artist-id/i)).toBeInTheDocument()
    })

    it('shows error state and retries loading artist on server failure', async () => {
      let attempts = 0
      api.defaults.adapter = async (config) => {
        if (config.url === '/artists/artist-nova') {
          attempts += 1
          if (attempts === 1) {
            throw makeAxiosError(500, 'Artist service failed.', config)
          }
          return {
            data: {
              artist: ARTIST_MAIN,
              tracks: [SONG_TRACK_1],
              albums: [ALBUM_SAMPLE],
              related: [ARTIST_RELATED],
            } satisfies ArtistDetailResponse,
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          }
        }
        throw new Error(`Unexpected request: ${config.url}`)
      }

      const user = userEvent.setup()
      renderAt('/artist/artist-nova')

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Unable to load artist')
      expect(alert).toHaveTextContent('Artist service failed.')

      await user.click(screen.getByRole('button', { name: /retry/i }))
      expect(await screen.findByRole('heading', { name: 'Nova Vale' })).toBeInTheDocument()
    })
  })
})
