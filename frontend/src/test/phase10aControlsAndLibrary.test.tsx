import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import { SongCard } from '@/components/catalog/SongCard'
import { SongRow } from '@/components/catalog/SongRow'
import { PlayBar } from '@/components/player/PlayBar'
import { toPlayerTrack } from '@/player/mapTrack'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'
import type { AlbumDetailResponse, ArtistDetailResponse, SongSummary } from '@/types/catalog'
import type { UserPlaylist } from '@/types/library'

const TRACKS: SongSummary[] = [
  {
    id: 'song-1',
    title: 'Neon Signal',
    artistName: 'Nova Ell',
    artistId: 'nova-ell',
    artists: [{ id: 'nova-ell', name: 'Nova Ell', role: 'PRIMARY', displayOrder: 1 }],
    albumId: 'alb-1',
    albumTitle: 'Afterglow',
    durationSeconds: 180,
    explicitContent: false,
    coverSeed: 'alb-1',
    artworkUrl: null,
    genreName: 'Synthwave',
    genreId: 'synthwave',
    genres: [],
    trackNumber: 1,
    releaseDate: '2025-05-01',
    playCount: 1000,
  },
  {
    id: 'song-2',
    title: 'Velvet Rain',
    artistName: 'Kairo',
    artistId: 'kairo',
    artists: [{ id: 'kairo', name: 'Kairo', role: 'PRIMARY', displayOrder: 1 }],
    albumId: 'alb-1',
    albumTitle: 'Afterglow',
    durationSeconds: 195,
    explicitContent: false,
    coverSeed: 'alb-1',
    artworkUrl: null,
    genreName: 'Synthwave',
    genreId: 'synthwave',
    genres: [],
    trackNumber: 2,
    releaseDate: '2025-05-01',
    playCount: 900,
  },
  {
    id: 'song-3',
    title: 'Glass Horizon',
    artistName: 'Sable Dune',
    artistId: 'sable-dune',
    artists: [{ id: 'sable-dune', name: 'Sable Dune', role: 'PRIMARY', displayOrder: 1 }],
    albumId: 'alb-1',
    albumTitle: 'Afterglow',
    durationSeconds: 210,
    explicitContent: false,
    coverSeed: 'alb-1',
    artworkUrl: null,
    genreName: 'Ambient',
    genreId: 'ambient',
    genres: [],
    trackNumber: 3,
    releaseDate: '2025-05-01',
    playCount: 800,
  },
  {
    id: 'song-4',
    title: 'Midnight Echo',
    artistName: 'Maren Voss',
    artistId: 'maren-voss',
    artists: [{ id: 'maren-voss', name: 'Maren Voss', role: 'PRIMARY', displayOrder: 1 }],
    albumId: 'alb-1',
    albumTitle: 'Afterglow',
    durationSeconds: 225,
    explicitContent: false,
    coverSeed: 'alb-1',
    artworkUrl: null,
    genreName: 'Ambient',
    genreId: 'ambient',
    genres: [],
    trackNumber: 4,
    releaseDate: '2025-05-01',
    playCount: 700,
  },
]

const TEST_USER = {
  id: 7,
  email: 'phase10@zolo.app',
  username: 'phase10user',
  displayName: 'Phase 10 Listener',
  bio: null,
  roles: ['ROLE_USER'],
}

function makeAxiosError(status: number, message: string, config: InternalAxiosRequestConfig) {
  return new AxiosError(message, 'ERR_BAD_REQUEST', config, undefined, {
    status,
    statusText: 'Error',
    headers: {},
    config,
    data: { message },
  })
}

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('Phase 10A — Song Selection, Shuffle, Favorites & Playlist Persistence', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
    useAuthStore.setState({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isInitializing: false,
      hasInitialized: true,
    })
    usePlayerStore.setState({
      shuffle: false,
      repeat: 'off',
      volume: 0.8,
      muted: false,
    })
    useUiStore.setState({
      mobileNavOpen: false,
      queueOpen: false,
      fullscreenPlayerOpen: false,
      createPlaylistModalOpen: false,
      addToPlaylistSongId: null,
      libraryNotice: null,
    })
    api.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    useAuthStore.getState().clearSession()
  })

  describe('Stage 1 — Song Selection', () => {
    it('plays the exact clicked SongCard or SongRow, builds queue, and ignores unrelated control clicks', async () => {
      const user = userEvent.setup()

      render(
        <MemoryRouter>
          <div>
            {TRACKS.slice(0, 2).map((song) => (
              <SongCard key={song.id} song={song} contextQueue={TRACKS} />
            ))}
            <SongRow song={TRACKS[2]!} index={3} contextQueue={TRACKS} />
          </div>
          <PlayBar />
        </MemoryRouter>,
      )

      // Clicking Like on SongCard as guest prompts login instead of starting playback
      await user.click(screen.getByRole('button', { name: /^like neon signal$/i }))
      expect(usePlayerStore.getState().queue).toHaveLength(0)
      expect(usePlayerStore.getState().isPlaying).toBe(false)
      expect(useUiStore.getState().libraryNotice?.message).toMatch(/sign in to save favorites/i)

      // Clicking Artist link must NOT start playback
      const artistLink = screen.getByRole('link', { name: 'Kairo' })
      await user.click(artistLink)
      expect(usePlayerStore.getState().queue).toHaveLength(0)

      // Clicking SongCard title/surface plays that exact song and builds contextQueue
      await user.click(screen.getByText('Velvet Rain'))
      expect(usePlayerStore.getState().isPlaying).toBe(true)
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe('song-2')
      expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual([
        'song-1',
        'song-2',
        'song-3',
        'song-4',
      ])

      // Clicking Next advances to song-3, Previous returns to song-2
      await user.click(screen.getByRole('button', { name: /next track/i }))
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe('song-3')
      await user.click(screen.getByRole('button', { name: /previous track/i }))
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe('song-2')

      // Clicking SongRow surface plays that exact song
      await user.click(screen.getByText('Glass Horizon'))
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe('song-3')
      expect(usePlayerStore.getState().isPlaying).toBe(true)
    })

    it('plays selected songs on AlbumPage and ArtistPage with full collection queue', async () => {
      const user = userEvent.setup()
      const albumDetail: AlbumDetailResponse = {
        album: {
          id: 'alb-1',
          title: 'Afterglow',
          artistId: 'nova-ell',
          artistName: 'Nova Ell',
          releaseYear: 2025,
          releaseDate: '2025-05-01',
          albumType: 'ALBUM',
          description: null,
          artworkUrl: null,
          trackCount: 4,
        },
        artist: { id: 'nova-ell', name: 'Nova Ell', verified: true, bio: null, artworkUrl: null },
        tracks: TRACKS,
      }
      const artistDetail: ArtistDetailResponse = {
        artist: { id: 'nova-ell', name: 'Nova Ell', verified: true, bio: null, artworkUrl: null },
        tracks: TRACKS,
        albums: [albumDetail.album],
        related: [],
      }

      api.defaults.adapter = async (config) => {
        const url = config.url ?? ''
        if (url === '/playlists/public') return { data: [], status: 200, statusText: 'OK', headers: {}, config }
        if (url === '/albums/alb-1') return { data: albumDetail, status: 200, statusText: 'OK', headers: {}, config }
        if (url === '/artists/nova-ell') return { data: artistDetail, status: 200, statusText: 'OK', headers: {}, config }
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }

      const albumView = renderAt('/album/alb-1')
      await screen.findByRole('heading', { name: 'Afterglow' })
      await user.click(screen.getByText('Midnight Echo'))
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe('song-4')
      expect(usePlayerStore.getState().queue).toHaveLength(4)
      albumView.unmount()

      renderAt('/artist/nova-ell')
      await screen.findByRole('heading', { name: 'Nova Ell' })
      await user.click(screen.getByText('Velvet Rain'))
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe('song-2')
      expect(usePlayerStore.getState().queue).toHaveLength(4)
    })
  })

  describe('Stage 2 — Shuffle Mode & Queue Restoration', () => {
    it('shuffles upcoming tracks, keeps current song playing, navigates next/previous, and restores original order', () => {
      const mapped = TRACKS.map((song) => toPlayerTrack(song))
      usePlayerStore.getState().selectTrack(mapped[1]!, mapped, true)

      expect(usePlayerStore.getState().currentIndex).toBe(1)
      expect(usePlayerStore.getState().originalQueue.map((t) => t.id)).toEqual([
        'song-1',
        'song-2',
        'song-3',
        'song-4',
      ])

      // Enable shuffle: song-2 remains active at index 0, remaining tracks randomized without repeating song-2
      usePlayerStore.getState().toggleShuffle()
      const afterEnable = usePlayerStore.getState()
      expect(afterEnable.shuffle).toBe(true)
      expect(afterEnable.isPlaying).toBe(true)
      expect(afterEnable.queue[afterEnable.currentIndex]?.id).toBe('song-2')
      expect(afterEnable.queue).toHaveLength(4)
      expect(afterEnable.queue.slice(1).map((t) => t.id).sort()).toEqual(['song-1', 'song-3', 'song-4'])

      // Next moves cleanly through shuffled queue without immediate repeat; Previous steps back identically
      const expectedSecondId = afterEnable.queue[1]!.id
      const expectedThirdId = afterEnable.queue[2]!.id
      usePlayerStore.getState().next(false)
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe(
        expectedSecondId,
      )
      expect(expectedSecondId).not.toBe('song-2')

      usePlayerStore.getState().next(false)
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe(
        expectedThirdId,
      )

      usePlayerStore.getState().previous()
      expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe(
        expectedSecondId,
      )

      // Disable shuffle: restores originalQueue order while keeping expectedSecondId currently active
      usePlayerStore.getState().toggleShuffle()
      const afterDisable = usePlayerStore.getState()
      expect(afterDisable.shuffle).toBe(false)
      expect(afterDisable.queue.map((t) => t.id)).toEqual([
        'song-1',
        'song-2',
        'song-3',
        'song-4',
      ])
      expect(afterDisable.queue[afterDisable.currentIndex]?.id).toBe(expectedSecondId)
    })

    it('shuffles UI button state cleanly in PlayBar', async () => {
      const user = userEvent.setup()
      const mapped = TRACKS.map((song) => toPlayerTrack(song))
      usePlayerStore.getState().selectTrack(mapped[0]!, mapped, true)

      render(
        <MemoryRouter>
          <PlayBar />
        </MemoryRouter>,
      )

      const shuffleBtn = screen.getByRole('button', { name: /toggle shuffle/i })
      expect(shuffleBtn).toHaveAttribute('aria-pressed', 'false')

      await user.click(shuffleBtn)
      expect(shuffleBtn).toHaveAttribute('aria-pressed', 'true')
      expect(usePlayerStore.getState().shuffle).toBe(true)

      await user.click(shuffleBtn)
      expect(shuffleBtn).toHaveAttribute('aria-pressed', 'false')
      expect(usePlayerStore.getState().shuffle).toBe(false)
    })
  })

  describe('Stage 3 & 4 — Favorites & Playlist Management with Backend Sync', () => {
    it('prompts guests to sign in when clicking Like on SongCard or visiting LikedSongsPage', async () => {
      const user = userEvent.setup()
      api.defaults.adapter = async (config) => ({
        data: [],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })

      renderAt('/liked')
      expect(await screen.findByText(/sign in to view liked songs/i)).toBeInTheDocument()
      expect(screen.getAllByRole('link', { name: /^sign in$/i })[0]).toHaveAttribute('href', '/login')

      const cardView = render(
        <MemoryRouter>
          <SongCard song={TRACKS[0]!} />
        </MemoryRouter>,
      )
      await user.click(within(cardView.container).getByRole('button', { name: /like neon signal/i }))
      expect(useLibraryStore.getState().likedSongIds).toEqual([])
      expect(useUiStore.getState().libraryNotice?.actionTo).toBe('/login')
    })

    it('restores liked songs and user playlists on startup refresh and reverts optimistic like on backend failure', async () => {
      let dbLiked: SongSummary[] = [TRACKS[0]!, TRACKS[2]!]
      const dbPlaylists: UserPlaylist[] = [
        {
          id: 'pl-restored-1',
          name: 'Morning Tape',
          description: 'Restored from DB',
          isPublic: true,
          songIds: ['song-1', 'song-2'],
          tracks: [TRACKS[0]!, TRACKS[1]!],
          createdAt: '2025-01-01T00:00:00Z',
          updatedAt: '2025-01-01T00:00:00Z',
        },
      ]
      let failNextLike = false

      const adapter: AxiosAdapter = async (config) => {
        const url = config.url ?? ''
        const method = (config.method ?? 'get').toLowerCase()
        if (url === '/auth/refresh') {
          return { data: { accessToken: 'fresh-jwt', user: TEST_USER }, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (url === '/auth/me') {
          return { data: TEST_USER, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (url === '/library/likes' && method === 'get') {
          return { data: dbLiked, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (url.startsWith('/library/likes/') && method === 'post') {
          if (failNextLike) {
            throw makeAxiosError(500, 'Could not persist favorite.', config)
          }
          const id = decodeURIComponent(url.replace('/library/likes/', ''))
          const found = TRACKS.find((t) => t.id === id)
          if (found && !dbLiked.some((t) => t.id === id)) dbLiked = [found, ...dbLiked]
          return { data: { songId: id, liked: true }, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (url.startsWith('/library/likes/') && method === 'delete') {
          const id = decodeURIComponent(url.replace('/library/likes/', ''))
          dbLiked = dbLiked.filter((t) => t.id !== id)
          return { data: null, status: 204, statusText: 'No Content', headers: {}, config }
        }
        if (url === '/playlists' && method === 'get') {
          return { data: dbPlaylists, status: 200, statusText: 'OK', headers: {}, config }
        }
        if (url === '/playlists/public') {
          return { data: [], status: 200, statusText: 'OK', headers: {}, config }
        }
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      api.defaults.adapter = adapter

      // Simulate startup auth restoration after refresh
      useAuthStore.setState({ hasInitialized: false })
      await act(async () => {
        await useAuthStore.getState().initializeAuth()
      })

      await waitFor(() => {
        expect(useLibraryStore.getState().likedSongIds).toEqual(['song-1', 'song-3'])
        expect(useLibraryStore.getState().playlists).toHaveLength(1)
      })

      const user = userEvent.setup()
      renderAt('/liked')

      expect(await screen.findByText('Neon Signal')).toBeInTheDocument()
      expect(screen.getByText('Glass Horizon')).toBeInTheDocument()

      // Unlike immediately removes from LikedSongsPage
      await user.click(screen.getByRole('button', { name: /unlike neon signal/i }))
      expect(screen.queryByText('Neon Signal')).not.toBeInTheDocument()
      expect(dbLiked.map((t) => t.id)).toEqual(['song-3'])

      // Re-liking with backend failure reverts optimistic update and alerts user
      failNextLike = true
      const ok = await act(async () => useLibraryStore.getState().toggleLikeSong('song-2', TRACKS[1]!))
      expect(ok).toBe(false)
      expect(useLibraryStore.getState().likedSongIds).not.toContain('song-2')
      expect(useUiStore.getState().libraryNotice?.type).toBe('error')
    })

    it('surfaces 409 duplicate song error cleanly in PlaylistPage Add Songs & modal', async () => {
      const user = userEvent.setup()
      useAuthStore.getState().setSession({ accessToken: 'token', user: TEST_USER })

      const pl: UserPlaylist = {
        id: 'pl-dup-1',
        name: 'Dup Guard Mix',
        description: '',
        isPublic: false,
        songIds: ['song-1'],
        tracks: [TRACKS[0]!],
        createdAt: '2025-01-01T00:00:00Z',
        updatedAt: '2025-01-01T00:00:00Z',
      }
      useLibraryStore.getState().upsertPlaylist(pl)

      api.defaults.adapter = async (config) => {
        const url = config.url ?? ''
        const method = (config.method ?? 'get').toLowerCase()
        if (url === '/playlists/public') return { data: [], status: 200, statusText: 'OK', headers: {}, config }
        if (url === '/playlists' && method === 'get') return { data: [pl], status: 200, statusText: 'OK', headers: {}, config }
        if (url === '/playlists/pl-dup-1' && method === 'get') return { data: pl, status: 200, statusText: 'OK', headers: {}, config }
        if (url === '/songs/song-1' && method === 'get') return { data: TRACKS[0]!, status: 200, statusText: 'OK', headers: {}, config }
        if (url === '/playlists/pl-dup-1/songs' && method === 'post') {
          throw makeAxiosError(409, 'Song is already in this playlist.', config)
        }
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }

      renderAt('/playlist/pl-dup-1')
      expect(await screen.findByRole('heading', { name: 'Dup Guard Mix' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /add neon signal to playlist/i }))
      const dialog = screen.getByRole('dialog', { name: /add to playlist/i })
      const playlistBtn = within(dialog).getByRole('button', { name: /dup guard mix/i })
      expect(playlistBtn).toBeInTheDocument()

      await expect(
        useLibraryStore.getState().addSongToPlaylist('pl-dup-1', 'song-1'),
      ).rejects.toBeInstanceOf(AxiosError)
    })
  })
})
