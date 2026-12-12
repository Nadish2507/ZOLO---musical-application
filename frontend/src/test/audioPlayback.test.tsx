import { StrictMode } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudioEngine } from '@/components/player/AudioEngine'
import { FullscreenPlayer } from '@/components/player/FullscreenPlayer'
import { PlayBar } from '@/components/player/PlayBar'
import {
  clearDemoAudioCache,
  DEMO_DURATION_SECONDS,
  DEMO_SAMPLE_RATE,
  getDemoAudioUrl,
} from '@/lib/demoAudio'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'
import type { SongCard } from '@/types/catalog'

const SONG_A: SongCard = {
  id: 'track-alpha',
  title: 'Midnight Horizon',
  artistName: 'Nova Ell',
  artistId: 'nova-ell',
  artists: [{ id: 'nova-ell', name: 'Nova Ell', role: 'PRIMARY', displayOrder: 1 }],
  albumId: 'afterglow',
  albumTitle: 'Afterglow',
  durationSeconds: 185,
  explicitContent: false,
  coverSeed: 'afterglow',
  artworkUrl: null,
  genreName: 'Synthwave',
  genreId: 'synthwave',
  genres: [],
  trackNumber: 1,
  releaseDate: '2025-02-01',
  playCount: 1000,
}

const SONG_B: SongCard = {
  ...SONG_A,
  id: 'track-beta',
  title: 'Glass Skyline',
  trackNumber: 2,
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = ''
  for (let i = 0; i < length; i += 1) {
    out += String.fromCharCode(view.getUint8(offset + i))
  }
  return out
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('Demo Audio Generation & AudioEngine Playback Lifecycle', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearDemoAudioCache()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
    usePlayerStore.setState({
      volume: 0.8,
      muted: false,
      shuffle: false,
      repeat: 'off',
      seekRequestId: 0,
    })
    useUiStore.setState({
      fullscreenPlayerOpen: false,
      queueOpen: false,
      sleepTimerEndsAt: null,
      sleepTimerMinutes: null,
    })
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  afterEach(() => {
    clearDemoAudioCache()
    vi.useRealTimers()
  })

  it('synthesizes a valid 24-second continuous PCM WAV with non-zero waveform and fallback data URI', async () => {
    let capturedBlob: Blob | null = null
    const originalCreateObjectURL = URL.createObjectURL
    const originalRevokeObjectURL = URL.revokeObjectURL

    URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      capturedBlob = blob as Blob
      return 'blob:http://localhost:5173/demo-track-alpha'
    })
    URL.revokeObjectURL = vi.fn()

    try {
      const url = getDemoAudioUrl('track-alpha')
      expect(url).toBe('blob:http://localhost:5173/demo-track-alpha')
      expect(capturedBlob).not.toBeNull()

      const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as ArrayBuffer)
        reader.onerror = () => reject(reader.error)
        reader.readAsArrayBuffer(capturedBlob!)
      })
      const view = new DataView(buffer)

      expect(readAscii(view, 0, 4)).toBe('RIFF')
      expect(readAscii(view, 8, 4)).toBe('WAVE')
      expect(readAscii(view, 12, 4)).toBe('fmt ')
      expect(view.getUint16(20, true)).toBe(1) // PCM
      expect(view.getUint16(22, true)).toBe(1) // mono
      expect(view.getUint32(24, true)).toBe(DEMO_SAMPLE_RATE)
      expect(view.getUint16(34, true)).toBe(16) // 16-bit
      expect(readAscii(view, 36, 4)).toBe('data')

      const dataBytes = view.getUint32(40, true)
      const duration = dataBytes / (DEMO_SAMPLE_RATE * 2)
      expect(duration).toBe(DEMO_DURATION_SECONDS)
      expect(duration).toBeGreaterThanOrEqual(20)

      // Confirm audible samples exist at start, middle, and late playback (not a 1s beep)
      const checkWindowHasEnergy = (second: number) => {
        const startSample = Math.floor(second * DEMO_SAMPLE_RATE)
        let peak = 0
        for (let i = 0; i < 500; i += 1) {
          const sample = Math.abs(view.getInt16(44 + (startSample + i) * 2, true))
          if (sample > peak) peak = sample
        }
        expect(peak).toBeGreaterThan(500)
      }
      checkWindowHasEnergy(1)
      checkWindowHasEnergy(10)
      checkWindowHasEnergy(20)

      clearDemoAudioCache()
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost:5173/demo-track-alpha')

      // Fallback to base64 data URI when URL.createObjectURL is unavailable
      ;(URL as unknown as { createObjectURL?: unknown }).createObjectURL = undefined
      const dataUrl = getDemoAudioUrl('track-fallback')
      expect(dataUrl.startsWith('data:audio/wav;base64,')).toBe(true)
    } finally {
      URL.createObjectURL = originalCreateObjectURL
      URL.revokeObjectURL = originalRevokeObjectURL
    }
  })

  it('plays continuously under StrictMode, updates progress smoothly, pauses, and resumes from paused position', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    const loadSpy = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})

    render(
      <StrictMode>
        <MemoryRouter>
          <AudioEngine />
          <PlayBar />
          <FullscreenPlayer />
        </MemoryRouter>
      </StrictMode>,
    )

    const track1 = toPlayerTrack(SONG_A)
    const track2 = toPlayerTrack(SONG_B)

    act(() => {
      usePlayerStore.getState().selectTrack(track1, [track1, track2], true)
    })

    const audio = screen.getByTestId('zolo-audio-engine') as HTMLAudioElement
    expect(audio.getAttribute('src')).toBe(track1.audioUrl)
    expect(loadSpy).toHaveBeenCalled()
    expect(playSpy).toHaveBeenCalled()

    const player = screen.getByRole('region', { name: /music player/i })
    expect(within(player).getByRole('button', { name: /^pause$/i })).toBeInTheDocument()

    // Wait >1.5s to ensure state does not revert back to Play prematurely
    act(() => {
      vi.advanceTimersByTime(1500)
    })
    expect(usePlayerStore.getState().isPlaying).toBe(true)
    expect(within(player).getByRole('button', { name: /^pause$/i })).toBeInTheDocument()

    // Emit play, playing, loadedmetadata, and timeupdate ticks
    fireEvent.play(audio)
    fireEvent.playing(audio)
    Object.defineProperty(audio, 'readyState', { configurable: true, value: 4 })
    Object.defineProperty(audio, 'duration', { configurable: true, value: DEMO_DURATION_SECONDS })
    fireEvent.loadedMetadata(audio)
    expect(usePlayerStore.getState().isPlaying).toBe(true)
    expect(usePlayerStore.getState().durationSeconds).toBe(DEMO_DURATION_SECONDS)

    for (const t of [0.3, 1.4, 6.2]) {
      Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: t })
      fireEvent.timeUpdate(audio)
    }

    expect(usePlayerStore.getState().positionSeconds).toBe(6.2)
    const slider = within(player).getByRole('slider', { name: /playback progress/i }) as HTMLInputElement
    expect(slider).not.toBeDisabled()
    expect(Number(slider.value)).toBe(6.2)
    expect(within(player).getByText('0:06')).toBeInTheDocument()

    // Demo audio supports seeking forward and backward via slider
    fireEvent.change(slider, { target: { value: '14.5' } })
    expect(usePlayerStore.getState().positionSeconds).toBe(14.5)
    expect(audio.currentTime).toBe(14.5)

    fireEvent.change(slider, { target: { value: '6.2' } })
    expect(usePlayerStore.getState().positionSeconds).toBe(6.2)
    expect(audio.currentTime).toBe(6.2)

    // Pause keeps position and stops playback
    const loadCallsBeforePause = loadSpy.mock.calls.length
    await user.click(within(player).getByRole('button', { name: /^pause$/i }))
    expect(usePlayerStore.getState().isPlaying).toBe(false)
    expect(usePlayerStore.getState().positionSeconds).toBe(6.2)
    expect(pauseSpy).toHaveBeenCalled()
    expect(within(player).getByRole('button', { name: /^play$/i })).toBeInTheDocument()

    // Resume continues from 6.2 without reloading or resetting currentTime
    const playCallsBeforeResume = playSpy.mock.calls.length
    await user.click(within(player).getByRole('button', { name: /^play$/i }))
    expect(usePlayerStore.getState().isPlaying).toBe(true)
    expect(usePlayerStore.getState().positionSeconds).toBe(6.2)
    expect(loadSpy.mock.calls.length).toBe(loadCallsBeforePause)
    expect(playSpy.mock.calls.length).toBe(playCallsBeforeResume + 1)
    expect(audio.currentTime).toBe(6.2)
  })

  it('switches tracks via Next/Previous, cleans up old sources, and restarts cleanly on repeat-one/ended', async () => {
    const user = userEvent.setup()
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    const loadSpy = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})

    render(
      <MemoryRouter>
        <AudioEngine />
        <PlayBar />
      </MemoryRouter>,
    )

    const track1 = toPlayerTrack(SONG_A)
    const track2 = toPlayerTrack(SONG_B)

    act(() => {
      usePlayerStore.getState().selectTrack(track1, [track1, track2], true)
    })

    const audio = screen.getByTestId('zolo-audio-engine') as HTMLAudioElement
    Object.defineProperty(audio, 'paused', { configurable: true, writable: true, value: false })

    // Next track loads Track 2 and cleans up previous source
    const loadCallsBeforeNext = loadSpy.mock.calls.length
    await user.click(screen.getByRole('button', { name: /next track/i }))
    expect(usePlayerStore.getState().currentIndex).toBe(1)
    expect(audio.getAttribute('src')).toBe(track2.audioUrl)
    expect(pauseSpy).toHaveBeenCalled()
    expect(loadSpy.mock.calls.length).toBeGreaterThan(loadCallsBeforeNext)

    // Previous track returns to Track 1
    await user.click(screen.getByRole('button', { name: /previous track/i }))
    expect(usePlayerStore.getState().currentIndex).toBe(0)
    expect(audio.getAttribute('src')).toBe(track1.audioUrl)

    // Repeat 'one': ended replays Track 1 and invokes audio.play() again
    usePlayerStore.setState({ repeat: 'one' })
    const playCallsBeforeRepeat = playSpy.mock.calls.length
    fireEvent.ended(audio)
    expect(usePlayerStore.getState().currentIndex).toBe(0)
    expect(usePlayerStore.getState().isPlaying).toBe(true)
    expect(playSpy.mock.calls.length).toBe(playCallsBeforeRepeat + 1)

    // Repeat 'off' on last track stops cleanly at 0
    usePlayerStore.setState({ repeat: 'off', currentIndex: 1 })
    fireEvent.ended(audio)
    expect(usePlayerStore.getState().isPlaying).toBe(false)
    expect(usePlayerStore.getState().positionSeconds).toBe(0)

    // clearQueue removes src and releases media element
    act(() => {
      usePlayerStore.getState().clearQueue()
    })
    expect(audio.getAttribute('src')).toBeNull()
  })

  it('reports audio errors clearly and ignores stale play rejections after switching tracks', async () => {
    const firstPlay = deferred<void>()
    let call = 0
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => {
      call += 1
      if (call === 1) return firstPlay.promise
      if (call === 2) return Promise.resolve()
      return Promise.reject(new DOMException('Autoplay blocked', 'NotAllowedError'))
    })
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})

    render(
      <MemoryRouter>
        <AudioEngine />
        <PlayBar />
        <FullscreenPlayer />
      </MemoryRouter>,
    )

    const track1 = toPlayerTrack(SONG_A)
    const track2 = toPlayerTrack(SONG_B)

    // Start Track 1, then immediately switch to Track 2 before Track 1's play() settles
    act(() => {
      usePlayerStore.getState().selectTrack(track1, [track1, track2], true)
    })
    act(() => {
      usePlayerStore.getState().next(false)
    })

    // Late failure on Track 1 must NOT overwrite Track 2 playback
    await act(async () => {
      firstPlay.reject(new DOMException('Old source error', 'NotSupportedError'))
      await Promise.resolve()
    })
    expect(usePlayerStore.getState().isPlaying).toBe(true)
    expect(usePlayerStore.getState().audioError).toBeNull()

    // Trigger genuine HTMLMediaElement MediaError on Track 2
    const audio = screen.getByTestId('zolo-audio-engine') as HTMLAudioElement
    Object.defineProperty(audio, 'error', { configurable: true, value: { code: 3 } })
    fireEvent.error(audio)

    expect(usePlayerStore.getState().isPlaying).toBe(false)
    expect(screen.getByRole('alert')).toHaveTextContent(/unable to decode audio/i)

    // Trigger NotAllowedError rejection on next play attempt
    act(() => {
      usePlayerStore.getState().play()
    })
    await act(async () => {
      await Promise.resolve()
    })
    expect(usePlayerStore.getState().isPlaying).toBe(false)
    expect(screen.getByRole('alert')).toHaveTextContent(/blocked automatic playback/i)
  })

  it('does not call audio.pause() during normal React rerenders, store updates, or spurious DOM pause events while playing', () => {
    let audioPaused = true
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async () => {
      audioPaused = false
    })
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {
      audioPaused = true
    })
    const loadSpy = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})
    playSpy.mockClear()
    pauseSpy.mockClear()
    loadSpy.mockClear()

    function Host({ tick }: { tick: number }) {
      return (
        <StrictMode>
          <MemoryRouter>
            <div data-tick={tick}>
              <AudioEngine />
              <PlayBar />
            </div>
          </MemoryRouter>
        </StrictMode>
      )
    }

    const { rerender, unmount } = render(<Host tick={0} />)
    const audio = screen.getByTestId('zolo-audio-engine') as HTMLAudioElement
    Object.defineProperty(audio, 'paused', {
      configurable: true,
      get: () => audioPaused,
    })

    // Initial mount with empty queue must not spuriously invoke pause()
    expect(pauseSpy).not.toHaveBeenCalled()

    const track1 = toPlayerTrack(SONG_A)
    const track2 = toPlayerTrack(SONG_B)

    act(() => {
      usePlayerStore.getState().selectTrack(track1, [track1], true)
    })

    expect(playSpy).toHaveBeenCalledTimes(1)
    expect(pauseSpy).not.toHaveBeenCalled()

    // Simulate active playback progression around 0.4-0.6s and parent rerenders
    fireEvent.play(audio)
    fireEvent.playing(audio)
    Object.defineProperty(audio, 'duration', { configurable: true, value: DEMO_DURATION_SECONDS })
    fireEvent.loadedMetadata(audio)

    for (const position of [0.45, 0.6, 3.2, 10.5]) {
      Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: position })
      fireEvent.timeUpdate(audio)
    }
    expect(usePlayerStore.getState().audioError).toBeNull()
    expect(usePlayerStore.getState().isPlaying).toBe(true)

    rerender(<Host tick={1} />)
    rerender(<Host tick={2} />)
    expect(usePlayerStore.getState().isPlaying).toBe(true)

    act(() => {
      usePlayerStore.getState().setVolume(0.6)
      usePlayerStore.getState().cycleRepeat()
      usePlayerStore.getState().addToQueue(track2)
      useLibraryStore.getState().toggleLikeSong(track1.id)
    })
    expect(usePlayerStore.getState().isPlaying).toBe(true)

    // Even if the media element emits an internal pause event, store playback state stays active
    fireEvent.pause(audio)

    expect(usePlayerStore.getState().audioError).toBeNull()
    expect(usePlayerStore.getState().isPlaying).toBe(true)
    expect(usePlayerStore.getState().positionSeconds).toBe(10.5)
    expect(pauseSpy).not.toHaveBeenCalled()
    expect(playSpy).toHaveBeenCalledTimes(1)

    // Only explicit user pause (or unmount) pauses the HTMLAudioElement
    act(() => {
      usePlayerStore.getState().pause()
    })
    expect(pauseSpy).toHaveBeenCalledTimes(1)
    expect(usePlayerStore.getState().isPlaying).toBe(false)

    unmount()
  })
})
