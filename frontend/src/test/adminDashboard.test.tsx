import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosAdapter } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as adminApi from '@/api/admin'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import { useAuthStore } from '@/stores/authStore'

function renderAdmin() {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: ['/admin'] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('Phase 5 AdminDashboardPage', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/admin/health') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { status: 'UP', service: 'zolo-admin' },
        }
      }
      if (config.url === '/admin/songs') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] }
      }
      if (config.url === '/admin/stats') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { totalUsers: 1, totalSongs: 0, totalArtists: 0, totalAlbums: 0, totalStreams: 0 },
        }
      }
      return { status: 200, statusText: 'OK', headers: {}, config, data: [] }
    })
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
    useAuthStore.setState({ isInitializing: false, hasInitialized: true })
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('switches admin tabs, builds multi-artist credits, and surfaces API errors on submit', async () => {
    const user = userEvent.setup({ delay: null })
    const spy = vi.spyOn(adminApi, 'createAdminSong').mockRejectedValueOnce(new Error('Offline'))

    renderAdmin()
    expect(await screen.findByRole('heading', { name: /zolo admin dashboard/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /songs/i }))
    await user.click(screen.getByRole('button', { name: /add artist credit/i }))
    expect(screen.getByLabelText(/credit artist 2/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/song title/i), 'Test Horizon')
    await user.click(screen.getByRole('button', { name: /create song/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i)
    spy.mockRestore()
  }, 15000)

  it('loads admin tabs for artists, albums, genres, and users', async () => {
    const user = userEvent.setup()
    renderAdmin()

    await user.click(await screen.findByRole('tab', { name: /artists/i }))
    expect(screen.getByRole('heading', { name: /create artist/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /albums/i }))
    expect(screen.getByRole('heading', { name: /create album/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /genres/i }))
    expect(screen.getByRole('heading', { name: /create genre/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /users/i }))
    expect(screen.getByRole('heading', { name: /user management/i })).toBeInTheDocument()
  })

  it('syncs live platform statistics cleanly and handles /api/admin/stats failures', async () => {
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

    let statsCall = 0
    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/admin/health') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { status: 'UP', service: 'zolo-admin' },
        }
      }
      if (config.url === '/admin/songs') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] }
      }
      if (config.url === '/admin/stats') {
        statsCall += 1
        if (statsCall === 1) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              totalUsers: 42,
              totalSongs: 120,
              totalArtists: 18,
              totalAlbums: 24,
              totalGenres: 8,
              totalStreams: 950,
            },
          }
        }
        if (statsCall === 2) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              totalUsers: 45,
              totalSongs: 125,
              totalArtists: 19,
              totalAlbums: 25,
              totalGenres: 9,
              totalStreams: 1020,
            },
          }
        }
        throw new AxiosError('Server Error', 'ERR_BAD_RESPONSE', config, undefined, {
          status: 500,
          statusText: 'Internal Server Error',
          headers: {},
          config,
          data: { message: 'Unable to query analytics aggregates.' },
        })
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`)
    })

    const user = userEvent.setup({ delay: null })
    renderAdmin()

    await waitFor(() => {
      expect(screen.getByText('42')).toBeInTheDocument()
      expect(screen.getByText('120')).toBeInTheDocument()
      expect(screen.getByText('950')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /sync live data/i }))
    expect(await screen.findByRole('status')).toHaveTextContent(/synced live platform analytics/i)
    expect(screen.getByText('45')).toBeInTheDocument()
    expect(screen.getByText('1020')).toBeInTheDocument()

    // Error state surfaced cleanly when backend fails
    await user.click(screen.getByRole('button', { name: /sync live data/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /unable to query analytics aggregates/i,
    )
  })

  it('edits an existing catalogue song with validation, cancel, save, and catalogue refresh while preserving audio', async () => {
    const updatedSong = {
      song: {
        id: 'db-song-1',
        title: 'Edited Dawn Signal',
        artistName: 'Kite District',
        artistId: 'art-2',
        artists: [{ id: 'art-2', name: 'Kite District', role: 'PRIMARY' as const, displayOrder: 1 }],
        albumId: 'alb-2',
        albumTitle: 'Static Garden',
        durationSeconds: 260,
        explicitContent: true,
        coverSeed: 'alb-2',
        artworkUrl: null,
        genreName: 'Chillwave',
        genreId: 'gen-2',
        genres: [{ id: 'gen-2', name: 'Chillwave' }],
        trackNumber: 1,
        playCount: 5,
        hasAudio: true,
      },
      releaseStatus: 'PUBLISHED',
      audio: {
        assetId: 'aud-1',
        songId: 'db-song-1',
        storageProvider: 'cloudinary',
        storageObjectKey: 'zolo/audio/db-song-1/x.wav',
        originalFilename: 'x.wav',
        mimeType: 'audio/wav',
        audioFormat: 'WAV' as const,
        fileSizeBytes: 1024,
        durationSeconds: 260,
        sha256Checksum: 'b'.repeat(64),
        uploadStatus: 'READY' as const,
        failureReason: null,
        createdAt: '2026-12-12T00:00:00Z',
        updatedAt: '2026-12-12T00:00:00Z',
      },
    }

    let songsFetchCount = 0
    let savedUpdated = false
    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/admin/health') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { status: 'UP', service: 'zolo-admin' },
        }
      }
      if (config.url === '/admin/stats') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { totalUsers: 1, totalSongs: 1, totalArtists: 2, totalAlbums: 2, totalStreams: 5 },
        }
      }
      if (config.url === '/admin/catalog/options') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            artists: [
              { id: 'art-1', name: 'Nova Ell', verified: true },
              { id: 'art-2', name: 'Kite District', verified: false },
            ],
            albums: [
              { id: 'alb-1', title: 'Afterglow Maps', artistId: 'art-1', releaseYear: 2025, albumType: 'ALBUM' },
              { id: 'alb-2', title: 'Static Garden', artistId: 'art-2', releaseYear: 2026, albumType: 'EP' },
            ],
            genres: [
              { id: 'gen-1', name: 'Synthwave' },
              { id: 'gen-2', name: 'Chillwave' },
            ],
          },
        }
      }
      if (config.url === '/admin/songs' && config.method === 'get') {
        songsFetchCount += 1
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: [
            savedUpdated
              ? updatedSong
              : {
                  ...updatedSong,
                  song: {
                    ...updatedSong.song,
                    title: 'Original Dawn',
                    artistName: 'Nova Ell',
                    artistId: 'art-1',
                    artists: [{ id: 'art-1', name: 'Nova Ell', role: 'PRIMARY', displayOrder: 1 }],
                    albumId: 'alb-1',
                    albumTitle: 'Afterglow Maps',
                    durationSeconds: 180,
                    explicitContent: false,
                    genreId: 'gen-1',
                    genreName: 'Synthwave',
                  },
                },
          ],
        }
      }
      if (config.url === '/admin/songs/db-song-1' && config.method === 'put') {
        savedUpdated = true
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: updatedSong,
        }
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`)
    })

    const user = userEvent.setup({ delay: null })
    renderAdmin()

    await user.click(await screen.findByRole('tab', { name: /songs/i }))
    expect(await screen.findByRole('button', { name: /edit song original dawn/i })).toBeInTheDocument()

    // Cancel discards changes without calling PUT
    await user.click(screen.getByRole('button', { name: /edit song original dawn/i }))
    const dialog = screen.getByRole('dialog', { name: /edit catalogue song/i })
    expect(within(dialog).getByText(/ready \(preserved on save\)/i)).toBeInTheDocument()
    const titleInput = within(dialog).getByLabelText(/edit song title/i)
    await user.clear(titleInput)
    await user.type(titleInput, 'Aborted Rename')
    await user.click(within(dialog).getByRole('button', { name: /^cancel$/i }))
    expect(screen.queryByRole('dialog', { name: /edit catalogue song/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Aborted Rename')).not.toBeInTheDocument()

    // Reopen, validate short title, then save valid metadata update
    await user.click(screen.getByRole('button', { name: /edit song original dawn/i }))
    const editDialog = screen.getByRole('dialog', { name: /edit catalogue song/i })
    const editTitleInput = within(editDialog).getByLabelText(/edit song title/i)
    await user.clear(editTitleInput)
    await user.type(editTitleInput, 'A')
    await user.click(within(editDialog).getByRole('button', { name: /save changes/i }))
    expect(within(editDialog).getByRole('alert')).toHaveTextContent(/at least 2 characters/i)

    await user.clear(editTitleInput)
    await user.type(editTitleInput, 'Edited Dawn Signal')
    await user.selectOptions(within(editDialog).getByLabelText(/edit album/i), 'alb-2')
    await user.selectOptions(within(editDialog).getByLabelText(/edit genre/i), 'gen-2')
    await user.selectOptions(within(editDialog).getByLabelText(/edit credit artist 1/i), 'art-2')
    await user.click(within(editDialog).getByRole('button', { name: /save changes/i }))

    expect(await screen.findByRole('status')).toHaveTextContent(/updated "Edited Dawn Signal"/i)
    expect(screen.queryByRole('dialog', { name: /edit catalogue song/i })).not.toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /edit song edited dawn signal/i })).toBeInTheDocument()
    expect(songsFetchCount).toBeGreaterThanOrEqual(2)
  })
})
