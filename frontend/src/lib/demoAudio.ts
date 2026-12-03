const DEMO_TONE_CACHE = new Map<string, string>()

function encodeWavDataUri(samples: Int16Array, sampleRate: number): string {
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
 * Generates a short, clearly labelled audible synth chord test tone for offline
 * preview playback until Spring Boot signed media URLs are connected.
 */
export function getDemoAudioUrl(trackId: string): string {
  const cached = DEMO_TONE_CACHE.get(trackId)
  if (cached) {
    return cached
  }

  const sampleRate = 8000
  const durationSeconds = 4
  const totalSamples = sampleRate * durationSeconds
  const samples = new Int16Array(totalSamples)

  const scaleFrequencies = [220, 246.94, 261.63, 293.66, 329.63, 392.0]
  const rootFreq = scaleFrequencies[hashSeed(trackId) % scaleFrequencies.length] ?? 261.63
  const fifthFreq = rootFreq * 1.5

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate
    const fadeIn = Math.min(1, t / 0.15)
    const fadeOut = Math.min(1, (durationSeconds - t) / 0.25)
    const pulse = 0.75 + 0.25 * Math.sin(2 * Math.PI * 1.2 * t)
    const envelope = fadeIn * fadeOut * pulse * 0.22
    const wave =
      0.65 * Math.sin(2 * Math.PI * rootFreq * t) +
      0.35 * Math.sin(2 * Math.PI * fifthFreq * t)
    samples[i] = Math.round(wave * envelope * 32767)
  }

  const uri = encodeWavDataUri(samples, sampleRate)
  DEMO_TONE_CACHE.set(trackId, uri)
  return uri
}
