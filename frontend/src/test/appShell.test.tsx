import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/api/auth'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import { listPublicPlaylists, spotlightSongs } from '@/data/catalogSource'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'
import type { UserPlaylist } from '@/types/library'

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('ZOLO AppShell & Phase 3 interactions', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    useAuthStore.getState().clearSession()
    useUiStore.setState({
      mobileNavOpen: false,
      queueOpen: false,
      createPlaylistModalOpen: false,
      libraryNotice: null,
    })
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === '/auth/refresh') {
        return {
          data: {
            accessToken: 'restored-admin-jwt',
            user: {
              id: 1,
              email: 'admin@zolo.app',
              username: 'zolo_admin',
              displayName: 'ZOLO Admin',
              bio: null,
              roles: ['ROLE_USER', 'ROLE_ADMIN'],
            },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === '/auth/me') {
        return {
          data: {
            id: 1,
            email: 'admin@zolo.app',
            username: 'zolo_admin',
            displayName: 'ZOLO Admin',
            bio: null,
            roles: ['ROLE_USER', 'ROLE_ADMIN'],
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === '/playlists/public') {
        return { data: listPublicPlaylists(), status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/catalog/overview') {
        return {
          data: {
            counts: { songCount: 0, albumCount: 0, artistCount: 0, playlistCount: 0, genreCount: 0 },
            trendingSongs: spotlightSongs(),
            newReleases: [],
            featuredAlbums: [],
            popularArtists: [],
            recommendedPlaylists: [],
            genres: [],
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      return { data: [], status: 200, statusText: 'OK', headers: {}, config }
    }
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('navigates via the global search input', async () => {
    const user = userEvent.setup()
    renderAt('/')

    const searchInput = screen.getByRole('searchbox', { name: /global music search/i })
    await user.type(searchInput, 'Afterglow{enter}')

    expect(await screen.findByRole('heading', { name: /results for "afterglow"/i })).toBeInTheDocument()
  })

  it('opens and closes the mobile navigation drawer', async () => {
    const user = userEvent.setup()
    renderAt('/')

    await user.click(screen.getByRole('button', { name: /open navigation menu/i }))
    expect(screen.getByRole('dialog', { name: /mobile navigation drawer/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /close menu/i }))
    expect(screen.queryByRole('dialog', { name: /mobile navigation drawer/i })).not.toBeInTheDocument()
  })

  it('creates a playlist from the sidebar and navigates to it when authenticated', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'test-token',
      user: {
        id: 1,
        email: 'listener@zolo.app',
        username: 'listener',
        displayName: 'ZOLO Listener',
        bio: null,
        roles: ['ROLE_USER'],
      },
    })

    const createdPlaylist: UserPlaylist = {
      id: 'pl-late-coding-1',
      name: 'Late Coding',
      description: '',
      isPublic: false,
      songIds: [],
      tracks: [],
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    }

    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      const method = (config.method ?? 'get').toLowerCase()
      if (url === '/auth/refresh') {
        return {
          data: {
            accessToken: 'restored-admin-jwt',
            user: {
              id: 1,
              email: 'admin@zolo.app',
              username: 'zolo_admin',
              displayName: 'ZOLO Admin',
              bio: null,
              roles: ['ROLE_USER', 'ROLE_ADMIN'],
            },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === '/auth/me') {
        return {
          data: {
            id: 1,
            email: 'admin@zolo.app',
            username: 'zolo_admin',
            displayName: 'ZOLO Admin',
            bio: null,
            roles: ['ROLE_USER', 'ROLE_ADMIN'],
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
      if (url === '/playlists' && method === 'post') {
        return { data: createdPlaylist, status: 201, statusText: 'Created', headers: {}, config }
      }
      if (url === `/playlists/${createdPlaylist.id}` && method === 'get') {
        return { data: createdPlaylist, status: 200, statusText: 'OK', headers: {}, config }
      }
      return { data: [], status: 200, statusText: 'OK', headers: {}, config }
    }

    const user = userEvent.setup()
    renderAt('/')

    await user.click(screen.getByRole('button', { name: /create playlist/i }))
    const input = screen.getByRole('textbox', { name: /new playlist name/i })
    await user.type(input, 'Late Coding')
    await user.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByRole('heading', { name: 'Late Coding' })).toBeInTheDocument()
  })

  it('shows API-unavailable error on login without simulating a session', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(authApi, 'login').mockRejectedValueOnce(new Error('Network Error'))
    renderAt('/login')

    await user.type(await screen.findByLabelText(/^username or email$/i), 'listener@zolo.app')
    await user.type(screen.getByLabelText(/^password$/i), 'secret123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i)
    expect(useAuthStore.getState().user).toBeNull()
    spy.mockRestore()
  })

  it('shows Admin Studio link only for ROLE_ADMIN across sidebar and mobile nav, highlights active state, and hides on logout', async () => {
    const user = userEvent.setup()
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === '/auth/refresh') {
        return {
          data: {
            accessToken: 'restored-admin-jwt',
            user: {
              id: 1,
              email: 'admin@zolo.app',
              username: 'zolo_admin',
              displayName: 'ZOLO Admin',
              bio: null,
              roles: ['ROLE_USER', 'ROLE_ADMIN'],
            },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === '/auth/me') {
        return {
          data: {
            id: 1,
            email: 'admin@zolo.app',
            username: 'zolo_admin',
            displayName: 'ZOLO Admin',
            bio: null,
            roles: ['ROLE_USER', 'ROLE_ADMIN'],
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
      if (url === '/admin/health') {
        return {
          data: { status: 'UP', service: 'zolo-admin' },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === '/admin/songs') {
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/admin/stats') {
        return {
          data: { totalUsers: 1, totalSongs: 0, totalArtists: 0, totalAlbums: 0, totalStreams: 0 },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      return { data: [], status: 200, statusText: 'OK', headers: {}, config }
    }

    renderAt('/')

    // 1. Hidden for guests in desktop sidebar and mobile drawer
    const sidebar = screen.getByRole('complementary', { name: /primary sidebar/i })
    expect(within(sidebar).queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /open navigation menu/i }))
    const drawer = screen.getByRole('dialog', { name: /mobile navigation drawer/i })
    expect(within(drawer).queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument()
    await user.click(within(drawer).getByRole('button', { name: /close menu/i }))

    // 2. Hidden for regular ROLE_USER accounts
    act(() => {
      useAuthStore.getState().setSession({
        accessToken: 'user-jwt',
        user: {
          id: 2,
          email: 'listener@zolo.app',
          username: 'listener',
          displayName: 'ZOLO Listener',
          bio: null,
          roles: ['ROLE_USER'],
        },
      })
    })
    expect(within(sidebar).queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /open navigation menu/i }))
    const userDrawer = screen.getByRole('dialog', { name: /mobile navigation drawer/i })
    expect(within(userDrawer).queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument()
    await user.click(within(userDrawer).getByRole('button', { name: /close menu/i }))

    // 3. Immediately appears when ROLE_ADMIN logs in and navigates to /admin with active highlight
    act(() => {
      useAuthStore.getState().setSession({
        accessToken: 'admin-jwt',
        user: {
          id: 1,
          email: 'admin@zolo.app',
          username: 'zolo_admin',
          displayName: 'ZOLO Admin',
          bio: null,
          roles: ['ROLE_USER', 'ROLE_ADMIN'],
        },
      })
    })

    const mainNav = within(sidebar).getByRole('navigation', { name: /main navigation/i })
    const adminSidebarLink = within(mainNav).getByRole('link', { name: /admin studio/i })
    expect(adminSidebarLink).toHaveAttribute('href', '/admin')

    await user.click(screen.getByRole('button', { name: /open navigation menu/i }))
    const adminDrawer = screen.getByRole('dialog', { name: /mobile navigation drawer/i })
    expect(within(adminDrawer).getByRole('link', { name: /admin studio/i })).toHaveAttribute('href', '/admin')
    await user.click(within(adminDrawer).getByRole('button', { name: /close menu/i }))

    await user.click(adminSidebarLink)
    expect(await screen.findByRole('heading', { name: /zolo admin dashboard/i })).toBeInTheDocument()
    expect(adminSidebarLink).toHaveAttribute('aria-current', 'page')
    expect(adminSidebarLink.className).toContain('border-accent/35')

    // 4. Immediately disappears after logout
    act(() => {
      useAuthStore.getState().clearSession()
    })
    expect(within(sidebar).queryByRole('link', { name: /admin studio/i })).not.toBeInTheDocument()

    // 5. Appears after session restoration (/auth/refresh + /auth/me)
    useAuthStore.setState({ hasInitialized: false, isInitializing: false })
    await act(async () => {
      await useAuthStore.getState().initializeAuth()
    })
    expect(within(mainNav).getByRole('link', { name: /admin studio/i })).toHaveAttribute('href', '/admin')
  })
})
