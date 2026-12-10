import { albums, artists, genres, playlists, songs, spotlightSongIds } from '@/sample/catalog'
import type {
  Album,
  Artist,
  Genre,
  Playlist,
  Song,
  SongArtistCredit,
  SongCard,
} from '@/types/catalog'

export type { SongCard, SongArtistCredit }

export interface SearchGroups {
  songs: SongCard[]
  albums: Album[]
  artists: Artist[]
  genres: Genre[]
  playlists: Playlist[]
}

const artistsById = new Map(artists.map((artist) => [artist.id, artist]))
const albumsById = new Map(albums.map((album) => [album.id, album]))
const genresById = new Map(genres.map((genre) => [genre.id, genre]))
const songsById = new Map(songs.map((song) => [song.id, song]))

export function listArtists(): Artist[] {
  return artists
}

export function listAlbums(): Album[] {
  return albums
}

export function listGenres(): Genre[] {
  return genres
}

export function listPublicPlaylists(): Playlist[] {
  return playlists.filter((playlist) => playlist.isPublic)
}

export function listPlaylists(): Playlist[] {
  return playlists
}

export function artistName(id: string | null | undefined): string {
  if (!id) {
    return 'Unknown artist'
  }
  return artistsById.get(id)?.name ?? 'Unknown artist'
}

export function formatCredits(song: Song): string {
  const ordered = [...song.credits].sort((a, b) => a.displayOrder - b.displayOrder)
  const primary = ordered
    .filter((credit) => credit.role === 'PRIMARY')
    .map((credit) => artistName(credit.artistId))
  const featured = ordered
    .filter((credit) => credit.role === 'FEATURED')
    .map((credit) => artistName(credit.artistId))
  const lead = primary.join(', ') || 'Unknown artist'
  if (featured.length === 0) {
    return lead
  }
  return `${lead} feat. ${featured.join(', ')}`
}

export function presentSong(song: Song): SongCard {
  const ordered = [...song.credits].sort((a, b) => a.displayOrder - b.displayOrder)
  const primary = ordered.find((credit) => credit.role === 'PRIMARY')
  const creditList: SongArtistCredit[] = ordered.map((credit) => ({
    id: credit.artistId,
    name: artistName(credit.artistId),
    role: credit.role,
  }))
  return {
    id: song.id,
    title: song.title,
    artistName: formatCredits(song),
    artistId: primary?.artistId ?? song.credits[0]?.artistId ?? null,
    artists: creditList,
    albumId: song.albumId,
    albumTitle: (song.albumId ? albumsById.get(song.albumId)?.title : null) ?? 'Single',
    durationSeconds: song.durationSeconds,
    explicitContent: song.explicitContent,
    coverSeed: song.albumId ?? song.id,
    genreName: (song.genreId ? genresById.get(song.genreId)?.name : null) ?? 'Music',
    genreId: song.genreId ?? null,
    trackNumber: song.trackNumber ?? null,
  }
}

export function listSongCards(): SongCard[] {
  return songs.map(presentSong)
}

export function spotlightSongs(): SongCard[] {
  return spotlightSongIds.flatMap((id) => {
    const song = songsById.get(id)
    return song ? [presentSong(song)] : []
  })
}

export function catalogueCounts() {
  return {
    songs: songs.length,
    artists: artists.length,
    albums: albums.length,
    playlists: playlists.length,
  }
}

export function getAlbumPage(id: string) {
  const album = albumsById.get(id)
  if (!album) {
    return null
  }
  const tracks = songs
    .filter((song) => song.albumId === id)
    .sort((a, b) => (a.trackNumber ?? 0) - (b.trackNumber ?? 0))
    .map(presentSong)
  if (album.artistId) {
    return {
      album,
      artist: artistsById.get(album.artistId) ?? null,
      tracks,
    }
  }
  return {
    album,
    artist: null,
    tracks,
  }
}

export function getArtistPage(id: string) {
  const artist = artistsById.get(id)
  if (!artist) {
    return null
  }
  const credited = songs.filter((song) => song.credits.some((credit) => credit.artistId === id))
  const ownAlbums = albums.filter((album) => album.artistId === id)
  const related = new Set<string>()
  const genreIds = new Set(
    credited.map((song) => song.genreId).filter((genreId): genreId is string => Boolean(genreId)),
  )
  for (const song of credited) {
    for (const credit of song.credits) {
      if (credit.artistId !== id) {
        related.add(credit.artistId)
      }
    }
  }
  if (related.size < 4) {
    for (const song of songs) {
      if (song.genreId && genreIds.has(song.genreId)) {
        for (const credit of song.credits) {
          if (credit.artistId !== id) {
            related.add(credit.artistId)
          }
        }
      }
    }
  }
  return {
    artist,
    tracks: credited.map(presentSong),
    albums: ownAlbums,
    related: [...related]
      .map((artistId) => artistsById.get(artistId))
      .filter((item): item is Artist => Boolean(item))
      .slice(0, 6),
  }
}

export function getPlaylistPage(id: string) {
  const playlist = playlists.find((item) => item.id === id)
  if (!playlist) {
    return null
  }
  const tracks = playlist.songIds.flatMap((songId) => {
    const song = songsById.get(songId)
    return song ? [presentSong(song)] : []
  })
  return { playlist, tracks }
}

export function getSongCardById(id: string): SongCard | null {
  const song = songsById.get(id)
  return song ? presentSong(song) : null
}

export const PREVIEW_CATALOGUE_NOTE =
  'Preview catalogue. These titles are design samples until the ZOLO API is connected.'

export function listAlbumsByRelease(): Album[] {
  return [...albums].sort((a, b) => (b.releaseYear ?? 0) - (a.releaseYear ?? 0))
}

export function listSongsByGenre(genreId: string): SongCard[] {
  return songs.filter((song) => song.genreId === genreId).map(presentSong)
}

export function searchCatalogue(raw: string): SearchGroups {
  const query = raw.trim().toLowerCase()
  if (!query) {
    return { songs: [], albums: [], artists: [], genres: [], playlists: [] }
  }
  return {
    songs: songs
      .filter((song) => {
        const card = presentSong(song)
        return (
          card.title.toLowerCase().includes(query) ||
          card.artistName.toLowerCase().includes(query) ||
          card.albumTitle.toLowerCase().includes(query) ||
          card.genreName.toLowerCase().includes(query)
        )
      })
      .map(presentSong),
    albums: albums.filter((album) => {
      const name = `${album.title} ${artistName(album.artistId)}`.toLowerCase()
      return name.includes(query)
    }),
    artists: artists.filter((artist) => artist.name.toLowerCase().includes(query)),
    genres: genres.filter(
      (genre) =>
        genre.name.toLowerCase().includes(query) ||
        (genre.description ?? '').toLowerCase().includes(query),
    ),
    playlists: playlists.filter((playlist) => {
      const haystack = `${playlist.title} ${playlist.description}`.toLowerCase()
      return haystack.includes(query)
    }),
  }
}
