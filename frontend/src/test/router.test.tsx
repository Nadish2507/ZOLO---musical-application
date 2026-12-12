import { act, render, screen, within } from '@testing-library/react'
import { type AxiosAdapter } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import { useAuthStore } from '@/stores/authStore'
import {
  catalogueCounts,
  getAlbumPage,
  getArtistPage,
  getPlaylistPage,
  listAlbums,
  listAlbumsByRelease,
  listArtists,
  listGenres,
  listPublicPlaylists,
  listSongsByGenre,
  searchCatalogue,
  spotlightSongs,
} from '@/data/catalogSource'

function installCatalogMockAdapter(): AxiosAdapter {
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
        return { data: { message: 'Album not found.' }, status: 404, statusText: 'Not Found', headers: {}, config }
      }
      return { data: detail, status: 200, statusText: 'OK', headers: {}, config }
    }
    if (url.startsWith('/artists/')) {
      const id = decodeURIComponent(url.replace('/artists/', ''))
      const detail = getArtistPage(id)
      if (!detail) {
        return { data: { message: 'Artist not found.' }, status: 404, statusText: 'Not Found', headers: {}, config }
      }
      return { data: detail, status: 200, statusText: 'OK', headers: {}, config }
    }
    if (url === '/playlists/public') {
      return { data: listPublicPlaylists(), status: 200, statusText: 'OK', headers: {}, config }
    }
    if (url.startsWith('/playlists/public/')) {
      const id = decodeURIComponent(url.replace('/playlists/public/', ''))
      const detail = getPlaylistPage(id)
      if (!detail) {
        return {
          data: { message: 'Playlist not found.' },
          status: 404,
          statusText: 'Not Found',
          headers: {},
          config,
        }
      }
      return {
        data: {
          id: detail.playlist.id,
          name: detail.playlist.title,
          description: detail.playlist.description,
          isPublic: detail.playlist.isPublic,
          songIds: detail.tracks.map((track) => track.id),
          tracks: detail.tracks,
          createdAt: '2025-01-01T00:00:00Z',
          updatedAt: '2025-01-01T00:00:00Z',
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }
    if (url === '/admin/health') {
      return {
        data: { status: 'UP', service: 'zolo-admin' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }
    if (url === '/admin/stats') {
      return {
        data: { totalUsers: 2, totalSongs: 10, totalArtists: 4, totalAlbums: 3, totalStreams: 20 },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }
    return { data: [], status: 200, statusText: 'OK', headers: {}, config }
  }
}

function renderRoute(initialEntry: string) {
  const memoryRouter = createMemoryRouter(routes, {
    initialEntries: [initialEntry],
  })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('ZOLO router', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    useAuthStore.getState().clearSession()
    useAuthStore.setState({ isInitializing: false, hasInitialized: true })
    api.defaults.adapter = installCatalogMockAdapter()
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('renders the Home page at /', async () => {
    renderRoute('/')
    expect(await screen.findByRole('heading', { name: /your sound\. your world\./i })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /music player/i })).toBeInTheDocument()
  })

  it('renders search results at /search?q=Nova', async () => {
    renderRoute('/search?q=Nova')
    expect(await screen.findByRole('heading', { name: /results for "nova"/i })).toBeInTheDocument()
    expect(await screen.findByText('Afterglow Maps')).toBeInTheDocument()
  })

  it('renders album, artist, and curated playlist routes', async () => {
    renderRoute('/album/afterglow-maps')
    expect(await screen.findByRole('heading', { name: 'Afterglow Maps' })).toBeInTheDocument()
  })

  it('renders artist details at /artist/nova-ell', async () => {
    renderRoute('/artist/nova-ell')
    expect(await screen.findByRole('heading', { name: 'Nova Ell' })).toBeInTheDocument()
  })

  it('renders playlist details at /playlist/violet-hour', async () => {
    renderRoute('/playlist/violet-hour')
    expect(await screen.findByRole('heading', { name: 'Violet Hour' })).toBeInTheDocument()
  })

  it('renders normal public, library, auth, and settings routes cleanly', async () => {
    const cases: Array<[string, RegExp]> = [
      ['/library', /your library/i],
      ['/liked', /liked songs/i],
      ['/history', /listening history/i],
      ['/settings', /settings/i],
      ['/login', /sign in to zolo/i],
      ['/register', /join zolo/i],
    ]

    for (const [path, heading] of cases) {
      const view = renderRoute(path)
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      view.unmount()
    }
  })

  it('protects /admin and /admin/* routes across guest, ROLE_USER, ROLE_ADMIN, and logout transitions', async () => {
    // Guest visiting /admin is redirected to /login
    const guestView = renderRoute('/admin')
    expect(await screen.findByRole('heading', { level: 1, name: /sign in to zolo/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /zolo admin dashboard/i })).not.toBeInTheDocument()
    guestView.unmount()

    // ROLE_USER visiting /admin and child routes (/admin/songs, /admin/users) sees Access Denied without rendering AdminDashboardPage
    useAuthStore.getState().setSession({
      accessToken: 'user-jwt',
      user: {
        id: 10,
        email: 'test1@zolo.app',
        username: 'Test1',
        displayName: 'Test1',
        bio: null,
        roles: ['ROLE_USER'],
      },
    })

    for (const adminPath of ['/admin', '/admin/songs', '/admin/users']) {
      const userView = renderRoute(adminPath)
      expect(
        await screen.findByRole('heading', { level: 1, name: /administrator access required/i }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: /zolo admin dashboard/i })).not.toBeInTheDocument()
      const sidebar = screen.getByRole('complementary', { name: /primary sidebar/i })
      expect(within(sidebar).queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument()
      userView.unmount()
    }

    // ROLE_ADMIN opens /admin -> dashboard renders and Admin Studio link is visible
    useAuthStore.getState().setSession({
      accessToken: 'admin-jwt',
      user: {
        id: 1,
        email: 'admin@zolo.app',
        username: 'zolo_admin',
        displayName: 'Zolo Admin',
        bio: null,
        roles: ['ROLE_USER', 'ROLE_ADMIN'],
      },
    })

    const adminView = renderRoute('/admin')
    expect(await screen.findByRole('heading', { level: 1, name: /zolo admin dashboard/i })).toBeInTheDocument()
    const adminSidebar = screen.getByRole('complementary', { name: /primary sidebar/i })
    expect(within(adminSidebar).getByRole('link', { name: /admin studio/i })).toBeInTheDocument()

    // Logout while on /admin immediately removes admin dashboard and redirects to /login
    act(() => {
      useAuthStore.getState().clearSession()
    })
    expect(await screen.findByRole('heading', { level: 1, name: /sign in to zolo/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /zolo admin dashboard/i })).not.toBeInTheDocument()
    expect(within(adminSidebar).queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument()
    adminView.unmount()
  })

  it('renders NotFoundPage for unknown routes', async () => {
    renderRoute('/does-not-exist')
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to home/i })).toBeInTheDocument()
  })
})
