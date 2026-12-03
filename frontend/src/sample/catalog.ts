import type { Album, Artist, Genre, Playlist, Song } from '@/types/catalog'

/**
 * Temporary design catalogue for the Phase 2 interface.
 * These titles are original samples, not a user library and not the API.
 * Screens read them through src/data/catalogSource.ts, which is the seam
 * the Spring Boot catalogue will replace.
 */

export const genres: Genre[] = [
  { id: 'night-drive', name: 'Night Drive', description: 'Late electronics and wide stereo nights.' },
  { id: 'velvet-house', name: 'Velvet House', description: 'Deep pulse, low light, and long mixes.' },
  { id: 'aerial-pop', name: 'Aerial Pop', description: 'Bright hooks with air around the vocal.' },
  { id: 'analog-soul', name: 'Analog Soul', description: 'Warm tape, close voices, and unhurried drums.' },
  { id: 'neon-choir', name: 'Neon Choir', description: 'Stacked harmonies and glowing synths.' },
  { id: 'quiet-jazz', name: 'Quiet Jazz', description: 'Soft keys, brushed rhythm, and room tone.' },
]

export const artists: Artist[] = [
  {
    id: 'nova-ell',
    name: 'Nova Ell',
    verified: true,
    bio: 'Writes night-drive songs from the edge of the city, all chrome and quiet.',
  },
  {
    id: 'kite-district',
    name: 'Kite District',
    verified: true,
    bio: 'A duo building aerial pop from paper textures and open chords.',
  },
  {
    id: 'maren-voss',
    name: 'Maren Voss',
    verified: false,
    bio: 'Sings close to the microphone, as if the room were still waking up.',
  },
  {
    id: 'low-circuit',
    name: 'Low Circuit',
    verified: true,
    bio: 'Instrumental pieces that treat the studio itself as an instrument.',
  },
  {
    id: 'halo-june',
    name: 'Halo June',
    verified: false,
    bio: 'Keeps vocals soft and the chorus wide enough to live in.',
  },
  {
    id: 'violet-room',
    name: 'The Violet Room',
    verified: true,
    bio: 'A small ensemble obsessed with last songs and closing hours.',
  },
  {
    id: 'sable-kids',
    name: 'Sable Kids',
    verified: false,
    bio: 'Club-adjacent songs that still leave space for a melody.',
  },
  {
    id: 'north-annex',
    name: 'North Annex',
    verified: true,
    bio: 'Cold-weather electronics with a human pulse underneath.',
  },
]

export const albums: Album[] = [
  {
    id: 'afterglow-maps',
    title: 'Afterglow Maps',
    artistId: 'nova-ell',
    releaseYear: 2025,
    albumType: 'ALBUM',
    description: 'Five routes through a city that only appears after midnight.',
  },
  {
    id: 'paper-satellites',
    title: 'Paper Satellites',
    artistId: 'kite-district',
    releaseYear: 2024,
    albumType: 'ALBUM',
    description: 'Folded melodies and the long view from a high window.',
  },
  {
    id: 'soft-voltage',
    title: 'Soft Voltage',
    artistId: 'maren-voss',
    releaseYear: 2025,
    albumType: 'EP',
    description: 'A short set of analog-soul songs recorded after hours.',
  },
  {
    id: 'room-tone',
    title: 'Room Tone',
    artistId: 'low-circuit',
    releaseYear: 2023,
    albumType: 'ALBUM',
    description: 'Quiet jazz shapes built from cables, keys, and air.',
  },
  {
    id: 'north-windows',
    title: 'North Windows',
    artistId: 'north-annex',
    releaseYear: 2024,
    albumType: 'ALBUM',
    description: 'Winter light, distant traffic, and a steady low end.',
  },
  {
    id: 'lantern-club',
    title: 'Lantern Club',
    artistId: 'violet-room',
    releaseYear: 2022,
    albumType: 'ALBUM',
    description: 'Last-call harmonies for a room that hates to close.',
  },
  {
    id: 'static-garden',
    title: 'Static Garden',
    artistId: 'sable-kids',
    releaseYear: 2025,
    albumType: 'EP',
    description: 'Velvet-house sketches grown in a small rented studio.',
  },
  {
    id: 'june-letters',
    title: 'June Letters',
    artistId: 'halo-june',
    releaseYear: 2025,
    albumType: 'SINGLE',
    description: 'One letter, one chorus, sent late.',
  },
]

export const songs: Song[] = [
  song('glass-harbor', 'Glass Harbor', 'afterglow-maps', 'night-drive', 1, 214, ['nova-ell']),
  song('violet-meridian', 'Violet Meridian', 'afterglow-maps', 'night-drive', 2, 198, ['nova-ell']),
  song('low-altitude', 'Low Altitude', 'afterglow-maps', 'aerial-pop', 3, 241, ['nova-ell']),
  song('city-in-minor', 'City in Minor', 'afterglow-maps', 'night-drive', 4, 186, ['nova-ell']),
  song('after-the-last-train', 'After the Last Train', 'afterglow-maps', 'neon-choir', 5, 267, ['nova-ell'], ['halo-june']),
  song('paper-satellites', 'Paper Satellites', 'paper-satellites', 'aerial-pop', 1, 203, ['kite-district']),
  song('folded-light', 'Folded Light', 'paper-satellites', 'aerial-pop', 2, 221, ['kite-district']),
  song('kite-season', 'Kite Season', 'paper-satellites', 'aerial-pop', 3, 194, ['kite-district'], ['sable-kids']),
  song('quiet-terminal', 'Quiet Terminal', 'paper-satellites', 'night-drive', 4, 252, ['kite-district']),
  song('soft-voltage', 'Soft Voltage', 'soft-voltage', 'analog-soul', 1, 178, ['maren-voss']),
  song('maren-after-midnight', 'Maren, After Midnight', 'soft-voltage', 'analog-soul', 2, 231, ['maren-voss']),
  song('static-kiss', 'Static Kiss', 'soft-voltage', 'analog-soul', 3, 166, ['maren-voss']),
  song('room-tone', 'Room Tone', 'room-tone', 'quiet-jazz', 1, 244, ['low-circuit']),
  song('cable-hymn', 'Cable Hymn', 'room-tone', 'quiet-jazz', 2, 219, ['low-circuit']),
  song('sublevel', 'Sublevel', 'room-tone', 'velvet-house', 3, 208, ['low-circuit'], ['violet-room']),
  song('warm-distortion', 'Warm Distortion', 'room-tone', 'quiet-jazz', 4, 263, ['low-circuit']),
  song('north-windows', 'North Windows', 'north-windows', 'night-drive', 1, 236, ['north-annex']),
  song('snow-static', 'Snow Static', 'north-windows', 'night-drive', 2, 199, ['north-annex']),
  song('annex-lights', 'Annex Lights', 'north-windows', 'velvet-house', 3, 254, ['north-annex']),
  song('winter-archive', 'Winter Archive', 'north-windows', 'quiet-jazz', 4, 221, ['north-annex']),
  song('lantern-club', 'Lantern Club', 'lantern-club', 'neon-choir', 1, 247, ['violet-room']),
  song('second-balcony', 'Second Balcony', 'lantern-club', 'neon-choir', 2, 188, ['violet-room']),
  song('closing-hour', 'Closing Hour', 'lantern-club', 'neon-choir', 3, 273, ['violet-room'], ['nova-ell']),
  song('static-garden', 'Static Garden', 'static-garden', 'velvet-house', 1, 171, ['sable-kids']),
  song('night-school', 'Night School', 'static-garden', 'velvet-house', 2, 205, ['sable-kids']),
  song('sable', 'Sable', 'static-garden', 'velvet-house', 3, 183, ['sable-kids']),
  song('window-seat', 'Window Seat', 'june-letters', 'aerial-pop', 1, 196, ['halo-june'], ['kite-district']),
]

export const playlists: Playlist[] = [
  {
    id: 'violet-hour',
    title: 'Violet Hour',
    description: 'A public sequence for the last light of the day.',
    isPublic: true,
    songIds: ['glass-harbor', 'violet-meridian', 'lantern-club', 'window-seat'],
  },
  {
    id: 'late-platform',
    title: 'Late Platform',
    description: 'Public night songs for stations, taxis, and long walks.',
    isPublic: true,
    songIds: ['quiet-terminal', 'room-tone', 'annex-lights', 'after-the-last-train'],
  },
  {
    id: 'focus-low',
    title: 'Focus Low',
    description: 'A private working set with the vocal kept in the distance.',
    isPublic: false,
    songIds: ['cable-hymn', 'sublevel', 'low-altitude', 'paper-satellites'],
  },
  {
    id: 'first-light',
    title: 'First Light',
    description: 'Public morning songs with the gain kept gentle.',
    isPublic: true,
    songIds: ['soft-voltage', 'kite-season', 'north-windows', 'folded-light'],
  },
]

export const spotlightSongIds = [
  'glass-harbor',
  'window-seat',
  'kite-season',
  'lantern-club',
  'soft-voltage',
  'annex-lights',
  'after-the-last-train',
  'room-tone',
  'violet-meridian',
  'night-school',
  'folded-light',
  'closing-hour',
]

function song(
  id: string,
  title: string,
  albumId: string,
  genreId: string,
  trackNumber: number,
  durationSeconds: number,
  primary: string[],
  featured: string[] = [],
  explicitContent = false,
): Song {
  const credits = [
    ...primary.map((artistId, index) => ({
      artistId,
      role: 'PRIMARY' as const,
      displayOrder: index + 1,
    })),
    ...featured.map((artistId, index) => ({
      artistId,
      role: 'FEATURED' as const,
      displayOrder: primary.length + index + 1,
    })),
  ]
  return { id, title, albumId, genreId, trackNumber, durationSeconds, explicitContent, credits }
}
