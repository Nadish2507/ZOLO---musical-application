import { beforeEach, describe, expect, it } from 'vitest'
import type { PlayerTrack } from '@/player/types'
import { usePlayerStore } from '@/stores/playerStore'

const makeTrack = (id: string, audioUrl = `data:audio/wav;base64,demo-${id}`): PlayerTrack => ({
  id,
  title: `Track ${id}`,
  artistName: `Artist ${id}`,
  artistId: `artist-${id}`,
  albumId: `album-${id}`,
  coverSeed: id,
  durationSeconds: 180,
  audioUrl,
  isDemoAudio: true,
})

describe('usePlayerStore', () => {
  beforeEach(() => {
    usePlayerStore.getState().clearQueue()
    usePlayerStore.setState({
      volume: 0.8,
      muted: false,
      shuffle: false,
      repeat: 'off',
      seekRequestId: 0,
    })
  })

  it('selects a track, starts playback with a sessionId, and toggles play/pause', () => {
    const t1 = makeTrack('1')
    const t2 = makeTrack('2')

    usePlayerStore.getState().selectTrack(t1, [t1, t2], true)
    let state = usePlayerStore.getState()
    expect(state.queue).toHaveLength(2)
    expect(state.currentIndex).toBe(0)
    expect(state.isPlaying).toBe(true)
    expect(state.currentSessionId).toMatch(/^session-/)

    state.togglePlay()
    expect(usePlayerStore.getState().isPlaying).toBe(false)

    usePlayerStore.getState().togglePlay()
    expect(usePlayerStore.getState().isPlaying).toBe(true)
  })

  it('handles missing audioUrl gracefully without starting playback', () => {
    const broken = makeTrack('broken', '')
    usePlayerStore.getState().selectTrack(broken, [broken], true)

    const state = usePlayerStore.getState()
    expect(state.isPlaying).toBe(false)
    expect(state.currentSessionId).toBeNull()
    expect(state.audioError).toMatch(/no playable audio source/i)
  })

  it('clamps seek and volume, and toggles mute/shuffle/repeat', () => {
    const t1 = makeTrack('1')
    usePlayerStore.getState().selectTrack(t1, [t1], true)

    usePlayerStore.getState().seek(500)
    expect(usePlayerStore.getState().positionSeconds).toBe(180)

    usePlayerStore.getState().seek(-10)
    expect(usePlayerStore.getState().positionSeconds).toBe(0)

    usePlayerStore.getState().setVolume(1.5)
    expect(usePlayerStore.getState().volume).toBe(1)
    usePlayerStore.getState().setVolume(0)
    expect(usePlayerStore.getState().muted).toBe(true)
    usePlayerStore.getState().toggleMuted()
    expect(usePlayerStore.getState().muted).toBe(false)

    usePlayerStore.getState().toggleShuffle()
    expect(usePlayerStore.getState().shuffle).toBe(true)

    usePlayerStore.getState().cycleRepeat()
    expect(usePlayerStore.getState().repeat).toBe('all')
    usePlayerStore.getState().cycleRepeat()
    expect(usePlayerStore.getState().repeat).toBe('one')
    usePlayerStore.getState().cycleRepeat()
    expect(usePlayerStore.getState().repeat).toBe('off')
  })

  it('handles next, previous, repeat-off end, repeat-all wrap, and repeat-one replay', () => {
    const t1 = makeTrack('1')
    const t2 = makeTrack('2')
    usePlayerStore.getState().selectTrack(t1, [t1, t2], true)

    usePlayerStore.getState().next(true)
    expect(usePlayerStore.getState().currentIndex).toBe(1)

    // Ended at last track with repeat='off' stops playback
    usePlayerStore.getState().next(true)
    expect(usePlayerStore.getState().isPlaying).toBe(false)

    // Repeat 'all' wraps to index 0
    usePlayerStore.getState().cycleRepeat()
    usePlayerStore.getState().next(true)
    expect(usePlayerStore.getState().currentIndex).toBe(0)
    expect(usePlayerStore.getState().isPlaying).toBe(true)

    // Repeat 'one' keeps currentIndex on ended
    usePlayerStore.getState().cycleRepeat()
    usePlayerStore.getState().next(true)
    expect(usePlayerStore.getState().currentIndex).toBe(0)

    // Previous restarts current track when positionSeconds > 3
    usePlayerStore.getState().syncTime(12)
    usePlayerStore.getState().previous()
    expect(usePlayerStore.getState().positionSeconds).toBe(0)
    expect(usePlayerStore.getState().currentIndex).toBe(0)

    // Previous wraps backwards when positionSeconds <= 3
    usePlayerStore.getState().previous()
    expect(usePlayerStore.getState().currentIndex).toBe(1)
  })

  it('supports addToQueue, playNext, reorderQueue, removeFromQueue, and clearQueue', () => {
    const t1 = makeTrack('1')
    const t2 = makeTrack('2')
    const t3 = makeTrack('3')
    const t4 = makeTrack('4')

    usePlayerStore.getState().selectTrack(t1, [t1, t2], true)
    usePlayerStore.getState().addToQueue(t3)
    usePlayerStore.getState().playNext(t4)

    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual(['1', '4', '2', '3'])

    // Move currently playing track (index 0) down to index 2
    usePlayerStore.getState().reorderQueue(0, 2)
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual(['4', '2', '1', '3'])
    expect(usePlayerStore.getState().currentIndex).toBe(2)

    // Remove track before currentIndex updates currentIndex
    usePlayerStore.getState().removeFromQueue(0)
    expect(usePlayerStore.getState().queue.map((t) => t.id)).toEqual(['2', '1', '3'])
    expect(usePlayerStore.getState().currentIndex).toBe(1)

    usePlayerStore.getState().clearQueue()
    expect(usePlayerStore.getState().queue).toEqual([])
    expect(usePlayerStore.getState().isPlaying).toBe(false)
  })
})
