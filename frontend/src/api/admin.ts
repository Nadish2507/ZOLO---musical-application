import { api } from '@/api/client'
import type { AuthUser } from '@/types/auth'
import type { Album, AlbumType, Artist, CreditRole, Genre, SongCard } from '@/types/catalog'

export type AudioFormat = 'MP3' | 'WAV' | 'FLAC' | 'OGG' | 'AAC' | 'M4A'
export type AudioUploadStatus = 'PENDING' | 'UPLOADED' | 'READY' | 'FAILED' | 'DELETED'

export interface SongAudioMetadata {
  assetId: string
  songId: string
  storageProvider: string
  storageObjectKey: string
  originalFilename: string
  mimeType: string
  audioFormat: AudioFormat
  fileSizeBytes: number
  durationSeconds: number
  sha256Checksum: string
  uploadStatus: AudioUploadStatus
  failureReason: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminSongAudioItem {
  song: SongCard
  releaseStatus: string
  audio: SongAudioMetadata | null
}

export interface AdminCatalogOptionsResponse {
  artists: Artist[]
  albums: Album[]
  genres: Genre[]
}

export interface UpdateAdminSongPayload {
  title: string
  albumId: string | null
  genreId: string | null
  durationSeconds: number
  explicitContent: boolean
  published: boolean
  credits: Array<{ artistId: string; role: CreditRole; displayOrder: number }>
}

export const MAX_AUDIO_UPLOAD_BYTES = 50 * 1024 * 1024

const ALLOWED_AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'flac', 'ogg', 'aac', 'm4a'])
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/vnd.wave',
  'audio/flac',
  'audio/x-flac',
  'audio/ogg',
  'application/ogg',
  'audio/aac',
  'audio/mp4',
  'audio/x-m4a',
])

function asciiAt(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) {
    return false
  }
  for (let i = 0; i < text.length; i += 1) {
    if (bytes[offset + i] !== text.charCodeAt(i)) {
      return false
    }
  }
  return true
}

function matchesAudioSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 4) {
    return false
  }
  // WAV: RIFF....WAVE
  if (bytes.length >= 12 && asciiAt(bytes, 0, 'RIFF') && asciiAt(bytes, 8, 'WAVE')) {
    return true
  }
  // MP3: ID3 tag or MPEG audio frame sync
  if (asciiAt(bytes, 0, 'ID3') || (bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0)) {
    return true
  }
  // FLAC: fLaC
  if (asciiAt(bytes, 0, 'fLaC')) {
    return true
  }
  // OGG: OggS
  if (asciiAt(bytes, 0, 'OggS')) {
    return true
  }
  // M4A / MP4: ftyp at byte offset 4
  if (bytes.length >= 8 && asciiAt(bytes, 4, 'ftyp')) {
    return true
  }
  // AAC ADTS frame sync
  if (bytes[0] === 0xff && (bytes[1]! & 0xf6) === 0xf0) {
    return true
  }
  return false
}

export async function validateAudioUploadFile(file: File | null): Promise<string | null> {
  if (!file) {
    return 'Select an audio file to upload.'
  }
  if (file.size <= 0) {
    return 'Audio file cannot be empty.'
  }
  if (file.size > MAX_AUDIO_UPLOAD_BYTES) {
    return 'Audio file exceeds the 50 MB upload limit.'
  }
  const normalizedMime = file.type.trim().toLowerCase()
  const extension = file.name.split('.').pop()?.trim().toLowerCase() ?? ''
  if (
    (normalizedMime && !ALLOWED_AUDIO_MIME_TYPES.has(normalizedMime)) ||
    (!normalizedMime && !ALLOWED_AUDIO_EXTENSIONS.has(extension))
  ) {
    return 'Unsupported audio file format. Allowed: MP3, WAV, FLAC, OGG, AAC, M4A.'
  }
  try {
    const headerSlice = file.slice(0, 12)
    const buffer =
      typeof headerSlice.arrayBuffer === 'function'
        ? await headerSlice.arrayBuffer()
        : await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result as ArrayBuffer)
            reader.onerror = () => reject(reader.error ?? new Error('Unable to read file header.'))
            reader.readAsArrayBuffer(headerSlice)
          })
    const bytes = new Uint8Array(buffer)
    if (!matchesAudioSignature(bytes)) {
      return 'File signature does not match a valid audio container (MP3, WAV, FLAC, OGG, AAC, or M4A).'
    }
  } catch {
    return 'Unable to inspect selected audio file.'
  }
  return null
}

export interface AdminStatsResponse {
  totalUsers: number
  totalSongs: number
  totalArtists: number
  totalAlbums: number
  totalGenres?: number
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

export async function updateAdminSongPublish(
  songId: string,
  published: boolean,
): Promise<AdminSongAudioItem> {
  const { data } = await api.patch<AdminSongAudioItem>(
    `/admin/songs/${encodeURIComponent(songId)}/publish`,
    { published },
  )
  return data
}

export async function updateAdminSong(
  songId: string,
  payload: UpdateAdminSongPayload,
): Promise<AdminSongAudioItem> {
  const { data } = await api.put<AdminSongAudioItem>(
    `/admin/songs/${encodeURIComponent(songId)}`,
    payload,
  )
  return data
}

export async function fetchAdminCatalogOptions(): Promise<AdminCatalogOptionsResponse> {
  const { data } = await api.get<AdminCatalogOptionsResponse>('/admin/catalog/options')
  return data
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

export async function fetchAdminSongs(): Promise<AdminSongAudioItem[]> {
  const { data } = await api.get<AdminSongAudioItem[]>('/admin/songs')
  return data
}

export async function fetchAdminSongAudio(songId: string): Promise<SongAudioMetadata> {
  const { data } = await api.get<SongAudioMetadata>(
    `/admin/songs/${encodeURIComponent(songId)}/audio`,
  )
  return data
}

export async function uploadAdminSongAudio(
  songId: string,
  file: File,
  options?: {
    durationSeconds?: number
    onProgress?: (percent: number) => void
  },
): Promise<SongAudioMetadata> {
  const formData = new FormData()
  formData.append('file', file)
  if (options?.durationSeconds && options.durationSeconds > 0) {
    formData.append('durationSeconds', String(Math.round(options.durationSeconds)))
  }

  const { data } = await api.post<SongAudioMetadata>(
    `/admin/songs/${encodeURIComponent(songId)}/audio`,
    formData,
    {
      onUploadProgress: (progressEvent) => {
        if (!options?.onProgress) {
          return
        }
        const total = progressEvent.total ?? file.size
        if (total > 0) {
          const percent = Math.min(100, Math.max(0, Math.round((progressEvent.loaded / total) * 100)))
          options.onProgress(percent)
        }
      },
    },
  )
  options?.onProgress?.(100)
  return data
}

export async function deleteAdminSongAudio(songId: string): Promise<void> {
  await api.delete(`/admin/songs/${encodeURIComponent(songId)}/audio`)
}
