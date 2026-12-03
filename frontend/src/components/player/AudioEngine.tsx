import { useEffect, useRef } from 'react'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

/**
 * Headless HTML5 Audio engine synchronized with playerStore, Media Session API,
 * and session-based listening history tracking.
 */
export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const recordedSessionRef = useRef<string | null>(null)
  const lastSeekIdRef = useRef<number>(0)

  const queue = usePlayerStore((state) => state.queue)
  const currentIndex = usePlayerStore((state) => state.currentIndex)
  const currentSessionId = usePlayerStore((state) => state.currentSessionId)
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const positionSeconds = usePlayerStore((state) => state.positionSeconds)
  const seekRequestId = usePlayerStore((state) => state.seekRequestId)
  const volume = usePlayerStore((state) => state.volume)
  const muted = usePlayerStore((state) => state.muted)
  const repeat = usePlayerStore((state) => state.repeat)

  const syncTime = usePlayerStore((state) => state.syncTime)
  const syncDuration = usePlayerStore((state) => state.syncDuration)
  const setBuffering = usePlayerStore((state) => state.setBuffering)
  const setAudioError = usePlayerStore((state) => state.setAudioError)
  const pause = usePlayerStore((state) => state.pause)
  const play = usePlayerStore((state) => state.play)
  const next = usePlayerStore((state) => state.next)
  const previous = usePlayerStore((state) => state.previous)

  const autoplayNext = useLibraryStore((state) => state.settings.autoplayNext)
  const recordHistory = useLibraryStore((state) => state.recordHistory)
  const sleepTimerEndsAt = useUiStore((state) => state.sleepTimerEndsAt)
  const setSleepTimer = useUiStore((state) => state.setSleepTimer)

  const currentTrack = queue[currentIndex] ?? null

  // Sync volume & mute state to the audio element.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }
    audio.volume = muted ? 0 : volume
    audio.muted = muted
  }, [volume, muted])

  // Apply explicit seek requests without creating a feedback loop with timeupdate.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || seekRequestId === lastSeekIdRef.current) {
      return
    }
    lastSeekIdRef.current = seekRequestId
    try {
      audio.currentTime = positionSeconds
    } catch {
      // Ignore seek calls before metadata is ready
    }
  }, [seekRequestId, positionSeconds])

  // Synchronize play/pause transitions and source changes.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    if (!currentTrack || !currentTrack.audioUrl) {
      audio.pause()
      return
    }

    if (isPlaying) {
      const playPromise = audio.play()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((error: unknown) => {
          const isAbort =
            error instanceof DOMException && error.name === 'AbortError'
          if (isAbort) {
            return
          }
          setAudioError('Playback was blocked or the audio source could not be started.')
        })
      }
    } else {
      audio.pause()
    }
  }, [currentTrack?.id, currentTrack?.audioUrl, isPlaying, setAudioError])

  // Log a unique listening history entry once per playback session ID.
  useEffect(() => {
    if (
      isPlaying &&
      currentTrack &&
      currentTrack.audioUrl &&
      currentSessionId &&
      recordedSessionRef.current !== currentSessionId
    ) {
      recordedSessionRef.current = currentSessionId
      recordHistory(currentTrack.id, currentSessionId)
    }
  }, [isPlaying, currentTrack, currentSessionId, recordHistory])

  // Pause playback automatically when an active sleep timer expires.
  useEffect(() => {
    if (!sleepTimerEndsAt) {
      return
    }
    const remainingMs = Math.max(0, sleepTimerEndsAt - Date.now())
    const timeoutId = window.setTimeout(() => {
      pause()
      setSleepTimer(null)
    }, remainingMs)
    return () => window.clearTimeout(timeoutId)
  }, [sleepTimerEndsAt, pause, setSleepTimer])

  // Bind OS / browser Media Session controls.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return
    }
    if (currentTrack && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artistName,
        album: currentTrack.albumTitle ?? 'ZOLO',
      })
    }
    navigator.mediaSession.setActionHandler('play', () => play())
    navigator.mediaSession.setActionHandler('pause', () => pause())
    navigator.mediaSession.setActionHandler('previoustrack', () => previous())
    navigator.mediaSession.setActionHandler('nexttrack', () => next(false))

    return () => {
      navigator.mediaSession.setActionHandler('play', null)
      navigator.mediaSession.setActionHandler('pause', null)
      navigator.mediaSession.setActionHandler('previoustrack', null)
      navigator.mediaSession.setActionHandler('nexttrack', null)
    }
  }, [currentTrack, play, pause, previous, next])

  return (
    <audio
      ref={audioRef}
      data-testid="zolo-audio-engine"
      src={currentTrack?.audioUrl || undefined}
      preload="metadata"
      onLoadedMetadata={(event) => {
        setBuffering(false)
        const duration = event.currentTarget.duration
        if (Number.isFinite(duration) && duration > 0) {
          syncDuration(duration)
        }
      }}
      onTimeUpdate={(event) => {
        syncTime(event.currentTarget.currentTime)
      }}
      onWaiting={() => {
        setBuffering(true)
      }}
      onCanPlay={() => {
        setBuffering(false)
      }}
      onPlaying={() => {
        setBuffering(false)
        setAudioError(null)
      }}
      onEnded={() => {
        if (repeat === 'one') {
          next(true)
          return
        }
        if (!autoplayNext) {
          pause()
          syncTime(0)
          return
        }
        next(true)
      }}
      onError={() => {
        if (!currentTrack?.audioUrl) {
          return
        }
        setAudioError(`Unable to play "${currentTrack.title}". Audio source is unavailable or invalid.`)
      }}
    />
  )
}
