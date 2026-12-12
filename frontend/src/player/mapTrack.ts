import { getDemoAudioUrl } from '@/lib/demoAudio'
import type { PlayerTrack } from '@/player/types'
import type { SongCard } from '@/types/catalog'

export function toPlayerTrack(card: SongCard, signedAudioUrl?: string): PlayerTrack {
  const orderedArtists = [...(card.artists ?? [])].sort(
    (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
  )
  const coverSeed = card.coverSeed || card.albumId || card.id
  const artistId = card.artistId ?? orderedArtists[0]?.id ?? undefined

  if (signedAudioUrl) {
    return {
      id: card.id,
      title: card.title,
      artistName: card.artistName,
      artistId,
      artists: orderedArtists,
      albumId: card.albumId ?? null,
      albumTitle: card.albumTitle || 'Single',
      coverSeed,
      artworkUrl: card.artworkUrl ?? null,
      durationSeconds: card.durationSeconds,
      audioUrl: signedAudioUrl,
      hasAudio: true,
      isDemoAudio: false,
      audioLabel: 'Streaming audio',
    }
  }

  if (card.hasAudio) {
    return {
      id: card.id,
      title: card.title,
      artistName: card.artistName,
      artistId,
      artists: orderedArtists,
      albumId: card.albumId ?? null,
      albumTitle: card.albumTitle || 'Single',
      coverSeed,
      artworkUrl: card.artworkUrl ?? null,
      durationSeconds: card.durationSeconds,
      hasAudio: true,
      isDemoAudio: false,
      audioLabel: 'Streaming audio',
    }
  }

  return {
    id: card.id,
    title: card.title,
    artistName: card.artistName,
    artistId,
    artists: orderedArtists,
    albumId: card.albumId ?? null,
    albumTitle: card.albumTitle || 'Single',
    coverSeed,
    artworkUrl: card.artworkUrl ?? null,
    durationSeconds: card.durationSeconds,
    audioUrl: getDemoAudioUrl(card.id),
    hasAudio: false,
    isDemoAudio: true,
    audioLabel: 'Demo test tone',
  }
}
