export type AudioQuality = '96' | '160' | '320'

export interface UserPlaylist {
  id: string
  name: string
  description: string
  isPublic: boolean
  songIds: string[]
  createdAt: string
  updatedAt: string
}

export interface ListeningHistoryEntry {
  sessionId: string
  songId: string
  playedAt: string
}

export interface UserSettings {
  streamingQuality: AudioQuality
  autoplayNext: boolean
  defaultSleepMinutes: number | null
}
