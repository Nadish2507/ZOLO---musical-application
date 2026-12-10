const DEMO_TONE_CACHE = new Map<string, string>()
const DEMO_BLOB_URLS = new Set<string>()

export const DEMO_SAMPLE_RATE = 22050
export const DEMO_DURATION_SECONDS = 24

function encodeWavBuffer(samples: Int16Array, sampleRate: number): ArrayBuffer {
  const numChannels = 1
  const bitsPerSample = 16
  const dataByteLength = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataByteLength)
  const view = new DataView(buffer)

  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + dataByteLength, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true)
  view.setUint16(32, numChannels * (bitsPerSample / 8), true)
  view.setUint16(34, bitsPerSample, true)
  writeString(36, 'data')
  view.setUint32(40, dataByteLength, true)

  let offset = 44
  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(offset, samples[i] ?? 0, true)
    offset += 2
  }

  return buffer
}

function encodeBufferAsDataUri(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return `data:audio/wav;base64,${btoa(binary)}`
}

function hashSeed(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return hash
}

/**
 * Generates a continuous multi-bar synth chord progression WAV URL for offline
 * preview playback until Spring Boot signed media streaming is connected.
 */
export function getDemoAudioUrl(trackId: string): string {
  const cached = DEMO_TONE_CACHE.get(trackId)
  if (cached) {
    return cached
  }

  const sampleRate = DEMO_SAMPLE_RATE
  const durationSeconds = DEMO_DURATION_SECONDS
  const totalSamples = sampleRate * durationSeconds
  const samples = new Int16Array(totalSamples)

  const scaleRoots = [220, 246.94, 261.63, 293.66, 329.63, 392.0]
  const baseFreq = scaleRoots[hashSeed(trackId) % scaleRoots.length] ?? 261.63
  const progressionMultipliers = [1, 1.12246, 1.25992, 1.49831]
  const barSeconds = 4

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate
    const barIndex = Math.floor(t / barSeconds) % progressionMultipliers.length
    const barOffset = t % barSeconds
    const rootFreq = baseFreq * (progressionMultipliers[barIndex] ?? 1)
    const thirdFreq = rootFreq * 1.25
    const fifthFreq = rootFreq * 1.5

    const trackFadeIn = Math.min(1, t / 0.12)
    const trackFadeOut = Math.min(1, (durationSeconds - t) / 0.4)
    const barCrossfade = Math.min(1, barOffset / 0.08) * Math.min(1, (barSeconds - barOffset) / 0.08)
    const groove = 0.8 + 0.2 * Math.sin(2 * Math.PI * 0.5 * t)
    const envelope = trackFadeIn * trackFadeOut * barCrossfade * groove * 0.2

    const wave =
      0.5 * Math.sin(2 * Math.PI * rootFreq * t) +
      0.28 * Math.sin(2 * Math.PI * thirdFreq * t) +
      0.22 * Math.sin(2 * Math.PI * fifthFreq * t)

    samples[i] = Math.round(wave * envelope * 32767)
  }

  const buffer = encodeWavBuffer(samples, sampleRate)
  let url: string
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    url = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
    DEMO_BLOB_URLS.add(url)
  } else {
    url = encodeBufferAsDataUri(buffer)
  }

  DEMO_TONE_CACHE.set(trackId, url)
  return url
}

/** Releases cached Blob URLs (primarily for test cleanup). */
export function clearDemoAudioCache(): void {
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    for (const url of DEMO_BLOB_URLS) {
      URL.revokeObjectURL(url)
    }
  }
  DEMO_BLOB_URLS.clear()
  DEMO_TONE_CACHE.clear()
}
