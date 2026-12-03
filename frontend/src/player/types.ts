import type { CreditRole } from '@/types/catalog'

export type RepeatMode = 'off' | 'all' | 'one'

export interface TrackArtistCredit {
  id: string
  name: string
  role: CreditRole
}

export interface PlayerTrack {
  id: string
  title: string
  artistName: string
  artistId: string
  artists?: TrackArtistCredit[]
  albumId: string
  albumTitle?: string
  coverSeed: string
  durationSeconds: number
  audioUrl?: string
  isDemoAudio?: boolean
  audioLabel?: string
}
