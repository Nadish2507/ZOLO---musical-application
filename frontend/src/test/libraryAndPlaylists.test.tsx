import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import { listSongCards } from '@/data/catalogSource'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'
import type { UserPlaylist } from '@/types/library'

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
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

describe('Phase 5 & 10A Playlists, Library, Liked & History', () => {
  const originalAdapter = api.defaults.adapter
  const allSongs = listSongCards()
  const songsById = new Map(allSongs.map((s) => [s.id, s]))

  let dbPlaylists: UserPlaylist[] = []
  let dbLikedIds: string[] = []

  function installStatefulAdapter(): AxiosAdapter {
    return async (config) => {
      const url = config.url ?? ''
      const method = (config.method ?? 'get').toLowerCase()

      if (url === '/playlists/public') {
        return { data: [], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/songs') {
        return { data: allSongs, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/library/likes' && method === 'get') {
        const liked = dbLikedIds.flatMap((id) => {
          const song = songsById.get(id)
          return song ? [song] : []
        })
        return { data: liked, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url.startsWith('/library/likes/') && method === 'post') {
        const id = decodeURIComponent(url.replace('/library/likes/', ''))
        if (!dbLikedIds.includes(id)) dbLikedIds = [id, ...dbLikedIds]
        return { data: { songId: id, liked: true }, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url.startsWith('/library/likes/') && method === 'delete') {
        const id = decodeURIComponent(url.replace('/library/likes/', ''))
        dbLikedIds = dbLikedIds.filter((item) => item !== id)
        return { data: null, status: 204, statusText: 'No Content', headers: {}, config }
      }
      if (url === '/playlists' && method === 'get') {
        return { data: dbPlaylists, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === '/playlists' && method === 'post') {
        const body = JSON.parse(String(config.data ?? '{}')) as {
          name: string
          description?: string
          isPublic?: boolean
        }
        const created: UserPlaylist = {
          id: `pl-${dbPlaylists.length + 1}`,
          name: body.name,
          description: body.description ?? '',
          isPublic: Boolean(body.isPublic),
          songIds: [],
          tracks: [],
          createdAt: '2025-01-01T00:00:00Z',
          updatedAt: '2025-01-01T00:00:00Z',
        }
        dbPlaylists = [created, ...dbPlaylists]
        return { data: created, status: 201, statusText: 'Created', headers: {}, config }
      }
      if (url.startsWith('/playlists/') && url.endsWith('/songs/reorder') && method === 'put') {
        const id = url.split('/')[2]!
        const { fromIndex, toIndex } = JSON.parse(String(config.data ?? '{}')) as {
          fromIndex: number
          toIndex: number
        }
        dbPlaylists = dbPlaylists.map((pl) => {
          if (pl.id !== id) return pl
          const nextIds = [...pl.songIds]
          const [moved] = nextIds.splice(fromIndex, 1)
          if (moved) nextIds.splice(toIndex, 0, moved)
          const tracks = nextIds.flatMap((sid) => {
            const s = songsById.get(sid)
            return s ? [s] : []
          })
          return { ...pl, songIds: nextIds, tracks }
        })
        return { data: dbPlaylists.find((p) => p.id === id)!, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url.includes('/songs/') && url.startsWith('/playlists/') && method === 'delete') {
        const parts = url.split('/')
        const id = parts[2]!
        const songId = decodeURIComponent(parts[4]!)
        dbPlaylists = dbPlaylists.map((pl) => {
          if (pl.id !== id) return pl
          const nextIds = pl.songIds.filter((s) => s !== songId)
          const tracks = nextIds.flatMap((sid) => {
            const s = songsById.get(sid)
            return s ? [s] : []
          })
          return { ...pl, songIds: nextIds, tracks }
        })
        return { data: dbPlaylists.find((p) => p.id === id)!, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url.endsWith('/songs') && url.startsWith('/playlists/') && method === 'post') {
        const id = url.split('/')[2]!
        const { songId } = JSON.parse(String(config.data ?? '{}')) as { songId: string }
        dbPlaylists = dbPlaylists.map((pl) => {
          if (pl.id !== id) return pl
          if (pl.songIds.includes(songId)) return pl
          const nextIds = [...pl.songIds, songId]
          const tracks = nextIds.flatMap((sid) => {
            const s = songsById.get(sid)
            return s ? [s] : []
          })
          return { ...pl, songIds: nextIds, tracks }
        })
        return { data: dbPlaylists.find((p) => p.id === id)!, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url.startsWith('/playlists/') && method === 'get') {
        const id = decodeURIComponent(url.replace('/playlists/', ''))
        const found = dbPlaylists.find((pl) => pl.id === id)
        if (!found) {
          throw makeAxiosError(404, 'Playlist not found.', config)
        }
        return { data: found, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url.startsWith('/playlists/') && method === 'put') {
        const id = decodeURIComponent(url.replace('/playlists/', ''))
        const body = JSON.parse(String(config.data ?? '{}')) as {
          name: string
          description?: string
          isPublic?: boolean
        }
        dbPlaylists = dbPlaylists.map((pl) =>
          pl.id === id
            ? {
                ...pl,
                name: body.name,
                description: body.description ?? pl.description,
                isPublic: body.isPublic ?? pl.isPublic,
              }
            : pl,
        )
        return { data: dbPlaylists.find((p) => p.id === id)!, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url.startsWith('/playlists/') && method === 'delete') {
        const id = decodeURIComponent(url.replace('/playlists/', ''))
        dbPlaylists = dbPlaylists.filter((pl) => pl.id !== id)
        return { data: null, status: 204, statusText: 'No Content', headers: {}, config }
      }
      return { data: [], status: 200, statusText: 'OK', headers: {}, config }
    }
  }

  beforeEach(() => {
    window.localStorage.clear()
    dbPlaylists = []
    dbLikedIds = []
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
    useAuthStore.getState().setSession({
      accessToken: 'test-jwt-token',
      user: {
        id: 1,
        email: 'listener@zolo.app',
        username: 'listener',
        displayName: 'ZOLO Listener',
        bio: null,
        roles: ['ROLE_USER'],
      },
    })
    useUiStore.setState({
      mobileNavOpen: false,
      queueOpen: false,
      fullscreenPlayerOpen: false,
      createPlaylistModalOpen: false,
      addToPlaylistSongId: null,
      sleepTimerEndsAt: null,
      sleepTimerMinutes: null,
      libraryNotice: null,
    })
    api.defaults.adapter = installStatefulAdapter()
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    useAuthStore.getState().clearSession()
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
    const addButtons = await screen.findAllByRole('button', { name: /^add$/i })
    await user.click(addButtons[0]!)
    await user.click(addButtons[1]!)

    const playlist = useLibraryStore.getState().playlists[0]!
    expect(playlist.songIds).toHaveLength(2)
    const firstId = playlist.songIds[0]!
    const secondId = playlist.songIds[1]!

    const moveUpButtons = await screen.findAllByRole('button', { name: /up in playlist/i })
    await user.click(moveUpButtons[1]!)
    expect(useLibraryStore.getState().playlists[0]!.songIds).toEqual([secondId, firstId])

    await user.click(screen.getByRole('button', { name: /private/i }))
    expect(useLibraryStore.getState().playlists[0]!.isPublic).toBe(true)

    await user.click(screen.getByRole('button', { name: /rename/i }))
    const editInput = screen.getByLabelText(/edit playlist name/i)
    await user.clear(editInput)
    await user.type(editInput, 'After Hours')
    await user.click(screen.getByRole('button', { name: /save changes/i }))
    expect(await screen.findByRole('heading', { name: 'After Hours' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /delete/i }))
    expect(await screen.findByRole('heading', { name: /your library/i })).toBeInTheDocument()
    expect(useLibraryStore.getState().playlists).toHaveLength(0)
  }, 15000)

  it('renders LikedSongsPage and HistoryPage with backend likes, filtering and clear actions', async () => {
    const user = userEvent.setup()
    await useLibraryStore.getState().toggleLikeSong('glass-harbor', songsById.get('glass-harbor'))
    await useLibraryStore.getState().toggleLikeSong('window-seat', songsById.get('window-seat'))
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
