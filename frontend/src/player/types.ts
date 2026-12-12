import type { CreditRole } from '@/types/catalog'

export type RepeatMode = 'off' | 'all' | 'one'

export interface TrackArtistCredit {
  id: string
  name: string
  role: CreditRole
  displayOrder?: number
}

export interface PlayerTrack {
  id: string
  title: string
  artistName: string
  artistId?: string
  artists?: TrackArtistCredit[]
  albumId: string | null
  albumTitle?: string
  coverSeed: string
  artworkUrl?: string | null
  durationSeconds: number
  audioUrl?: string
  hasAudio?: boolean
  isDemoAudio?: boolean
  audioLabel?: string
}
