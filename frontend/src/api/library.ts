import { normalizeSongCard } from '@/api/catalog'
import { api } from '@/api/client'
import type { SongCard } from '@/types/catalog'
import type { UserPlaylist } from '@/types/library'

function normalizeUserPlaylist(raw: UserPlaylist): UserPlaylist {
  const tracks = Array.isArray(raw.tracks) ? raw.tracks.map(normalizeSongCard) : []
  const songIds =
    Array.isArray(raw.songIds) && raw.songIds.length > 0
      ? raw.songIds
      : tracks.map((track) => track.id)

  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? '',
    isPublic: Boolean(raw.isPublic),
    songIds,
    tracks,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  }
}

export async function fetchLikedSongsApi(): Promise<SongCard[]> {
  const { data } = await api.get<SongCard[]>('/library/likes')
  return Array.isArray(data) ? data.map(normalizeSongCard) : []
}

export async function likeSongApi(songId: string): Promise<void> {
  await api.post(`/library/likes/${encodeURIComponent(songId)}`)
}

export async function unlikeSongApi(songId: string): Promise<void> {
  await api.delete(`/library/likes/${encodeURIComponent(songId)}`)
}

export async function fetchUserPlaylists(): Promise<UserPlaylist[]> {
  const { data } = await api.get<UserPlaylist[]>('/playlists')
  return Array.isArray(data) ? data.map(normalizeUserPlaylist) : []
}

export async function fetchPlaylistByIdApi(playlistId: string): Promise<UserPlaylist> {
  const { data } = await api.get<UserPlaylist>(`/playlists/${encodeURIComponent(playlistId)}`)
  return normalizeUserPlaylist(data)
}

export async function fetchPublicPlaylistByIdApi(playlistId: string): Promise<UserPlaylist> {
  const { data } = await api.get<UserPlaylist>(
    `/playlists/public/${encodeURIComponent(playlistId)}`,
  )
  return normalizeUserPlaylist(data)
}

export async function createPlaylistApi(payload: {
  name: string
  description?: string
  isPublic?: boolean
}): Promise<UserPlaylist> {
  const { data } = await api.post<UserPlaylist>('/playlists', payload)
  return normalizeUserPlaylist(data)
}

export async function updatePlaylistApi(
  playlistId: string,
  payload: { name: string; description?: string; isPublic?: boolean },
): Promise<UserPlaylist> {
  const { data } = await api.put<UserPlaylist>(
    `/playlists/${encodeURIComponent(playlistId)}`,
    payload,
  )
  return normalizeUserPlaylist(data)
}

export async function deletePlaylistApi(playlistId: string): Promise<void> {
  await api.delete(`/playlists/${encodeURIComponent(playlistId)}`)
}

export async function addSongToPlaylistApi(
  playlistId: string,
  songId: string,
): Promise<UserPlaylist> {
  const { data } = await api.post<UserPlaylist>(
    `/playlists/${encodeURIComponent(playlistId)}/songs`,
    { songId },
  )
  return normalizeUserPlaylist(data)
}

export async function removeSongFromPlaylistApi(
  playlistId: string,
  songId: string,
): Promise<UserPlaylist> {
  const { data } = await api.delete<UserPlaylist>(
    `/playlists/${encodeURIComponent(playlistId)}/songs/${encodeURIComponent(songId)}`,
  )
  return normalizeUserPlaylist(data)
}

export async function reorderPlaylistSongsApi(
  playlistId: string,
  fromIndex: number,
  toIndex: number,
): Promise<UserPlaylist> {
  const { data } = await api.put<UserPlaylist>(
    `/playlists/${encodeURIComponent(playlistId)}/songs/reorder`,
    { fromIndex, toIndex },
  )
  return normalizeUserPlaylist(data)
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
