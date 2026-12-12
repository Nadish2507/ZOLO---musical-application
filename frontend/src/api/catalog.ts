import type { AxiosRequestConfig } from 'axios'
import { api, resolveApiBaseUrl } from '@/api/client'
import type {
  Album,
  AlbumDetailResponse,
  Artist,
  ArtistCredit,
  ArtistDetailResponse,
  CatalogHomeResponse,
  CatalogSearchResponse,
  Genre,
  Playlist,
  SongCard,
  SongSummary,
  StreamSessionResponse,
} from '@/types/catalog'

function withSignal(signal?: AbortSignal): AxiosRequestConfig | undefined {
  return signal ? { signal } : undefined
}

function normalizeCredits(credits?: ArtistCredit[] | null): ArtistCredit[] {
  if (!Array.isArray(credits)) {
    return []
  }
  return [...credits].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
}

function formatFallbackArtistName(credits: ArtistCredit[], fallbackName?: string | null): string {
  if (fallbackName && fallbackName.trim().length > 0) {
    return fallbackName
  }
  if (credits.length === 0) {
    return 'Unknown artist'
  }
  const primary = credits.filter((c) => c.role === 'PRIMARY').map((c) => c.name)
  const featured = credits.filter((c) => c.role === 'FEATURED').map((c) => c.name)
  const lead = primary.length > 0 ? primary.join(', ') : 'Unknown artist'
  return featured.length > 0 ? `${lead} feat. ${featured.join(', ')}` : lead
}

export function normalizeGenre(raw: Genre): Genre {
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? null,
    trackCount: raw.trackCount ?? 0,
  }
}

export function normalizeArtist(raw: Artist): Artist {
  return {
    id: raw.id,
    name: raw.name,
    bio: raw.bio ?? null,
    verified: Boolean(raw.verified),
    artworkUrl: raw.artworkUrl ?? null,
  }
}

export function normalizeAlbum(raw: Album): Album {
  return {
    id: raw.id,
    title: raw.title,
    artistId: raw.artistId ?? null,
    artistName: raw.artistName ?? null,
    releaseYear: raw.releaseYear ?? null,
    releaseDate: raw.releaseDate ?? null,
    albumType: raw.albumType,
    description: raw.description ?? null,
    artworkUrl: raw.artworkUrl ?? null,
    trackCount: raw.trackCount ?? 0,
  }
}

export function normalizeSongCard(raw: SongCard): SongCard {
  const artists = normalizeCredits(raw.artists)
  const genres = Array.isArray(raw.genres) ? raw.genres.map(normalizeGenre) : []
  const albumId = raw.albumId ?? null
  return {
    id: raw.id,
    title: raw.title,
    artistName: formatFallbackArtistName(artists, raw.artistName),
    artistId: raw.artistId ?? artists[0]?.id ?? null,
    artists,
    albumId,
    albumTitle: raw.albumTitle || 'Single',
    durationSeconds: raw.durationSeconds,
    explicitContent: Boolean(raw.explicitContent),
    coverSeed: raw.coverSeed || albumId || raw.id,
    artworkUrl: raw.artworkUrl ?? null,
    genreName: raw.genreName || genres[0]?.name || 'Music',
    genreId: raw.genreId ?? genres[0]?.id ?? null,
    genres,
    trackNumber: raw.trackNumber ?? null,
    releaseDate: raw.releaseDate ?? null,
    playCount: raw.playCount ?? 0,
    hasAudio: Boolean(raw.hasAudio),
  }
}

export function normalizeSongSummary(raw: SongSummary): SongSummary {
  const card = normalizeSongCard(raw)
  return {
    ...card,
    genreId: raw.genreId ?? card.genres?.[0]?.id ?? null,
    genres: card.genres ?? [],
    trackNumber: raw.trackNumber ?? null,
    releaseDate: raw.releaseDate ?? null,
    playCount: raw.playCount ?? 0,
    hasAudio: Boolean(raw.hasAudio),
  }
}

export function normalizePlaylist(raw: Playlist): Playlist {
  const tracks = Array.isArray(raw.tracks) ? raw.tracks.map(normalizeSongSummary) : undefined
  const songIds = Array.isArray(raw.songIds)
    ? raw.songIds
    : (tracks?.map((track) => track.id) ?? [])
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description ?? null,
    isPublic: Boolean(raw.isPublic),
    artworkUrl: raw.artworkUrl ?? null,
    songIds,
    tracks,
  }
}

export async function fetchSongs(
  page = 0,
  size = 20,
  genre?: string,
  signal?: AbortSignal,
): Promise<SongCard[]> {
  const params: Record<string, string | number> = { page, size }
  if (genre && genre.trim().length > 0) {
    params.genre = genre.trim()
  }
  const { data } = await api.get<SongCard[]>('/songs', {
    params,
    ...withSignal(signal),
  })
  return data.map(normalizeSongCard)
}

export async function fetchTrendingSongs(limit = 12, signal?: AbortSignal): Promise<SongCard[]> {
  const { data } = await api.get<SongCard[]>('/songs/trending', {
    params: { limit },
    ...withSignal(signal),
  })
  return data.map(normalizeSongCard)
}

export async function fetchSongById(publicId: string, signal?: AbortSignal): Promise<SongSummary> {
  const { data } = await api.get<SongSummary>(
    `/songs/${encodeURIComponent(publicId)}`,
    withSignal(signal),
  )
  return normalizeSongSummary(data)
}

export async function fetchAlbums(
  page = 0,
  size = 20,
  sort?: 'release' | string,
  signal?: AbortSignal,
): Promise<Album[]> {
  const params: Record<string, string | number> = { page, size }
  if (sort && sort.trim().length > 0) {
    params.sort = sort.trim()
  }
  const { data } = await api.get<Album[]>('/albums', {
    params,
    ...withSignal(signal),
  })
  return data.map(normalizeAlbum)
}

export async function fetchAlbumDetail(
  publicId: string,
  signal?: AbortSignal,
): Promise<AlbumDetailResponse> {
  const { data } = await api.get<AlbumDetailResponse>(
    `/albums/${encodeURIComponent(publicId)}`,
    withSignal(signal),
  )
  return {
    album: normalizeAlbum(data.album),
    artist: data.artist ? normalizeArtist(data.artist) : null,
    tracks: Array.isArray(data.tracks) ? data.tracks.map(normalizeSongSummary) : [],
  }
}

export async function fetchAlbumById(publicId: string, signal?: AbortSignal): Promise<Album> {
  const detail = await fetchAlbumDetail(publicId, signal)
  return detail.album
}

export async function fetchArtists(
  page = 0,
  size = 20,
  signal?: AbortSignal,
): Promise<Artist[]> {
  const { data } = await api.get<Artist[]>('/artists', {
    params: { page, size },
    ...withSignal(signal),
  })
  return data.map(normalizeArtist)
}

export async function fetchArtistDetail(
  publicId: string,
  signal?: AbortSignal,
): Promise<ArtistDetailResponse> {
  const { data } = await api.get<ArtistDetailResponse>(
    `/artists/${encodeURIComponent(publicId)}`,
    withSignal(signal),
  )
  return {
    artist: normalizeArtist(data.artist),
    tracks: Array.isArray(data.tracks) ? data.tracks.map(normalizeSongSummary) : [],
    albums: Array.isArray(data.albums) ? data.albums.map(normalizeAlbum) : [],
    related: Array.isArray(data.related) ? data.related.map(normalizeArtist) : [],
  }
}

export async function fetchArtistById(publicId: string, signal?: AbortSignal): Promise<Artist> {
  const detail = await fetchArtistDetail(publicId, signal)
  return detail.artist
}

export async function fetchGenres(signal?: AbortSignal): Promise<Genre[]> {
  const { data } = await api.get<Genre[]>('/genres', withSignal(signal))
  return data.map(normalizeGenre)
}

export async function fetchSongsByGenre(
  genrePublicId: string,
  page = 0,
  size = 20,
  signal?: AbortSignal,
): Promise<SongCard[]> {
  return fetchSongs(page, size, genrePublicId, signal)
}

export async function fetchPublicPlaylists(
  page = 0,
  size = 20,
  signal?: AbortSignal,
): Promise<Playlist[]> {
  const { data } = await api.get<Playlist[]>('/playlists/public', {
    params: { page, size },
    ...withSignal(signal),
  })
  return data.map(normalizePlaylist)
}

export async function fetchCatalogOverview(signal?: AbortSignal): Promise<CatalogHomeResponse> {
  const { data } = await api.get<CatalogHomeResponse>('/catalog/overview', withSignal(signal))
  return {
    counts: data.counts,
    trendingSongs: Array.isArray(data.trendingSongs) ? data.trendingSongs.map(normalizeSongCard) : [],
    newReleases: Array.isArray(data.newReleases) ? data.newReleases.map(normalizeAlbum) : [],
    featuredAlbums: Array.isArray(data.featuredAlbums)
      ? data.featuredAlbums.map(normalizeAlbum)
      : [],
    popularArtists: Array.isArray(data.popularArtists)
      ? data.popularArtists.map(normalizeArtist)
      : [],
    recommendedPlaylists: Array.isArray(data.recommendedPlaylists)
      ? data.recommendedPlaylists.map(normalizePlaylist)
      : [],
    genres: Array.isArray(data.genres) ? data.genres.map(normalizeGenre) : [],
  }
}

export async function searchCatalogApi(
  query: string,
  signal?: AbortSignal,
): Promise<CatalogSearchResponse> {
  const { data } = await api.get<CatalogSearchResponse>('/search', {
    params: { q: query },
    ...withSignal(signal),
  })
  return {
    songs: Array.isArray(data.songs) ? data.songs.map(normalizeSongCard) : [],
    albums: Array.isArray(data.albums) ? data.albums.map(normalizeAlbum) : [],
    artists: Array.isArray(data.artists) ? data.artists.map(normalizeArtist) : [],
    playlists: Array.isArray(data.playlists) ? data.playlists.map(normalizePlaylist) : [],
    genres: Array.isArray(data.genres) ? data.genres.map(normalizeGenre) : [],
  }
}

export async function createStreamSession(
  songId: string,
  signal?: AbortSignal,
): Promise<StreamSessionResponse> {
  const { data } = await api.post<StreamSessionResponse>(
    `/songs/${encodeURIComponent(songId)}/stream-session`,
    undefined,
    withSignal(signal),
  )
  return data
}

export function resolveStreamEndpointUrl(streamPathOrUrl: string): string {
  const trimmed = streamPathOrUrl.trim()
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }
  const baseUrl = resolveApiBaseUrl(api.defaults.baseURL ?? import.meta.env.VITE_API_BASE_URL)
  const normalizedPath = trimmed.startsWith('/api/')
    ? trimmed.slice('/api'.length)
    : trimmed.startsWith('/')
      ? trimmed
      : `/${trimmed}`
  return `${baseUrl}${normalizedPath}`
}

export async function requestSignedStreamUrl(
  songId: string,
  sessionId: string,
): Promise<{ url: string }> {
  const { data } = await api.post<{ url: string }>(
    `/playback/songs/${encodeURIComponent(songId)}/stream`,
    { sessionId },
  )
  return data
}
