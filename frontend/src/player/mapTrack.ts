import type { SongCard } from '@/data/catalogSource'
import { getDemoAudioUrl } from '@/lib/demoAudio'
import type { PlayerTrack } from '@/player/types'

export function toPlayerTrack(card: SongCard, signedAudioUrl?: string): PlayerTrack {
  if (signedAudioUrl) {
    return {
      id: card.id,
      title: card.title,
      artistName: card.artistName,
      artistId: card.artistId,
      artists: card.artists,
      albumId: card.albumId,
      albumTitle: card.albumTitle,
      coverSeed: card.coverSeed,
      durationSeconds: card.durationSeconds,
      audioUrl: signedAudioUrl,
      isDemoAudio: false,
    }
  }

  return {
    id: card.id,
    title: card.title,
    artistName: card.artistName,
    artistId: card.artistId,
    artists: card.artists,
    albumId: card.albumId,
    albumTitle: card.albumTitle,
    coverSeed: card.coverSeed,
    durationSeconds: card.durationSeconds,
    audioUrl: getDemoAudioUrl(card.id),
    isDemoAudio: true,
    audioLabel: 'Demo test tone',
  }
}
