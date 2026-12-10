import { create } from 'zustand'
import { getErrorMessage } from '@/api/errors'
import * as libraryApi from '@/api/library'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import type { SongCard } from '@/types/catalog'
import type {
  ListeningHistoryEntry,
  UserPlaylist,
  UserSettings,
} from '@/types/library'

const STORAGE_KEY = 'zolo.library.v1'
const MAX_HISTORY_ENTRIES = 50
const MAX_SEARCH_HISTORY = 10

interface PersistedLibrary {
  followedArtistIds: string[]
  savedAlbumIds: string[]
  savedPlaylistIds: string[]
  history: ListeningHistoryEntry[]
  searchHistory: string[]
  settings: UserSettings
}

const DEFAULT_SETTINGS: UserSettings = {
  streamingQuality: '320',
  autoplayNext: true,
  defaultSleepMinutes: null,
}

const DEFAULT_PERSISTED: PersistedLibrary = {
  followedArtistIds: [],
  savedAlbumIds: [],
  savedPlaylistIds: [],
  history: [],
  searchHistory: [],
  settings: DEFAULT_SETTINGS,
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function readStoredLibrary(): PersistedLibrary {
  if (typeof window === 'undefined') {
    return DEFAULT_PERSISTED
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return DEFAULT_PERSISTED
    }
    const parsed = JSON.parse(raw) as Partial<PersistedLibrary>
    const rawQuality = parsed.settings?.streamingQuality
    const streamingQuality =
      rawQuality === '96' || rawQuality === '160' || rawQuality === '320'
        ? rawQuality
        : DEFAULT_SETTINGS.streamingQuality
    const rawSleep = parsed.settings?.defaultSleepMinutes
    const defaultSleepMinutes =
      typeof rawSleep === 'number' && Number.isFinite(rawSleep) && rawSleep > 0 ? rawSleep : null

    return {
      followedArtistIds: stringArray(parsed.followedArtistIds),
      savedAlbumIds: stringArray(parsed.savedAlbumIds),
      savedPlaylistIds: stringArray(parsed.savedPlaylistIds),
      history: Array.isArray(parsed.history)
        ? parsed.history.filter(
            (item): item is ListeningHistoryEntry =>
              Boolean(item && typeof item.sessionId === 'string' && typeof item.songId === 'string'),
          )
        : [],
      searchHistory: stringArray(parsed.searchHistory),
      settings: {
        streamingQuality,
        autoplayNext:
          typeof parsed.settings?.autoplayNext === 'boolean'
            ? parsed.settings.autoplayNext
            : DEFAULT_SETTINGS.autoplayNext,
        defaultSleepMinutes,
      },
    }
  } catch {
    return DEFAULT_PERSISTED
  }
}

function writeStoredLibrary(data: PersistedLibrary): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

interface LibraryState extends PersistedLibrary {
  likedSongIds: string[]
  likedSongs: SongCard[]
  likesLoading: boolean
  likesLoaded: boolean
  likesError: string | null
  playlists: UserPlaylist[]
  playlistsLoading: boolean
  playlistsLoaded: boolean
  playlistsError: string | null

  hydrateUserLibrary: () => Promise<void>
  clearUserLibrary: () => void
  loadLikedSongs: () => Promise<SongCard[]>
  loadUserPlaylists: () => Promise<UserPlaylist[]>
  toggleLikeSong: (songId: string, song?: SongCard) => Promise<boolean>

  toggleFollowArtist: (artistId: string) => void
  toggleSaveAlbum: (albumId: string) => void
  toggleSavePlaylist: (playlistId: string) => void

  upsertPlaylist: (playlist: UserPlaylist) => void
  createPlaylist: (name: string, description?: string, isPublic?: boolean) => Promise<UserPlaylist>
  renamePlaylist: (
    playlistId: string,
    name: string,
    description?: string,
    isPublic?: boolean,
  ) => Promise<UserPlaylist>
  togglePlaylistVisibility: (playlistId: string) => Promise<UserPlaylist>
  deletePlaylist: (playlistId: string) => Promise<void>
  addSongToPlaylist: (playlistId: string, songId: string) => Promise<UserPlaylist>
  removeSongFromPlaylist: (playlistId: string, songId: string) => Promise<UserPlaylist>
  reorderPlaylistSong: (
    playlistId: string,
    fromIndex: number,
    toIndex: number,
  ) => Promise<UserPlaylist>

  recordHistory: (songId: string, sessionId?: string) => ListeningHistoryEntry
  clearHistory: () => void
  addSearchHistory: (query: string) => void
  removeSearchHistory: (query: string) => void
  clearSearchHistory: () => void
  updateSettings: (patch: Partial<UserSettings>) => void
  resetLibrary: () => void
}

function persistFromState(state: LibraryState): void {
  writeStoredLibrary({
    followedArtistIds: state.followedArtistIds,
    savedAlbumIds: state.savedAlbumIds,
    savedPlaylistIds: state.savedPlaylistIds,
    history: state.history,
    searchHistory: state.searchHistory,
    settings: state.settings,
  })
}

function requireAuthenticatedLibraryUser(actionLabel: string): void {
  if (!useAuthStore.getState().isAuthenticated) {
    useUiStore.getState().showLibraryNotice({
      type: 'info',
      message: `Sign in to ${actionLabel} in your ZOLO library.`,
      actionTo: '/login',
      actionLabel: 'Sign in',
    })
    throw new Error('Authentication is required.')
  }
}

const initial = readStoredLibrary()

/** Manages backend-synced user likes & playlists plus local history, search history, and settings. */
export const useLibraryStore = create<LibraryState>((set, get) => ({
  ...initial,
  likedSongIds: [],
  likedSongs: [],
  likesLoading: false,
  likesLoaded: false,
  likesError: null,
  playlists: [],
  playlistsLoading: false,
  playlistsLoaded: false,
  playlistsError: null,

  hydrateUserLibrary: async () => {
    if (!useAuthStore.getState().isAuthenticated) {
      get().clearUserLibrary()
      return
    }
    await Promise.allSettled([get().loadLikedSongs(), get().loadUserPlaylists()])
  },

  clearUserLibrary: () =>
    set({
      likedSongIds: [],
      likedSongs: [],
      likesLoading: false,
      likesLoaded: false,
      likesError: null,
      playlists: [],
      playlistsLoading: false,
      playlistsLoaded: false,
      playlistsError: null,
    }),

  loadLikedSongs: async () => {
    if (!useAuthStore.getState().isAuthenticated) {
      set({
        likedSongIds: [],
        likedSongs: [],
        likesLoading: false,
        likesLoaded: false,
        likesError: null,
      })
      return []
    }
    set({ likesLoading: true, likesError: null })
    try {
      const songs = await libraryApi.fetchLikedSongsApi()
      set({
        likedSongs: songs,
        likedSongIds: songs.map((song) => song.id),
        likesLoading: false,
        likesLoaded: true,
        likesError: null,
      })
      return songs
    } catch (error) {
      set({
        likesLoading: false,
        likesError: getErrorMessage(error),
      })
      return []
    }
  },

  loadUserPlaylists: async () => {
    if (!useAuthStore.getState().isAuthenticated) {
      set({
        playlists: [],
        playlistsLoading: false,
        playlistsLoaded: false,
        playlistsError: null,
      })
      return []
    }
    set({ playlistsLoading: true, playlistsError: null })
    try {
      const playlists = await libraryApi.fetchUserPlaylists()
      set({
        playlists,
        playlistsLoading: false,
        playlistsLoaded: true,
        playlistsError: null,
      })
      return playlists
    } catch (error) {
      set({
        playlistsLoading: false,
        playlistsError: getErrorMessage(error),
      })
      return []
    }
  },

  toggleLikeSong: async (songId, song) => {
    if (!useAuthStore.getState().isAuthenticated) {
      useUiStore.getState().showLibraryNotice({
        type: 'info',
        message: 'Sign in to save favorites to your ZOLO library.',
        actionTo: '/login',
        actionLabel: 'Sign in',
      })
      return false
    }

    const prevIds = get().likedSongIds
    const prevSongs = get().likedSongs
    const wasLiked = prevIds.includes(songId)

    const nextIds = wasLiked
      ? prevIds.filter((id) => id !== songId)
      : [songId, ...prevIds]

    const nextSongs = wasLiked
      ? prevSongs.filter((item) => item.id !== songId)
      : song
        ? [song, ...prevSongs.filter((item) => item.id !== songId)]
        : prevSongs

    set({
      likedSongIds: nextIds,
      likedSongs: nextSongs,
      likesError: null,
    })

    try {
      if (wasLiked) {
        await libraryApi.unlikeSongApi(songId)
      } else {
        await libraryApi.likeSongApi(songId)
        if (!song) {
          void get().loadLikedSongs()
        }
      }
      return true
    } catch (error) {
      const message = getErrorMessage(error)
      set({
        likedSongIds: prevIds,
        likedSongs: prevSongs,
        likesError: message,
      })
      useUiStore.getState().showLibraryNotice({
        type: 'error',
        message,
      })
      return false
    }
  },

  toggleFollowArtist: (artistId) => {
    set((state) => {
      const exists = state.followedArtistIds.includes(artistId)
      const followedArtistIds = exists
        ? state.followedArtistIds.filter((id) => id !== artistId)
        : [artistId, ...state.followedArtistIds]
      persistFromState({ ...state, followedArtistIds })
      return { followedArtistIds }
    })
  },

  toggleSaveAlbum: (albumId) => {
    set((state) => {
      const exists = state.savedAlbumIds.includes(albumId)
      const savedAlbumIds = exists
        ? state.savedAlbumIds.filter((id) => id !== albumId)
        : [albumId, ...state.savedAlbumIds]
      persistFromState({ ...state, savedAlbumIds })
      return { savedAlbumIds }
    })
  },

  toggleSavePlaylist: (playlistId) => {
    set((state) => {
      const exists = state.savedPlaylistIds.includes(playlistId)
      const savedPlaylistIds = exists
        ? state.savedPlaylistIds.filter((id) => id !== playlistId)
        : [playlistId, ...state.savedPlaylistIds]
      persistFromState({ ...state, savedPlaylistIds })
      return { savedPlaylistIds }
    })
  },

  upsertPlaylist: (playlist) => {
    set((state) => {
      const exists = state.playlists.some((item) => item.id === playlist.id)
      const playlists = exists
        ? state.playlists.map((item) => (item.id === playlist.id ? playlist : item))
        : [playlist, ...state.playlists]
      return { playlists }
    })
  },

  createPlaylist: async (name, description = '', isPublic = false) => {
    requireAuthenticatedLibraryUser('create playlists')
    const created = await libraryApi.createPlaylistApi({
      name: name.trim(),
      description: description.trim(),
      isPublic,
    })
    set((state) => ({
      playlists: [created, ...state.playlists.filter((p) => p.id !== created.id)],
      playlistsLoaded: true,
      playlistsError: null,
    }))
    return created
  },

  renamePlaylist: async (playlistId, name, description, isPublic) => {
    requireAuthenticatedLibraryUser('rename playlists')
    const existing = get().playlists.find((item) => item.id === playlistId)
    const updated = await libraryApi.updatePlaylistApi(playlistId, {
      name: name.trim(),
      description: description !== undefined ? description.trim() : existing?.description,
      isPublic: isPublic !== undefined ? isPublic : existing?.isPublic,
    })
    get().upsertPlaylist(updated)
    return updated
  },

  togglePlaylistVisibility: async (playlistId) => {
    requireAuthenticatedLibraryUser('update playlist visibility')
    const target = get().playlists.find((item) => item.id === playlistId)
    if (!target) {
      throw new Error('Playlist not found.')
    }
    const updated = await libraryApi.updatePlaylistApi(playlistId, {
      name: target.name,
      description: target.description,
      isPublic: !target.isPublic,
    })
    get().upsertPlaylist(updated)
    return updated
  },

  deletePlaylist: async (playlistId) => {
    requireAuthenticatedLibraryUser('delete playlists')
    await libraryApi.deletePlaylistApi(playlistId)
    set((state) => ({
      playlists: state.playlists.filter((playlist) => playlist.id !== playlistId),
    }))
  },

  addSongToPlaylist: async (playlistId, songId) => {
    requireAuthenticatedLibraryUser('add songs to playlists')
    const updated = await libraryApi.addSongToPlaylistApi(playlistId, songId)
    get().upsertPlaylist(updated)
    return updated
  },

  removeSongFromPlaylist: async (playlistId, songId) => {
    requireAuthenticatedLibraryUser('remove songs from playlists')
    const updated = await libraryApi.removeSongFromPlaylistApi(playlistId, songId)
    get().upsertPlaylist(updated)
    return updated
  },

  reorderPlaylistSong: async (playlistId, fromIndex, toIndex) => {
    requireAuthenticatedLibraryUser('reorder playlist songs')
    const updated = await libraryApi.reorderPlaylistSongsApi(playlistId, fromIndex, toIndex)
    get().upsertPlaylist(updated)
    return updated
  },

  recordHistory: (songId, sessionId) => {
    const resolvedSessionId = sessionId ?? createId('play')
    const existing = get().history.find((item) => item.sessionId === resolvedSessionId)
    if (existing) {
      return existing
    }
    const entry: ListeningHistoryEntry = {
      sessionId: resolvedSessionId,
      songId,
      playedAt: new Date().toISOString(),
    }
    set((state) => {
      if (state.history.some((item) => item.sessionId === resolvedSessionId)) {
        return state
      }
      const history = [entry, ...state.history].slice(0, MAX_HISTORY_ENTRIES)
      persistFromState({ ...state, history })
      return { history }
    })
    return entry
  },

  clearHistory: () => {
    const state = get()
    persistFromState({ ...state, history: [] })
    set({ history: [] })
  },

  addSearchHistory: (query) => {
    const trimmed = query.trim()
    if (!trimmed) {
      return
    }
    set((state) => {
      const filtered = state.searchHistory.filter(
        (item) => item.toLowerCase() !== trimmed.toLowerCase(),
      )
      const searchHistory = [trimmed, ...filtered].slice(0, MAX_SEARCH_HISTORY)
      persistFromState({ ...state, searchHistory })
      return { searchHistory }
    })
  },

  removeSearchHistory: (query) => {
    set((state) => {
      const searchHistory = state.searchHistory.filter((item) => item !== query)
      persistFromState({ ...state, searchHistory })
      return { searchHistory }
    })
  },

  clearSearchHistory: () => {
    const state = get()
    persistFromState({ ...state, searchHistory: [] })
    set({ searchHistory: [] })
  },

  updateSettings: (patch) => {
    set((state) => {
      const settings = { ...state.settings, ...patch }
      persistFromState({ ...state, settings })
      return { settings }
    })
  },

  resetLibrary: () => {
    writeStoredLibrary(DEFAULT_PERSISTED)
    set({
      ...DEFAULT_PERSISTED,
      likedSongIds: [],
      likedSongs: [],
      likesLoading: false,
      likesLoaded: false,
      likesError: null,
      playlists: [],
      playlistsLoading: false,
      playlistsLoaded: false,
      playlistsError: null,
    })
  },
}))
