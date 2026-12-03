import { create } from 'zustand'
import type {
  ListeningHistoryEntry,
  UserPlaylist,
  UserSettings,
} from '@/types/library'

const STORAGE_KEY = 'zolo.library.v1'
const MAX_HISTORY_ENTRIES = 50
const MAX_SEARCH_HISTORY = 10

interface PersistedLibrary {
  likedSongIds: string[]
  followedArtistIds: string[]
  savedAlbumIds: string[]
  savedPlaylistIds: string[]
  playlists: UserPlaylist[]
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
  likedSongIds: [],
  followedArtistIds: [],
  savedAlbumIds: [],
  savedPlaylistIds: [],
  playlists: [],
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
      likedSongIds: stringArray(parsed.likedSongIds),
      followedArtistIds: stringArray(parsed.followedArtistIds),
      savedAlbumIds: stringArray(parsed.savedAlbumIds),
      savedPlaylistIds: stringArray(parsed.savedPlaylistIds),
      playlists: Array.isArray(parsed.playlists)
        ? parsed.playlists
            .filter((item): item is UserPlaylist => Boolean(item && typeof item.id === 'string' && typeof item.name === 'string'))
            .map((item) => ({
              ...item,
              songIds: stringArray(item.songIds),
              isPublic: Boolean(item.isPublic),
            }))
        : [],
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
  toggleLikeSong: (songId: string) => void
  toggleFollowArtist: (artistId: string) => void
  toggleSaveAlbum: (albumId: string) => void
  toggleSavePlaylist: (playlistId: string) => void
  createPlaylist: (name: string, description?: string, isPublic?: boolean) => UserPlaylist
  renamePlaylist: (
    playlistId: string,
    name: string,
    description?: string,
    isPublic?: boolean,
  ) => void
  togglePlaylistVisibility: (playlistId: string) => void
  deletePlaylist: (playlistId: string) => void
  addSongToPlaylist: (playlistId: string, songId: string) => void
  removeSongFromPlaylist: (playlistId: string, songId: string) => void
  reorderPlaylistSong: (playlistId: string, fromIndex: number, toIndex: number) => void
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
    likedSongIds: state.likedSongIds,
    followedArtistIds: state.followedArtistIds,
    savedAlbumIds: state.savedAlbumIds,
    savedPlaylistIds: state.savedPlaylistIds,
    playlists: state.playlists,
    history: state.history,
    searchHistory: state.searchHistory,
    settings: state.settings,
  })
}

const initial = readStoredLibrary()

/** Manages local library state, playlists, listening history, search history, and preferences. */
export const useLibraryStore = create<LibraryState>((set, get) => ({
  ...initial,

  toggleLikeSong: (songId) => {
    set((state) => {
      const exists = state.likedSongIds.includes(songId)
      const likedSongIds = exists
        ? state.likedSongIds.filter((id) => id !== songId)
        : [songId, ...state.likedSongIds]
      persistFromState({ ...state, likedSongIds })
      return { likedSongIds }
    })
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

  createPlaylist: (name, description = '', isPublic = false) => {
    const trimmed = name.trim() || 'Untitled Playlist'
    const now = new Date().toISOString()
    const playlist: UserPlaylist = {
      id: createId('pl'),
      name: trimmed,
      description: description.trim(),
      isPublic,
      songIds: [],
      createdAt: now,
      updatedAt: now,
    }
    set((state) => {
      const playlists = [playlist, ...state.playlists]
      persistFromState({ ...state, playlists })
      return { playlists }
    })
    return playlist
  },

  renamePlaylist: (playlistId, name, description, isPublic) => {
    const trimmed = name.trim()
    if (!trimmed) {
      return
    }
    set((state) => {
      const playlists = state.playlists.map((playlist) =>
        playlist.id === playlistId
          ? {
              ...playlist,
              name: trimmed,
              description: description !== undefined ? description.trim() : playlist.description,
              isPublic: isPublic !== undefined ? isPublic : playlist.isPublic,
              updatedAt: new Date().toISOString(),
            }
          : playlist,
      )
      persistFromState({ ...state, playlists })
      return { playlists }
    })
  },

  togglePlaylistVisibility: (playlistId) => {
    set((state) => {
      const playlists = state.playlists.map((playlist) =>
        playlist.id === playlistId
          ? {
              ...playlist,
              isPublic: !playlist.isPublic,
              updatedAt: new Date().toISOString(),
            }
          : playlist,
      )
      persistFromState({ ...state, playlists })
      return { playlists }
    })
  },

  deletePlaylist: (playlistId) => {
    set((state) => {
      const playlists = state.playlists.filter((playlist) => playlist.id !== playlistId)
      persistFromState({ ...state, playlists })
      return { playlists }
    })
  },

  addSongToPlaylist: (playlistId, songId) => {
    set((state) => {
      const playlists = state.playlists.map((playlist) => {
        if (playlist.id !== playlistId || playlist.songIds.includes(songId)) {
          return playlist
        }
        return {
          ...playlist,
          songIds: [...playlist.songIds, songId],
          updatedAt: new Date().toISOString(),
        }
      })
      persistFromState({ ...state, playlists })
      return { playlists }
    })
  },

  removeSongFromPlaylist: (playlistId, songId) => {
    set((state) => {
      const playlists = state.playlists.map((playlist) =>
        playlist.id === playlistId
          ? {
              ...playlist,
              songIds: playlist.songIds.filter((id) => id !== songId),
              updatedAt: new Date().toISOString(),
            }
          : playlist,
      )
      persistFromState({ ...state, playlists })
      return { playlists }
    })
  },

  reorderPlaylistSong: (playlistId, fromIndex, toIndex) => {
    set((state) => {
      const playlists = state.playlists.map((playlist) => {
        if (
          playlist.id !== playlistId ||
          fromIndex === toIndex ||
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= playlist.songIds.length ||
          toIndex >= playlist.songIds.length
        ) {
          return playlist
        }
        const nextIds = [...playlist.songIds]
        const [moved] = nextIds.splice(fromIndex, 1)
        if (!moved) {
          return playlist
        }
        nextIds.splice(toIndex, 0, moved)
        return {
          ...playlist,
          songIds: nextIds,
          updatedAt: new Date().toISOString(),
        }
      })
      persistFromState({ ...state, playlists })
      return { playlists }
    })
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
    set(DEFAULT_PERSISTED)
  },
}))
