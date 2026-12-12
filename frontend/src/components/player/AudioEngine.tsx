import { useEffect, useRef } from 'react'
import axios from 'axios'
import { createStreamSession, resolveStreamEndpointUrl } from '@/api/catalog'
import { getErrorMessage } from '@/api/errors'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'

function describeMediaError(mediaError: MediaError | null, trackTitle: string): string {
  switch (mediaError?.code) {
    case 1:
      return `Playback of "${trackTitle}" was aborted before loading completed.`
    case 2:
      return `Network error interrupted playback of "${trackTitle}".`
    case 3:
      return `Unable to decode audio for "${trackTitle}".`
    case 4:
      return `Audio format or source for "${trackTitle}" is unavailable or unsupported.`
    default:
      return `Unable to play "${trackTitle}". Audio source is unavailable or invalid.`
  }
}

function describePlayRejection(error: unknown, trackTitle: string): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') {
      return `Browser blocked automatic playback for "${trackTitle}". Click Play to start.`
    }
    if (error.name === 'NotSupportedError') {
      return `Audio source for "${trackTitle}" is unsupported or invalid.`
    }
  }
  return `Unable to play "${trackTitle}". Playback could not be started.`
}

/**
 * Headless HTML5 Audio engine synchronized with playerStore, Media Session API,
 * sleep timer, and session-based listening history tracking.
 */
export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const loadedSrcRef = useRef<string | null>(null)
  const loadedSessionIdRef = useRef<string | null>(null)
  const wasPlayingRef = useRef<boolean>(false)
  const recordedSessionRef = useRef<string | null>(null)
  const lastSeekIdRef = useRef<number>(usePlayerStore.getState().seekRequestId)
  const pendingSeekRef = useRef<number | null>(null)
  const playRequestSeqRef = useRef<number>(0)
  const streamResolveSeqRef = useRef<number>(0)
  const streamAbortRef = useRef<AbortController | null>(null)
  const resolvedStreamRef = useRef<{ trackId: string; src: string; expiresAtMs: number } | null>(
    null,
  )

  const currentTrack = usePlayerStore((state) => state.queue[state.currentIndex] ?? null)
  const currentSessionId = usePlayerStore((state) => state.currentSessionId)
  const isPlaying = usePlayerStore((state) => state.isPlaying)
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

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const authInitialized = useAuthStore((state) => state.hasInitialized)
  const autoplayNext = useLibraryStore((state) => state.settings.autoplayNext)
  const recordHistory = useLibraryStore((state) => state.recordHistory)
  const sleepTimerEndsAt = useUiStore((state) => state.sleepTimerEndsAt)
  const setSleepTimer = useUiStore((state) => state.setSleepTimer)

  const abortStreamResolution = () => {
    streamResolveSeqRef.current += 1
    if (streamAbortRef.current) {
      streamAbortRef.current.abort()
      streamAbortRef.current = null
    }
  }

  const clearAudioSource = (audio: HTMLAudioElement) => {
    abortStreamResolution()
    const hasLoadedState =
      loadedSrcRef.current !== null || audio.hasAttribute('src') || !audio.paused
    playRequestSeqRef.current += 1
    wasPlayingRef.current = false
    loadedSrcRef.current = null
    loadedSessionIdRef.current = null
    pendingSeekRef.current = null
    if (!hasLoadedState) {
      return
    }
    if (!audio.paused) {
      audio.pause()
    }
    if (audio.hasAttribute('src')) {
      audio.removeAttribute('src')
      audio.load()
    }
  }

  // Release HTML5 audio buffers on genuine unmount to prevent memory leaks.
  useEffect(() => {
    const audio = audioRef.current
    return () => {
      if (audio) {
        clearAudioSource(audio)
      }
    }
  }, [])

  // Sync volume & mute state to the audio element.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }
    audio.volume = muted ? 0 : volume
    audio.muted = muted
  }, [volume, muted])

  // Apply explicit seek requests without subscribing to timeupdate ticks.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || seekRequestId === lastSeekIdRef.current) {
      return
    }
    lastSeekIdRef.current = seekRequestId
    const targetTime = usePlayerStore.getState().positionSeconds
    if (loadedSrcRef.current && audio.readyState >= 1) {
      try {
        audio.currentTime = targetTime
        pendingSeekRef.current =
          Math.abs(audio.currentTime - targetTime) > 1.5 ? targetTime : null
      } catch {
        pendingSeekRef.current = targetTime
      }
    } else {
      pendingSeekRef.current = targetTime
    }
  }, [seekRequestId])

  // Synchronize audio source changes, track switches, and explicit play/pause transitions.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    if (!currentTrack || (!currentTrack.audioUrl && !currentTrack.hasAudio)) {
      resolvedStreamRef.current = null
      clearAudioSource(audio)
      return
    }

    const cachedStream =
      resolvedStreamRef.current &&
      resolvedStreamRef.current.trackId === currentTrack.id &&
      resolvedStreamRef.current.expiresAtMs > Date.now()
        ? resolvedStreamRef.current.src
        : null
    const effectiveSrc = currentTrack.audioUrl ?? cachedStream

    if (!effectiveSrc && currentTrack.hasAudio) {
      if (loadedSrcRef.current !== null) {
        if (!audio.paused) {
          audio.pause()
        }
        wasPlayingRef.current = false
        loadedSrcRef.current = null
        audio.removeAttribute('src')
        audio.load()
      }

      if (!isPlaying) {
        abortStreamResolution()
        setBuffering(false)
        return
      }

      if (authInitialized && !isAuthenticated) {
        abortStreamResolution()
        setBuffering(false)
        pause()
        setAudioError('Sign in to stream uploaded audio tracks.')
        return
      }

      abortStreamResolution()
      const controller = new AbortController()
      streamAbortRef.current = controller
      const resolveSeq = streamResolveSeqRef.current
      const expectedTrackId = currentTrack.id
      const expectedTrackTitle = currentTrack.title
      setBuffering(true)

      void createStreamSession(expectedTrackId, controller.signal)
        .then((session) => {
          if (streamResolveSeqRef.current !== resolveSeq || controller.signal.aborted) {
            return
          }
          streamAbortRef.current = null
          const latestState = usePlayerStore.getState()
          const latestTrack = latestState.queue[latestState.currentIndex] ?? null
          if (!latestTrack || latestTrack.id !== expectedTrackId) {
            return
          }
          const resolvedUrl = resolveStreamEndpointUrl(session.streamUrl)
          const ttlSeconds = Number.isFinite(session.expiresInSeconds) ? session.expiresInSeconds : 300
          resolvedStreamRef.current = {
            trackId: expectedTrackId,
            src: resolvedUrl,
            expiresAtMs: Date.now() + Math.max(10, ttlSeconds - 15) * 1000,
          }

          if (!latestState.isPlaying) {
            setBuffering(false)
            return
          }

          playRequestSeqRef.current += 1
          loadedSrcRef.current = resolvedUrl
          loadedSessionIdRef.current = latestState.currentSessionId
          pendingSeekRef.current = latestState.positionSeconds > 0 ? latestState.positionSeconds : null
          audio.src = resolvedUrl
          audio.load()

          wasPlayingRef.current = true
          const playSeq = ++playRequestSeqRef.current
          const playPromise = audio.play()
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch((error: unknown) => {
              if (
                playRequestSeqRef.current !== playSeq ||
                loadedSrcRef.current !== resolvedUrl
              ) {
                return
              }
              if (error instanceof DOMException && error.name === 'AbortError') {
                return
              }
              wasPlayingRef.current = false
              setBuffering(false)
              setAudioError(describePlayRejection(error, expectedTrackTitle))
            })
          }
        })
        .catch((error: unknown) => {
          if (
            streamResolveSeqRef.current !== resolveSeq ||
            axios.isCancel(error) ||
            controller.signal.aborted
          ) {
            return
          }
          streamAbortRef.current = null
          wasPlayingRef.current = false
          setBuffering(false)
          pause()
          setAudioError(getErrorMessage(error))
        })

      return () => {
        if (streamAbortRef.current === controller) {
          controller.abort()
          streamAbortRef.current = null
        }
      }
    }

    abortStreamResolution()
    if (!effectiveSrc) {
      clearAudioSource(audio)
      return
    }

    const sourceChanged = loadedSrcRef.current !== effectiveSrc
    const sessionChanged = Boolean(
      currentSessionId && loadedSessionIdRef.current !== currentSessionId,
    )

    if (sourceChanged) {
      playRequestSeqRef.current += 1
      if (!audio.paused) {
        audio.pause()
      }
      wasPlayingRef.current = false
      loadedSrcRef.current = effectiveSrc
      loadedSessionIdRef.current = currentSessionId
      pendingSeekRef.current = null
      audio.src = effectiveSrc
      audio.load()
    } else if (sessionChanged) {
      loadedSessionIdRef.current = currentSessionId
      pendingSeekRef.current = 0
      try {
        audio.currentTime = 0
        pendingSeekRef.current = null
      } catch {
        // Apply pendingSeekRef on loadedmetadata if metadata is not ready yet.
      }
    }

    if (isPlaying) {
      const shouldStartPlayback =
        sourceChanged ||
        sessionChanged ||
        !wasPlayingRef.current ||
        audio.paused ||
        audio.ended

      if (!shouldStartPlayback) {
        return
      }

      wasPlayingRef.current = true
      const requestSeq = ++playRequestSeqRef.current
      const expectedSrc = effectiveSrc
      const playPromise = audio.play()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((error: unknown) => {
          if (
            playRequestSeqRef.current !== requestSeq ||
            loadedSrcRef.current !== expectedSrc
          ) {
            return
          }
          if (error instanceof DOMException && error.name === 'AbortError') {
            return
          }
          wasPlayingRef.current = false
          setAudioError(describePlayRejection(error, currentTrack.title))
        })
      }
    } else {
      playRequestSeqRef.current += 1
      if (wasPlayingRef.current || !audio.paused) {
        wasPlayingRef.current = false
        audio.pause()
      }
    }
  }, [
    currentTrack?.id,
    currentTrack?.audioUrl,
    currentTrack?.hasAudio,
    currentTrack?.title,
    currentSessionId,
    isPlaying,
    isAuthenticated,
    authInitialized,
    pause,
    setBuffering,
    setAudioError,
  ])

  // Log a unique listening history entry once per playback session ID.
  useEffect(() => {
    if (
      isPlaying &&
      currentTrack &&
      (currentTrack.audioUrl || currentTrack.hasAudio) &&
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
  const trackId = currentTrack?.id
  const trackTitle = currentTrack?.title
  const trackArtist = currentTrack?.artistName
  const trackAlbum = currentTrack?.albumTitle

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return
    }
    if (trackId && trackTitle && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: trackTitle,
        artist: trackArtist ?? 'ZOLO Artist',
        album: trackAlbum ?? 'ZOLO',
      })
    }
    const actions: Array<[MediaSessionAction, MediaSessionActionHandler | null]> = [
      ['play', () => play()],
      ['pause', () => pause()],
      ['previoustrack', () => previous()],
      ['nexttrack', () => next(false)],
    ]
    for (const [action, handler] of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, handler)
      } catch {
        // Ignore unsupported mediaSession actions
      }
    }

    return () => {
      for (const [action] of actions) {
        try {
          navigator.mediaSession.setActionHandler(action, null)
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  }, [trackId, trackTitle, trackArtist, trackAlbum, play, pause, previous, next])

  return (
    <audio
      ref={audioRef}
      data-testid="zolo-audio-engine"
      preload="auto"
      onLoadedMetadata={(event) => {
        if (!loadedSrcRef.current) {
          return
        }
        setBuffering(false)
        const duration = event.currentTarget.duration
        if (Number.isFinite(duration) && duration > 0) {
          syncDuration(duration)
        }
        if (pendingSeekRef.current !== null) {
          const target = pendingSeekRef.current
          pendingSeekRef.current = null
          try {
            event.currentTarget.currentTime = target
          } catch {
            // Ignore if browser rejects early seek
          }
        }
      }}
      onTimeUpdate={(event) => {
        if (!loadedSrcRef.current || pendingSeekRef.current !== null || event.currentTarget.seeking) {
          return
        }
        syncTime(event.currentTarget.currentTime)
      }}
      onSeeked={(event) => {
        if (!loadedSrcRef.current) {
          return
        }
        setBuffering(false)
        syncTime(event.currentTarget.currentTime)
      }}
      onWaiting={() => {
        if (loadedSrcRef.current) {
          setBuffering(true)
        }
      }}
      onCanPlay={(event) => {
        if (!loadedSrcRef.current) {
          return
        }
        setBuffering(false)
        if (pendingSeekRef.current !== null) {
          const target = pendingSeekRef.current
          pendingSeekRef.current = null
          try {
            event.currentTarget.currentTime = target
          } catch {
            // Ignore if browser rejects early seek
          }
        }
      }}
      onPlaying={() => {
        setBuffering(false)
        if (usePlayerStore.getState().audioError !== null) {
          setAudioError(null)
        }
      }}
      onEnded={(event) => {
        if (!loadedSrcRef.current) {
          return
        }
        if (repeat === 'one') {
          next(true)
          return
        }
        if (!autoplayNext) {
          wasPlayingRef.current = false
          pause()
          syncTime(0)
          try {
            event.currentTarget.currentTime = 0
          } catch {
            // Ignore if unseekable
          }
          return
        }
        next(true)
      }}
      onError={(event) => {
        if (!loadedSrcRef.current || (!currentTrack?.audioUrl && !currentTrack?.hasAudio)) {
          return
        }
        if (resolvedStreamRef.current?.trackId === currentTrack?.id) {
          resolvedStreamRef.current = null
        }
        wasPlayingRef.current = false
        setBuffering(false)
        setAudioError(describeMediaError(event.currentTarget.error, currentTrack.title))
      }}
    />
  )
}
