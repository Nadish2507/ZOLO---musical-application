export type AlbumType = 'SINGLE' | 'EP' | 'ALBUM'
export type CreditRole = 'PRIMARY' | 'FEATURED'

export interface Genre {
  id: string
  name: string
  description?: string | null
  trackCount?: number
}

export interface Artist {
  id: string
  name: string
  bio?: string | null
  verified: boolean
  artworkUrl?: string | null
}

export interface Album {
  id: string
  title: string
  artistId: string | null
  artistName?: string | null
  releaseYear: number | null
  releaseDate?: string | null
  albumType: AlbumType
  description?: string | null
  artworkUrl?: string | null
  trackCount?: number
}

export interface SongCredit {
  artistId: string
  role: CreditRole
  displayOrder: number
}

export interface Song {
  id: string
  title: string
  albumId: string | null
  genreId?: string | null
  trackNumber?: number | null
  durationSeconds: number
  explicitContent: boolean
  credits: SongCredit[]
}

export interface ArtistCredit {
  id: string
  name: string
  role: CreditRole
  displayOrder?: number
}

export type SongArtistCredit = ArtistCredit

export interface SongCard {
  id: string
  title: string
  artistName: string
  artistId: string | null
  artists: ArtistCredit[]
  albumId: string | null
  albumTitle: string
  durationSeconds: number
  explicitContent: boolean
  coverSeed: string
  artworkUrl?: string | null
  genreName: string
  genreId?: string | null
  genres?: Genre[]
  trackNumber?: number | null
  releaseDate?: string | null
  playCount?: number
  hasAudio?: boolean
}

export interface StreamSessionResponse {
  songId: string
  streamUrl: string
  mimeType: string
  fileSizeBytes: number
  durationSeconds: number
  expiresInSeconds: number
}

export interface SongSummary extends SongCard {
  genreId: string | null
  genres: Genre[]
  trackNumber: number | null
  releaseDate: string | null
  playCount: number
}

export interface Playlist {
  id: string
  title: string
  description?: string | null
  isPublic: boolean
  artworkUrl?: string | null
  songIds: string[]
  tracks?: SongSummary[]
}

export interface AlbumDetailResponse {
  album: Album
  artist: Artist | null
  tracks: SongSummary[]
}

export interface ArtistDetailResponse {
  artist: Artist
  tracks: SongSummary[]
  albums: Album[]
  related: Artist[]
}

export interface CatalogOverviewCounts {
  songCount: number
  albumCount: number
  artistCount: number
  playlistCount: number
  genreCount: number
}

export interface CatalogHomeResponse {
  counts: CatalogOverviewCounts
  trendingSongs: SongCard[]
  newReleases: Album[]
  featuredAlbums: Album[]
  popularArtists: Artist[]
  recommendedPlaylists: Playlist[]
  genres: Genre[]
}

export interface CatalogSearchResponse {
  songs: SongCard[]
  albums: Album[]
  artists: Artist[]
  playlists: Playlist[]
  genres: Genre[]
}
