import { api } from '@/api/client'
import type { Album, Artist, Genre, Playlist, Song } from '@/types/catalog'

export interface CatalogSearchResponse {
  songs: Song[]
  albums: Album[]
  artists: Artist[]
  playlists: Playlist[]
  genres: Genre[]
}

export async function fetchSongs(page = 0, size = 20): Promise<Song[]> {
  const { data } = await api.get<Song[]>('/api/songs', { params: { page, size } })
  return data
}

export async function fetchTrendingSongs(): Promise<Song[]> {
  const { data } = await api.get<Song[]>('/api/songs/trending')
  return data
}

export async function fetchAlbums(): Promise<Album[]> {
  const { data } = await api.get<Album[]>('/api/albums')
  return data
}

export async function fetchAlbumById(id: string): Promise<Album> {
  const { data } = await api.get<Album>(`/api/albums/${encodeURIComponent(id)}`)
  return data
}

export async function fetchArtists(): Promise<Artist[]> {
  const { data } = await api.get<Artist[]>('/api/artists')
  return data
}

export async function fetchArtistById(id: string): Promise<Artist> {
  const { data } = await api.get<Artist>(`/api/artists/${encodeURIComponent(id)}`)
  return data
}

export async function fetchGenres(): Promise<Genre[]> {
  const { data } = await api.get<Genre[]>('/api/genres')
  return data
}

export async function searchCatalogApi(query: string): Promise<CatalogSearchResponse> {
  const { data } = await api.get<CatalogSearchResponse>('/api/search', {
    params: { q: query },
  })
  return data
}

export async function requestSignedStreamUrl(songId: string, sessionId: string): Promise<{ url: string }> {
  const { data } = await api.post<{ url: string }>(
    `/api/playback/songs/${encodeURIComponent(songId)}/stream`,
    { sessionId },
  )
  return data
}
