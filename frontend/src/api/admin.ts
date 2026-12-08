import { api } from '@/api/client'
import type { AuthUser } from '@/types/auth'
import type { AlbumType, CreditRole } from '@/types/catalog'

export interface AdminStatsResponse {
  totalUsers: number
  totalSongs: number
  totalArtists: number
  totalAlbums: number
  totalStreams: number
}

export interface AdminSongPayload {
  title: string
  albumId: string
  genreId: string
  durationSeconds: number
  explicitContent: boolean
  published: boolean
  audioAssetUrl?: string
  credits: Array<{ artistId: string; role: CreditRole; displayOrder: number }>
}

export interface AdminArtistPayload {
  name: string
  bio: string
  verified: boolean
  artworkAssetUrl?: string
}

export interface AdminAlbumPayload {
  title: string
  artistId: string
  releaseYear: number
  albumType: AlbumType
  description: string
  artworkAssetUrl?: string
}

export interface AdminGenrePayload {
  name: string
  description: string
}

export async function verifyAdminHealth(): Promise<{ status: string; service: string }> {
  const { data } = await api.get<{ status: string; service: string }>('/admin/health')
  return data
}

export async function fetchAdminStats(): Promise<AdminStatsResponse> {
  const { data } = await api.get<AdminStatsResponse>('/admin/stats')
  return data
}

export async function createAdminSong(payload: AdminSongPayload): Promise<unknown> {
  const { data } = await api.post('/admin/songs', payload)
  return data
}

export async function updateAdminSongPublish(songId: string, published: boolean): Promise<void> {
  await api.patch(`/admin/songs/${encodeURIComponent(songId)}/publish`, { published })
}

export async function deleteAdminSong(songId: string): Promise<void> {
  await api.delete(`/admin/songs/${encodeURIComponent(songId)}`)
}

export async function createAdminArtist(payload: AdminArtistPayload): Promise<unknown> {
  const { data } = await api.post('/admin/artists', payload)
  return data
}

export async function deleteAdminArtist(artistId: string): Promise<void> {
  await api.delete(`/admin/artists/${encodeURIComponent(artistId)}`)
}

export async function createAdminAlbum(payload: AdminAlbumPayload): Promise<unknown> {
  const { data } = await api.post('/admin/albums', payload)
  return data
}

export async function deleteAdminAlbum(albumId: string): Promise<void> {
  await api.delete(`/admin/albums/${encodeURIComponent(albumId)}`)
}

export async function createAdminGenre(payload: AdminGenrePayload): Promise<unknown> {
  const { data } = await api.post('/admin/genres', payload)
  return data
}

export async function deleteAdminGenre(genreId: string): Promise<void> {
  await api.delete(`/admin/genres/${encodeURIComponent(genreId)}`)
}

export async function fetchAdminUsers(): Promise<AuthUser[]> {
  const { data } = await api.get<AuthUser[]>('/admin/users')
  return data
}

export async function uploadAdminMedia(
  kind: 'audio' | 'artwork',
  file: File,
): Promise<{ url: string }> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await api.post<{ url: string }>(`/admin/media/${kind}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}
