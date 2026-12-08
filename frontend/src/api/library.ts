import { api } from '@/api/client'
import type { UserPlaylist } from '@/types/library'

export async function fetchUserPlaylists(): Promise<UserPlaylist[]> {
  const { data } = await api.get<UserPlaylist[]>('/playlists')
  return data
}

export async function createPlaylistApi(payload: {
  name: string
  description?: string
  isPublic?: boolean
}): Promise<UserPlaylist> {
  const { data } = await api.post<UserPlaylist>('/playlists', payload)
  return data
}

export async function updatePlaylistApi(
  playlistId: string,
  payload: { name: string; description?: string; isPublic?: boolean },
): Promise<UserPlaylist> {
  const { data } = await api.put<UserPlaylist>(
    `/playlists/${encodeURIComponent(playlistId)}`,
    payload,
  )
  return data
}

export async function deletePlaylistApi(playlistId: string): Promise<void> {
  await api.delete(`/playlists/${encodeURIComponent(playlistId)}`)
}

export async function likeSongApi(songId: string): Promise<void> {
  await api.post(`/library/likes/${encodeURIComponent(songId)}`)
}

export async function unlikeSongApi(songId: string): Promise<void> {
  await api.delete(`/library/likes/${encodeURIComponent(songId)}`)
}

export async function followArtistApi(artistId: string): Promise<void> {
  await api.post(`/library/follows/${encodeURIComponent(artistId)}`)
}

export async function unfollowArtistApi(artistId: string): Promise<void> {
  await api.delete(`/library/follows/${encodeURIComponent(artistId)}`)
}

export async function recordHistoryApi(songId: string, sessionId: string): Promise<void> {
  await api.post('/history', { songId, sessionId })
}
