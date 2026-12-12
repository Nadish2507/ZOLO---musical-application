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
  originalQueue: PlayerTrack[]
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
  return Boolean((track?.audioUrl && track.audioUrl.trim().length > 0) || track?.hasAudio)
}

function shuffleItems<T>(items: T[], keepFirst?: T): T[] {
  const pool = keepFirst ? items.filter((item) => item !== keepFirst) : [...items]
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j]!, pool[i]!]
  }
  return keepFirst ? [keepFirst, ...pool] : pool
}

function shuffleWithAnchor(tracks: PlayerTrack[], anchorIndex: number): PlayerTrack[] {
  const anchor = tracks[anchorIndex]
  if (!anchor) {
    return shuffleItems(tracks)
  }
  const remaining = tracks.filter((_, index) => index !== anchorIndex)
  return [anchor, ...shuffleItems(remaining)]
}

function shuffleCycleAvoidingImmediateRepeat(
  tracks: PlayerTrack[],
  lastTrackId?: string,
): PlayerTrack[] {
  const nextCycle = shuffleItems(tracks)
  if (nextCycle.length > 1 && lastTrackId && nextCycle[0]?.id === lastTrackId) {
    const swapIndex = nextCycle.findIndex((item) => item.id !== lastTrackId)
    if (swapIndex > 0) {
      ;[nextCycle[0], nextCycle[swapIndex]] = [nextCycle[swapIndex]!, nextCycle[0]!]
    }
  }
  return nextCycle
}

/** Manages playback state, queue ordering, shuffle restoration, audio status, and sessions. */
export const usePlayerStore = create<PlayerState>((set, get) => ({
  queue: [],
  originalQueue: [],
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
    const orderedQueue = existingIndex >= 0 ? baseQueue : [track, ...baseQueue]
    const orderedIndex = existingIndex >= 0 ? existingIndex : 0
    const selected = orderedQueue[orderedIndex] ?? track
    const validSource = hasValidAudioSource(selected)

    const isShuffled = get().shuffle
    const nextQueue =
      isShuffled && orderedQueue.length > 1
        ? shuffleWithAnchor(orderedQueue, orderedIndex)
        : orderedQueue
    const nextIndex = isShuffled && orderedQueue.length > 1 ? 0 : orderedIndex

    set({
      queue: nextQueue,
      originalQueue: orderedQueue,
      currentIndex: nextIndex,
      currentSessionId: validSource && autoplay ? createPlaybackSessionId() : null,
      isPlaying: validSource ? autoplay : false,
      isBuffering: false,
      audioError: validSource ? null : 'No playable audio source is available for this track.',
      positionSeconds: 0,
      durationSeconds: selected.durationSeconds,
    })
  },

  playQueue: (queue, startIndex = 0, shuffled) => {
    if (queue.length === 0) {
      return
    }
    const orderedQueue = [...queue]
    const safeStart = Math.max(0, Math.min(startIndex, orderedQueue.length - 1))
    const nextShuffle = shuffled !== undefined ? shuffled : get().shuffle
    const nextQueue = nextShuffle ? shuffleItems(orderedQueue) : orderedQueue
    const nextIndex = nextShuffle ? 0 : safeStart
    const target = nextQueue[nextIndex]!
    const validSource = hasValidAudioSource(target)

    set({
      queue: nextQueue,
      originalQueue: orderedQueue,
      currentIndex: nextIndex,
      shuffle: nextShuffle,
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

      if (state.shuffle && state.queue.length > 1) {
        const current = getCurrentTrack(state)
        const baseOriginal =
          state.originalQueue.length > 0 ? state.originalQueue : state.queue
        const nextQueue = shuffleCycleAvoidingImmediateRepeat(baseOriginal, current?.id)
        const nextTrack = nextQueue[0]!
        const validSource = hasValidAudioSource(nextTrack)
        set({
          queue: nextQueue,
          currentIndex: 0,
          positionSeconds: 0,
          durationSeconds: nextTrack.durationSeconds,
          isPlaying: validSource,
          isBuffering: false,
          audioError: validSource
            ? null
            : 'No playable audio source is available for this track.',
          currentSessionId: validSource ? createPlaybackSessionId() : null,
        })
        return
      }

      const wrappedTrack = state.queue[0]!
      const validSource = hasValidAudioSource(wrappedTrack)
      set({
        currentIndex: 0,
        positionSeconds: 0,
        durationSeconds: wrappedTrack.durationSeconds,
        isPlaying: validSource,
        isBuffering: false,
        audioError: validSource ? null : 'No playable audio source is available for this track.',
        currentSessionId: validSource ? createPlaybackSessionId() : null,
      })
      return
    }

    const nextTrack = state.queue[candidate]!
    const validSource = hasValidAudioSource(nextTrack)
    set({
      currentIndex: candidate,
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
    const maxDuration =
      state.durationSeconds > 0 ? state.durationSeconds : (track?.durationSeconds ?? 0)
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

  toggleShuffle: () =>
    set((state) => {
      if (!state.shuffle) {
        if (state.queue.length === 0) {
          return { shuffle: true }
        }
        const baseOriginal =
          state.originalQueue.length > 0 ? [...state.originalQueue] : [...state.queue]
        if (state.queue.length <= 1) {
          return {
            shuffle: true,
            originalQueue: baseOriginal,
          }
        }
        const shuffledQueue = shuffleWithAnchor(state.queue, state.currentIndex)
        return {
          shuffle: true,
          originalQueue: baseOriginal,
          queue: shuffledQueue,
          currentIndex: 0,
        }
      }

      if (state.queue.length === 0) {
        return { shuffle: false }
      }
      const restored =
        state.originalQueue.length > 0 ? [...state.originalQueue] : [...state.queue]
      const current = getCurrentTrack(state)
      const restoredIndex = current ? restored.findIndex((item) => item.id === current.id) : 0
      return {
        shuffle: false,
        queue: restored,
        originalQueue: restored,
        currentIndex: restoredIndex >= 0 ? restoredIndex : 0,
      }
    }),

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
          originalQueue: [track],
          currentIndex: 0,
          durationSeconds: track.durationSeconds,
          positionSeconds: 0,
          isPlaying: false,
          audioError: validSource ? null : 'No playable audio source is available for this track.',
        }
      }
      return {
        queue: [...state.queue, track],
        originalQueue: [...state.originalQueue, track],
      }
    })
  },

  playNext: (track) => {
    set((state) => {
      if (state.queue.length === 0) {
        const validSource = hasValidAudioSource(track)
        return {
          queue: [track],
          originalQueue: [track],
          currentIndex: 0,
          durationSeconds: track.durationSeconds,
          positionSeconds: 0,
          isPlaying: false,
          audioError: validSource ? null : 'No playable audio source is available for this track.',
        }
      }
      const nextQueue = [...state.queue]
      nextQueue.splice(state.currentIndex + 1, 0, track)

      const current = getCurrentTrack(state)
      const nextOriginal = [...state.originalQueue]
      const origIndex = current
        ? nextOriginal.findIndex((item) => item.id === current.id)
        : nextOriginal.length - 1
      nextOriginal.splice(origIndex >= 0 ? origIndex + 1 : nextOriginal.length, 0, track)

      return {
        queue: nextQueue,
        originalQueue: nextOriginal,
      }
    })
  },

  removeFromQueue: (index) => {
    set((state) => {
      if (index < 0 || index >= state.queue.length) {
        return state
      }
      const removedTrack = state.queue[index]
      const nextQueue = state.queue.filter((_, itemIndex) => itemIndex !== index)
      const removeOriginalIdx = removedTrack
        ? state.originalQueue.findIndex((item) => item.id === removedTrack.id)
        : -1
      const nextOriginal =
        removeOriginalIdx >= 0
          ? state.originalQueue.filter((_, i) => i !== removeOriginalIdx)
          : state.originalQueue

      if (nextQueue.length === 0) {
        return {
          queue: [],
          originalQueue: [],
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
        return {
          queue: nextQueue,
          originalQueue: nextOriginal,
          currentIndex: state.currentIndex - 1,
        }
      }

      if (index === state.currentIndex) {
        const nextIndex = Math.min(state.currentIndex, nextQueue.length - 1)
        const replacement = nextQueue[nextIndex]!
        const validSource = hasValidAudioSource(replacement)
        return {
          queue: nextQueue,
          originalQueue: nextOriginal,
          currentIndex: nextIndex,
          positionSeconds: 0,
          durationSeconds: replacement.durationSeconds,
          isPlaying: state.isPlaying && validSource,
          audioError: validSource ? null : 'No playable audio source is available for this track.',
          currentSessionId:
            state.isPlaying && validSource ? createPlaybackSessionId() : null,
        }
      }

      return { queue: nextQueue, originalQueue: nextOriginal }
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
        originalQueue: state.shuffle ? state.originalQueue : nextQueue,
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
      originalQueue: [],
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
