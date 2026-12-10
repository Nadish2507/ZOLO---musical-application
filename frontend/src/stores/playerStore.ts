import { create } from 'zustand'
import type { PlayerTrack, RepeatMode } from '@/player/types'

const repeatOrder: RepeatMode[] = ['off', 'all', 'one']

export function createPlaybackSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `session-${crypto.randomUUID()}`
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export interface PlayerState {
  queue: PlayerTrack[]
  currentIndex: number
  currentSessionId: string | null
  isPlaying: boolean
  isBuffering: boolean
  audioError: string | null
  positionSeconds: number
  durationSeconds: number
  seekRequestId: number
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: RepeatMode

  // Playback actions
  selectTrack: (track: PlayerTrack, queue?: PlayerTrack[], autoplay?: boolean) => void
  playQueue: (queue: PlayerTrack[], startIndex?: number, shuffled?: boolean) => void
  play: () => void
  pause: () => void
  togglePlay: () => void
  next: (fromEnded?: boolean) => void
  previous: () => void
  seek: (seconds: number) => void
  setVolume: (volume: number) => void
  toggleMuted: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void

  // Queue management actions
  addToQueue: (track: PlayerTrack) => void
  playNext: (track: PlayerTrack) => void
  removeFromQueue: (index: number) => void
  reorderQueue: (fromIndex: number, toIndex: number) => void
  jumpToIndex: (index: number) => void
  clearQueue: () => void

  // Audio element synchronization actions
  syncTime: (seconds: number) => void
  syncDuration: (seconds: number) => void
  setBuffering: (buffering: boolean) => void
  setAudioError: (message: string | null) => void
}

function getCurrentTrack(state: PlayerState): PlayerTrack | null {
  return state.queue[state.currentIndex] ?? null
}

function hasValidAudioSource(track: PlayerTrack | null): boolean {
  return Boolean(track?.audioUrl && track.audioUrl.trim().length > 0)
}

function shuffleItems<T>(items: T[], keepFirst?: T): T[] {
  const pool = keepFirst ? items.filter((item) => item !== keepFirst) : [...items]
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j]!, pool[i]!]
  }
  return keepFirst ? [keepFirst, ...pool] : pool
}

function pickRandomIndex(length: number, excludeIndex: number): number {
  if (length <= 1) {
    return 0
  }
  let candidate = Math.floor(Math.random() * length)
  if (candidate === excludeIndex) {
    candidate = (excludeIndex + 1) % length
  }
  return candidate
}

/** Manages playback state, queue ordering, audio status, and unique playback sessions. */
export const usePlayerStore = create<PlayerState>((set, get) => ({
  queue: [],
  currentIndex: 0,
  currentSessionId: null,
  isPlaying: false,
  isBuffering: false,
  audioError: null,
  positionSeconds: 0,
  durationSeconds: 0,
  seekRequestId: 0,
  volume: 0.8,
  muted: false,
  shuffle: false,
  repeat: 'off',

  selectTrack: (track, queue = [], autoplay = true) => {
    const baseQueue = queue.length > 0 ? [...queue] : [track]
    const existingIndex = baseQueue.findIndex((item) => item.id === track.id)
    const nextQueue = existingIndex >= 0 ? baseQueue : [track, ...baseQueue]
    const nextIndex = existingIndex >= 0 ? existingIndex : 0
    const selected = nextQueue[nextIndex] ?? track
    const validSource = hasValidAudioSource(selected)

    set({
      queue: nextQueue,
      currentIndex: nextIndex,
      currentSessionId: validSource && autoplay ? createPlaybackSessionId() : null,
      isPlaying: validSource ? autoplay : false,
      isBuffering: false,
      audioError: validSource ? null : 'No playable audio source is available for this track.',
      positionSeconds: 0,
      durationSeconds: selected.durationSeconds,
    })
  },

  playQueue: (queue, startIndex = 0, shuffled = false) => {
    if (queue.length === 0) {
      return
    }
    const safeStart = Math.max(0, Math.min(startIndex, queue.length - 1))
    const nextQueue = shuffled ? shuffleItems([...queue]) : [...queue]
    const nextIndex = shuffled ? 0 : safeStart
    const target = nextQueue[nextIndex]!
    const validSource = hasValidAudioSource(target)

    set({
      queue: nextQueue,
      currentIndex: nextIndex,
      shuffle: shuffled ? true : get().shuffle,
      currentSessionId: validSource ? createPlaybackSessionId() : null,
      isPlaying: validSource,
      isBuffering: false,
      audioError: validSource ? null : 'No playable audio source is available for this track.',
      positionSeconds: 0,
      durationSeconds: target.durationSeconds,
    })
  },

  play: () => {
    const state = get()
    const track = getCurrentTrack(state)
    if (!track) {
      return
    }
    if (!hasValidAudioSource(track)) {
      set({
        isPlaying: false,
        audioError: 'No playable audio source is available for this track.',
      })
      return
    }
    set({
      isPlaying: true,
      audioError: null,
      currentSessionId: state.currentSessionId ?? createPlaybackSessionId(),
    })
  },

  pause: () => set({ isPlaying: false, isBuffering: false }),

  togglePlay: () => {
    const state = get()
    if (state.isPlaying) {
      state.pause()
    } else {
      state.play()
    }
  },

  next: (fromEnded = false) => {
    const state = get()
    if (state.queue.length === 0) {
      return
    }

    if (fromEnded && state.repeat === 'one') {
      const current = getCurrentTrack(state)
      const validSource = hasValidAudioSource(current)
      set({
        positionSeconds: 0,
        seekRequestId: state.seekRequestId + 1,
        isPlaying: validSource,
        audioError: validSource ? null : 'No playable audio source is available for this track.',
        currentSessionId: validSource ? createPlaybackSessionId() : null,
      })
      return
    }

    let nextIndex: number
    if (state.shuffle && state.queue.length > 1) {
      nextIndex = pickRandomIndex(state.queue.length, state.currentIndex)
    } else {
      const candidate = state.currentIndex + 1
      if (candidate >= state.queue.length) {
        if (fromEnded && state.repeat === 'off') {
          set({
            isPlaying: false,
            positionSeconds: 0,
            seekRequestId: state.seekRequestId + 1,
            isBuffering: false,
          })
          return
        }
        nextIndex = 0
      } else {
        nextIndex = candidate
      }
    }

    const nextTrack = state.queue[nextIndex]!
    const validSource = hasValidAudioSource(nextTrack)
    set({
      currentIndex: nextIndex,
      positionSeconds: 0,
      durationSeconds: nextTrack.durationSeconds,
      isPlaying: validSource,
      isBuffering: false,
      audioError: validSource ? null : 'No playable audio source is available for this track.',
      currentSessionId: validSource ? createPlaybackSessionId() : null,
    })
  },

  previous: () => {
    const state = get()
    if (state.queue.length === 0) {
      return
    }

    if (state.positionSeconds > 3) {
      set({
        positionSeconds: 0,
        seekRequestId: state.seekRequestId + 1,
      })
      return
    }

    const prevIndex = (state.currentIndex - 1 + state.queue.length) % state.queue.length
    const prevTrack = state.queue[prevIndex]!
    const validSource = hasValidAudioSource(prevTrack)
    set({
      currentIndex: prevIndex,
      positionSeconds: 0,
      durationSeconds: prevTrack.durationSeconds,
      isPlaying: validSource,
      isBuffering: false,
      audioError: validSource ? null : 'No playable audio source is available for this track.',
      currentSessionId: validSource ? createPlaybackSessionId() : null,
    })
  },

  seek: (seconds) => {
    const state = get()
    const track = getCurrentTrack(state)
    if (!hasValidAudioSource(track)) {
      return
    }
    const maxDuration = state.durationSeconds > 0 ? state.durationSeconds : (track?.durationSeconds ?? 0)
    const clamped = Math.min(maxDuration, Math.max(0, seconds))
    set({
      positionSeconds: clamped,
      seekRequestId: state.seekRequestId + 1,
    })
  },

  setVolume: (volume) => {
    const clamped = Math.min(1, Math.max(0, volume))
    set({ volume: clamped, muted: clamped === 0 })
  },

  toggleMuted: () => set((state) => ({ muted: !state.muted })),

  toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle })),

  cycleRepeat: () => {
    const currentIndex = repeatOrder.indexOf(get().repeat)
    const nextMode = repeatOrder[(currentIndex + 1) % repeatOrder.length] ?? 'off'
    set({ repeat: nextMode })
  },

  addToQueue: (track) => {
    set((state) => {
      if (state.queue.length === 0) {
        const validSource = hasValidAudioSource(track)
        return {
          queue: [track],
          currentIndex: 0,
          durationSeconds: track.durationSeconds,
          positionSeconds: 0,
          isPlaying: false,
          audioError: validSource ? null : 'No playable audio source is available for this track.',
        }
      }
      return { queue: [...state.queue, track] }
    })
  },

  playNext: (track) => {
    set((state) => {
      if (state.queue.length === 0) {
        const validSource = hasValidAudioSource(track)
        return {
          queue: [track],
          currentIndex: 0,
          durationSeconds: track.durationSeconds,
          positionSeconds: 0,
          isPlaying: false,
          audioError: validSource ? null : 'No playable audio source is available for this track.',
        }
      }
      const nextQueue = [...state.queue]
      nextQueue.splice(state.currentIndex + 1, 0, track)
      return { queue: nextQueue }
    })
  },

  removeFromQueue: (index) => {
    set((state) => {
      if (index < 0 || index >= state.queue.length) {
        return state
      }
      const nextQueue = state.queue.filter((_, itemIndex) => itemIndex !== index)
      if (nextQueue.length === 0) {
        return {
          queue: [],
          currentIndex: 0,
          currentSessionId: null,
          isPlaying: false,
          isBuffering: false,
          audioError: null,
          positionSeconds: 0,
          durationSeconds: 0,
        }
      }

      if (index < state.currentIndex) {
        return { queue: nextQueue, currentIndex: state.currentIndex - 1 }
      }

      if (index === state.currentIndex) {
        const nextIndex = Math.min(state.currentIndex, nextQueue.length - 1)
        const replacement = nextQueue[nextIndex]!
        const validSource = hasValidAudioSource(replacement)
        return {
          queue: nextQueue,
          currentIndex: nextIndex,
          positionSeconds: 0,
          durationSeconds: replacement.durationSeconds,
          isPlaying: state.isPlaying && validSource,
          audioError: validSource ? null : 'No playable audio source is available for this track.',
          currentSessionId:
            state.isPlaying && validSource ? createPlaybackSessionId() : null,
        }
      }

      return { queue: nextQueue }
    })
  },

  reorderQueue: (fromIndex, toIndex) => {
    set((state) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.queue.length ||
        toIndex >= state.queue.length
      ) {
        return state
      }
      const nextQueue = [...state.queue]
      const [moved] = nextQueue.splice(fromIndex, 1)
      if (!moved) {
        return state
      }
      nextQueue.splice(toIndex, 0, moved)

      let nextCurrentIndex = state.currentIndex
      if (state.currentIndex === fromIndex) {
        nextCurrentIndex = toIndex
      } else if (fromIndex < state.currentIndex && toIndex >= state.currentIndex) {
        nextCurrentIndex = state.currentIndex - 1
      } else if (fromIndex > state.currentIndex && toIndex <= state.currentIndex) {
        nextCurrentIndex = state.currentIndex + 1
      }

      return {
        queue: nextQueue,
        currentIndex: nextCurrentIndex,
      }
    })
  },

  jumpToIndex: (index) => {
    const state = get()
    if (index < 0 || index >= state.queue.length) {
      return
    }
    const target = state.queue[index]!
    const validSource = hasValidAudioSource(target)
    set({
      currentIndex: index,
      positionSeconds: 0,
      durationSeconds: target.durationSeconds,
      isPlaying: validSource,
      isBuffering: false,
      audioError: validSource ? null : 'No playable audio source is available for this track.',
      currentSessionId: validSource ? createPlaybackSessionId() : null,
    })
  },

  clearQueue: () =>
    set({
      queue: [],
      currentIndex: 0,
      currentSessionId: null,
      isPlaying: false,
      isBuffering: false,
      audioError: null,
      positionSeconds: 0,
      durationSeconds: 0,
    }),

  syncTime: (seconds) => {
    if (Number.isFinite(seconds) && seconds >= 0) {
      set({ positionSeconds: seconds })
    }
  },

  syncDuration: (seconds) => {
    if (Number.isFinite(seconds) && seconds > 0) {
      set({ durationSeconds: seconds })
    }
  },

  setBuffering: (buffering) => set({ isBuffering: buffering }),

  setAudioError: (message) =>
    set((state) =>
      message === null
        ? state.audioError === null
          ? state
          : { audioError: null }
        : {
          audioError: message,
          isPlaying: false,
          isBuffering: false,
        },
    ),
}))
