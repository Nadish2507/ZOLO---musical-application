import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axios, { AxiosError, type AxiosAdapter } from 'axios'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_AUDIO_UPLOAD_BYTES, validateAudioUploadFile } from '@/api/admin'
import { resolveStreamEndpointUrl } from '@/api/catalog'
import { api } from '@/api/client'
import { routes } from '@/app/router'
import { AudioEngine } from '@/components/player/AudioEngine'
import { PlayBar } from '@/components/player/PlayBar'
import { clearDemoAudioCache } from '@/lib/demoAudio'
import { toPlayerTrack } from '@/player/mapTrack'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'
import type { AuthUser } from '@/types/auth'
import type { SongCard } from '@/types/catalog'

const ADMIN_USER: AuthUser = {
  id: 1,
  email: 'admin@zolo.app',
  username: 'zolo_admin',
  displayName: 'ZOLO Admin',
  bio: null,
  roles: ['ROLE_USER', 'ROLE_ADMIN'],
}

const LISTENER_USER: AuthUser = {
  id: 2,
  email: 'listener@zolo.app',
  username: 'zolo_listener',
  displayName: 'Listener',
  bio: null,
  roles: ['ROLE_USER'],
}

const STREAM_SONG_ONE: SongCard = {
  id: 'song-real-1',
  title: 'Real Stream One',
  artistName: 'Nova Ell',
  artistId: 'nova-ell',
  artists: [{ id: 'nova-ell', name: 'Nova Ell', role: 'PRIMARY', displayOrder: 1 }],
  albumId: 'afterglow',
  albumTitle: 'Afterglow',
  durationSeconds: 210,
  explicitContent: false,
  coverSeed: 'afterglow',
  artworkUrl: null,
  genreName: 'Synthwave',
  genreId: 'synthwave',
  genres: [],
  trackNumber: 1,
  releaseDate: '2025-05-01',
  playCount: 500,
  hasAudio: true,
}

const STREAM_SONG_TWO: SongCard = {
  ...STREAM_SONG_ONE,
  id: 'song-real-2',
  title: 'Real Stream Two',
  trackNumber: 2,
  hasAudio: true,
}

const DEMO_FALLBACK_SONG: SongCard = {
  ...STREAM_SONG_ONE,
  id: 'song-demo-3',
  title: 'Demo Fallback Three',
  trackNumber: 3,
  hasAudio: false,
}

function makeValidWavFile(name = 'master.wav'): File {
  const bytes = new Uint8Array(64)
  bytes.set([0x52, 0x49, 0x46, 0x46], 0) // RIFF
  bytes.set([0x57, 0x41, 0x56, 0x45], 8) // WAVE
  return new File([bytes], name, { type: 'audio/wav' })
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

describe('Phase 10B Stage 2 — Real Audio Streaming & Admin Audio Management', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    clearDemoAudioCache()
    api.defaults.adapter = originalAdapter
    useAuthStore.getState().clearSession()
    useAuthStore.setState({ isInitializing: false, hasInitialized: true })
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
    api.defaults.adapter = originalAdapter
    clearDemoAudioCache()
  })

  it('maps songs with READY audio to real streaming tracks and retains demo fallback for others', () => {
    const streamTrack = toPlayerTrack(STREAM_SONG_ONE)
    expect(streamTrack.hasAudio).toBe(true)
    expect(streamTrack.isDemoAudio).toBe(false)
    expect(streamTrack.audioUrl).toBeUndefined()

    const demoTrack = toPlayerTrack(DEMO_FALLBACK_SONG)
    expect(demoTrack.hasAudio).toBe(false)
    expect(demoTrack.isDemoAudio).toBe(true)
    expect(demoTrack.audioUrl).toBeTruthy()

    expect(resolveStreamEndpointUrl('/songs/song-real-1/stream?st=abc')).toBe(
      'http://localhost:8080/api/songs/song-real-1/stream?st=abc',
    )
    expect(resolveStreamEndpointUrl('/api/songs/song-real-1/stream?st=abc')).toBe(
      'http://localhost:8080/api/songs/song-real-1/stream?st=abc',
    )
  })

  it('streams authenticated real audio, supports seeking and pause/resume, and switches cleanly to demo fallback', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'listener-jwt',
      user: LISTENER_USER,
    })

    let streamSessionCalls = 0
    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/songs/song-real-1/stream-session' && config.method === 'post') {
        streamSessionCalls += 1
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            songId: 'song-real-1',
            streamUrl: '/songs/song-real-1/stream?st=ticket-one',
            mimeType: 'audio/wav',
            fileSizeBytes: 128000,
            durationSeconds: 210,
            expiresInSeconds: 300,
          },
        }
      }
      if (config.url === '/library/history') {
        return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined }
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`)
    })

    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    const loadSpy = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})

    render(
      <MemoryRouter>
        <AudioEngine />
        <PlayBar />
      </MemoryRouter>,
    )

    const realTrack = toPlayerTrack(STREAM_SONG_ONE)
    const fallbackTrack = toPlayerTrack(DEMO_FALLBACK_SONG)

    act(() => {
      usePlayerStore.getState().selectTrack(realTrack, [realTrack, fallbackTrack], true)
    })

    const audio = screen.getByTestId('zolo-audio-engine') as HTMLAudioElement
    await waitFor(() => {
      expect(audio.getAttribute('src')).toBe(
        'http://localhost:8080/api/songs/song-real-1/stream?st=ticket-one',
      )
    })
    expect(streamSessionCalls).toBe(1)
    expect(screen.queryByText('Demo tone')).not.toBeInTheDocument()
    expect(playSpy).toHaveBeenCalled()

    Object.defineProperty(audio, 'readyState', { configurable: true, value: 4 })
    Object.defineProperty(audio, 'duration', { configurable: true, value: 210 })
    fireEvent.loadedMetadata(audio)
    fireEvent.playing(audio)

    Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 18 })
    fireEvent.timeUpdate(audio)
    expect(usePlayerStore.getState().positionSeconds).toBe(18)

    // Progress slider in PlayBar MUST be enabled for real uploaded tracks even without static audioUrl
    const slider = screen.getByRole('slider', { name: /playback progress/i }) as HTMLInputElement
    expect(slider).not.toBeDisabled()

    // Seek forward via slider interaction
    fireEvent.change(slider, { target: { value: '95' } })
    expect(usePlayerStore.getState().positionSeconds).toBe(95)
    expect(audio.currentTime).toBe(95)

    // Seek backward via slider interaction
    fireEvent.change(slider, { target: { value: '12' } })
    expect(usePlayerStore.getState().positionSeconds).toBe(12)
    expect(audio.currentTime).toBe(12)

    // Pause and resume reuses valid stream ticket without extra session call
    act(() => {
      usePlayerStore.getState().pause()
    })
    expect(pauseSpy).toHaveBeenCalled()
    act(() => {
      usePlayerStore.getState().play()
    })
    expect(streamSessionCalls).toBe(1)

    // Next track uses synthetic demo fallback cleanly
    act(() => {
      usePlayerStore.getState().next(false)
    })
    expect(audio.getAttribute('src')).toBe(fallbackTrack.audioUrl)
    expect(screen.getByText('Demo tone')).toBeInTheDocument()
    expect(loadSpy).toHaveBeenCalled()
  })

  it('ignores stale stream-session responses and aborts superseded requests on rapid track switch', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'listener-jwt',
      user: LISTENER_USER,
    })

    const firstSession = deferred<{
      songId: string
      streamUrl: string
      mimeType: string
      fileSizeBytes: number
      durationSeconds: number
      expiresInSeconds: number
    }>()
    let firstStarted = false
    let firstAborted = false

    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/songs/song-real-1/stream-session') {
        firstStarted = true
        if (config.signal?.aborted) {
          firstAborted = true
        } else {
          config.signal?.addEventListener?.('abort', () => {
            firstAborted = true
          })
        }
        const data = await firstSession.promise
        return { status: 200, statusText: 'OK', headers: {}, config, data }
      }
      if (config.url === '/songs/song-real-2/stream-session') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            songId: 'song-real-2',
            streamUrl: '/songs/song-real-2/stream?st=ticket-two',
            mimeType: 'audio/wav',
            fileSizeBytes: 64000,
            durationSeconds: 180,
            expiresInSeconds: 300,
          },
        }
      }
      return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined }
    })

    render(
      <MemoryRouter>
        <AudioEngine />
        <PlayBar />
      </MemoryRouter>,
    )

    const track1 = toPlayerTrack(STREAM_SONG_ONE)
    const track2 = toPlayerTrack(STREAM_SONG_TWO)

    act(() => {
      usePlayerStore.getState().selectTrack(track1, [track1, track2], true)
    })
    await waitFor(() => {
      expect(firstStarted).toBe(true)
    })
    act(() => {
      usePlayerStore.getState().next(false)
    })

    const audio = screen.getByTestId('zolo-audio-engine') as HTMLAudioElement
    await waitFor(() => {
      expect(audio.getAttribute('src')).toBe(
        'http://localhost:8080/api/songs/song-real-2/stream?st=ticket-two',
      )
    })
    expect(firstAborted).toBe(true)

    // Even if Track 1's response resolves late, it must not overwrite Track 2
    await act(async () => {
      firstSession.resolve({
        songId: 'song-real-1',
        streamUrl: '/songs/song-real-1/stream?st=stale-ticket-one',
        mimeType: 'audio/wav',
        fileSizeBytes: 64000,
        durationSeconds: 210,
        expiresInSeconds: 300,
      })
      await Promise.resolve()
    })

    expect(audio.getAttribute('src')).toBe(
      'http://localhost:8080/api/songs/song-real-2/stream?st=ticket-two',
    )
  })

  it('requires authentication for real streams and handles backend stream-session errors cleanly', async () => {
    render(
      <MemoryRouter>
        <AudioEngine />
        <PlayBar />
      </MemoryRouter>,
    )

    const realTrack = toPlayerTrack(STREAM_SONG_ONE)
    act(() => {
      usePlayerStore.getState().selectTrack(realTrack, [realTrack], true)
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(/sign in to stream uploaded audio/i)
    expect(usePlayerStore.getState().isPlaying).toBe(false)

    // Authenticated user receiving 404 from stream-session sees clear error
    useAuthStore.getState().setSession({
      accessToken: 'listener-jwt',
      user: LISTENER_USER,
    })
    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      throw new AxiosError('Not Found', 'ERR_BAD_REQUEST', config, undefined, {
        status: 404,
        statusText: 'Not Found',
        headers: {},
        config,
        data: { message: 'No ready audio asset exists for this song.' },
      })
    })

    act(() => {
      usePlayerStore.getState().play()
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(/no ready audio asset/i)
    expect(usePlayerStore.getState().isPlaying).toBe(false)
  })

  it('validates file signatures and size limits client-side and supports Admin upload and removal', async () => {
    const fakeMp3 = new File(['<html>not audio</html>'], 'fake.mp3', { type: 'audio/mpeg' })
    expect(await validateAudioUploadFile(fakeMp3)).toMatch(/signature does not match/i)

    const oversized = new File([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45])], 'huge.wav', {
      type: 'audio/wav',
    })
    Object.defineProperty(oversized, 'size', { value: MAX_AUDIO_UPLOAD_BYTES + 1 })
    expect(await validateAudioUploadFile(oversized)).toMatch(/exceeds the 50 MB upload limit/i)

    useAuthStore.getState().setSession({
      accessToken: 'admin-jwt',
      user: ADMIN_USER,
    })

    let deletedCalled = false
    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/admin/health') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { status: 'UP', service: 'zolo-admin' },
        }
      }
      if (config.url === '/admin/songs' && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: [
            {
              song: DEMO_FALLBACK_SONG,
              releaseStatus: 'PUBLISHED',
              audio: null,
            },
          ],
        }
      }
      if (config.url === '/admin/songs/song-demo-3/audio' && config.method === 'post') {
        config.onUploadProgress?.({ loaded: 64, total: 64, bytes: 64, lengthComputable: true } as never)
        return {
          status: 201,
          statusText: 'Created',
          headers: {},
          config,
          data: {
            assetId: 'aud-uploaded-1',
            songId: 'song-demo-3',
            storageProvider: 'cloudinary',
            storageObjectKey: 'zolo/audio/song-demo-3/master.wav',
            originalFilename: 'master.wav',
            mimeType: 'audio/wav',
            audioFormat: 'WAV',
            fileSizeBytes: 64,
            durationSeconds: 222,
            sha256Checksum: 'a'.repeat(64),
            uploadStatus: 'READY',
            failureReason: null,
            createdAt: '2026-12-10T10:00:00Z',
            updatedAt: '2026-12-10T10:00:00Z',
          },
        }
      }
      if (config.url === '/admin/songs/song-demo-3/audio' && config.method === 'delete') {
        deletedCalled = true
        return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined }
      }
      throw new Error(`Unexpected admin API call: ${config.method} ${config.url}`)
    })

    const user = userEvent.setup({ delay: null })
    const router = createMemoryRouter(routes, { initialEntries: ['/admin'] })
    render(<RouterProvider router={router} />)

    await user.click(await screen.findByRole('tab', { name: /songs/i }))
    expect(await screen.findByText(/live song audio assets \(1\)/i)).toBeInTheDocument()
    expect(screen.getByText(/demo fallback \(no audio\)/i)).toBeInTheDocument()

    // Rejects spoofed signature file before touching backend
    const fileInput = screen.getByLabelText(/audio file \(mp3, wav, flac, ogg, aac, m4a/i)
    await user.upload(fileInput, fakeMp3)
    await user.click(screen.getByRole('button', { name: /upload audio asset/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/signature does not match/i)

    // Valid WAV upload succeeds and updates status to READY
    const validWav = makeValidWavFile('master.wav')
    await user.upload(fileInput, validWav)
    await user.click(screen.getByRole('button', { name: /upload audio asset/i }))

    await waitFor(() => {
      const alertText = screen.queryByRole('alert')?.textContent
      expect(alertText).toBeUndefined()
      expect(screen.getByRole('status')).toHaveTextContent(/status: READY/i)
    })
    expect(screen.getByText(/File: master\.wav/i)).toBeInTheDocument()

    // Remove audio deletes active asset cleanly
    await user.click(screen.getByRole('button', { name: /remove audio for demo fallback three/i }))
    await waitFor(() => {
      expect(deletedCalled).toBe(true)
    })
    expect(screen.getByText(/demo fallback \(no audio\)/i)).toBeInTheDocument()

    // Ignore unused import warning check
    expect(axios.isCancel).toBeTypeOf('function')
  })
})
