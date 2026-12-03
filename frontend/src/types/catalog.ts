export type AlbumType = 'SINGLE' | 'EP' | 'ALBUM'
export type CreditRole = 'PRIMARY' | 'FEATURED'

export interface Genre {
  id: string
  name: string
  description: string
}

export interface Artist {
  id: string
  name: string
  bio: string
  verified: boolean
}

export interface Album {
  id: string
  title: string
  artistId: string
  releaseYear: number
  albumType: AlbumType
  description: string
}

export interface SongCredit {
  artistId: string
  role: CreditRole
  displayOrder: number
}

export interface Song {
  id: string
  title: string
  albumId: string
  genreId: string
  trackNumber: number
  durationSeconds: number
  explicitContent: boolean
  credits: SongCredit[]
}

export interface Playlist {
  id: string
  title: string
  description: string
  isPublic: boolean
  songIds: string[]
}
