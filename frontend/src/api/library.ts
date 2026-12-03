import { api } from '@/api/client'
import type { UserPlaylist } from '@/types/library'

export async function fetchUserPlaylists(): Promise<UserPlaylist[]> {
  const { data } = await api.get<UserPlaylist[]>('/api/playlists')
  return data
}

export async function createPlaylistApi(payload: {
  name: string
  description?: string
  isPublic?: boolean
}): Promise<UserPlaylist> {
  const { data } = await api.post<UserPlaylist>('/api/playlists', payload)
  return data
}

export async function updatePlaylistApi(
  playlistId: string,
  payload: { name: string; description?: string; isPublic?: boolean },
): Promise<UserPlaylist> {
  const { data } = await api.put<UserPlaylist>(
    `/api/playlists/${encodeURIComponent(playlistId)}`,
    payload,
  )
  return data
}

export async function deletePlaylistApi(playlistId: string): Promise<void> {
  await api.delete(`/api/playlists/${encodeURIComponent(playlistId)}`)
}

export async function likeSongApi(songId: string): Promise<void> {
  await api.post(`/api/library/likes/${encodeURIComponent(songId)}`)
}

export async function unlikeSongApi(songId: string): Promise<void> {
  await api.delete(`/api/library/likes/${encodeURIComponent(songId)}`)
}

export async function followArtistApi(artistId: string): Promise<void> {
  await api.post(`/api/library/follows/${encodeURIComponent(artistId)}`)
}

export async function unfollowArtistApi(artistId: string): Promise<void> {
  await api.delete(`/api/library/follows/${encodeURIComponent(artistId)}`)
}

export async function recordHistoryApi(songId: string, sessionId: string): Promise<void> {
  await api.post('/api/history', { songId, sessionId })
}
