export const BUILTIN_TRACK_IDS = [
  'builtin:sunday-piano',
  'builtin:music-box',
  'builtin:summer-breeze',
] as const

export type BuiltinTrackId = (typeof BUILTIN_TRACK_IDS)[number]

export interface BuiltinTrackMeta {
  id: BuiltinTrackId
  titleKey: string
  artistKey: string
  durationSeconds: number
}

export const BUILTIN_TRACKS: readonly BuiltinTrackMeta[] = [
  {
    id: 'builtin:sunday-piano',
    titleKey: 'music.builtins.sundayPiano',
    artistKey: 'music.builtins.artist',
    durationSeconds: 16,
  },
  {
    id: 'builtin:music-box',
    titleKey: 'music.builtins.musicBox',
    artistKey: 'music.builtins.artist',
    durationSeconds: 16,
  },
  {
    id: 'builtin:summer-breeze',
    titleKey: 'music.builtins.summerBreeze',
    artistKey: 'music.builtins.artist',
    durationSeconds: 16,
  },
] as const

export function isBuiltinTrackId(id: string): id is BuiltinTrackId {
  return (BUILTIN_TRACK_IDS as readonly string[]).includes(id)
}

/**
 * Encodes a mono Float32Array (-1..1) into a standard 16-bit PCM WAV Uint8Array.
 * Pure function with zero DOM dependencies so it works identically in tests and browsers.
 */
export function encodeMonoPcmToWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const numSamples = samples.length
  const dataBytes = numSamples * 2
  const buffer = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buffer)

  const writeStr = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM header size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // Mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataBytes, true)

  let offset = 44
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, Math.round(clamped * 32767), true)
    offset += 2
  }

  return new Uint8Array(buffer)
}

function addWarmNote(
  buf: Float32Array,
  sampleRate: number,
  startSec: number,
  durSec: number,
  freq: number,
  gain: number,
  harmonics: readonly [number, number][],
  attackSec = 0.04,
) {
  const total = buf.length
  const startIdx = Math.floor(startSec * sampleRate)
  const len = Math.floor(durSec * sampleRate)
  const attackSamples = Math.max(1, Math.floor(attackSec * sampleRate))

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate
    const env =
      i < attackSamples
        ? i / attackSamples
        : Math.exp(-((t - attackSec) / Math.max(0.25, durSec * 0.55)))
    const fadeOut = i > len - sampleRate * 0.08 ? (len - i) / (sampleRate * 0.08) : 1
    let sample = 0
    for (const [mult, amp] of harmonics) {
      sample += Math.sin(2 * Math.PI * freq * mult * t) * amp
    }
    const idx = (startIdx + i) % total
    buf[idx] += sample * env * Math.max(0, fadeOut) * gain
  }
}

/**
 * Generates a warm, seamlessly looping 16-second ambient soundtrack buffer.
 */
export function synthesizeBuiltinTrack(id: BuiltinTrackId, sampleRate = 22050): Uint8Array {
  const durationSec = 16
  const totalSamples = durationSec * sampleRate
  const buf = new Float32Array(totalSamples)

  if (id === 'builtin:sunday-piano') {
    // Fmaj7 -> Em7 -> Dm7 -> Cmaj7 warm felt-piano chords + gentle top melody
    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
    ]
    const melody = [
      [0.5, 523.25],
      [2.0, 440.0],
      [4.5, 493.88],
      [6.0, 392.0],
      [8.5, 440.0],
      [10.0, 349.23],
      [12.5, 392.0],
      [14.0, 523.25],
    ] as const
    const feltHarmonics: readonly [number, number][] = [
      [1, 0.72],
      [2, 0.2],
      [3, 0.05],
    ]
    chords.forEach((notes, bar) => {
      notes.forEach((freq, nIdx) => {
        addWarmNote(buf, sampleRate, bar * 4 + nIdx * 0.07, 4.1, freq, 0.09, feltHarmonics, 0.09)
      })
    })
    for (const [start, freq] of melody) {
      addWarmNote(buf, sampleRate, start, 2.1, freq, 0.07, feltHarmonics, 0.04)
    }
  } else if (id === 'builtin:music-box') {
    // Delicate celesta lullaby arpeggio
    const pattern = [
      523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 739.99,
      440.0, 523.25, 659.25, 523.25, 392.0, 493.88, 587.33, 659.25,
      523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33,
      523.25, 493.88, 440.0, 493.88, 523.25, 659.25, 523.25, 392.0,
    ]
    const bellHarmonics: readonly [number, number][] = [
      [1, 0.76],
      [2, 0.16],
      [4, 0.04],
    ]
    const bass = [
      [0, 261.63],
      [4, 220.0],
      [8, 174.61],
      [12, 196.0],
    ] as const
    for (const [t, f] of bass) {
      addWarmNote(buf, sampleRate, t, 4.0, f, 0.07, [[1, 0.9], [2, 0.1]], 0.15)
    }
    pattern.forEach((freq, idx) => {
      addWarmNote(buf, sampleRate, idx * 0.5, 1.35, freq, 0.085, bellHarmonics, 0.015)
    })
  } else {
    // Summer breeze soft acoustic pad (Gmaj7 -> Em9 -> Cmaj7 -> D6)
    const chords = [
      [196.0, 246.94, 293.66, 369.99],
      [164.81, 246.94, 293.66, 369.99],
      [130.81, 196.0, 246.94, 329.63],
      [146.83, 220.0, 293.66, 369.99],
    ]
    const padHarmonics: readonly [number, number][] = [
      [1, 0.8],
      [2, 0.14],
      [3, 0.03],
    ]
    chords.forEach((notes, bar) => {
      notes.forEach((freq) => {
        addWarmNote(buf, sampleRate, bar * 4, 4.4, freq, 0.085, padHarmonics, 0.65)
      })
    })
  }

  // Soft-limit normalize so playback is always warm & pleasant without clipping
  let peak = 0.001
  for (let i = 0; i < buf.length; i++) {
    const abs = Math.abs(buf[i])
    if (abs > peak) peak = abs
  }
  const scale = Math.min(1, 0.72 / peak)
  for (let i = 0; i < buf.length; i++) {
    buf[i] *= scale
  }

  return encodeMonoPcmToWav(buf, sampleRate)
}

const blobUrlCache = new Map<BuiltinTrackId, string>()

export function getBuiltinTrackBlobUrl(id: BuiltinTrackId): string {
  const cached = blobUrlCache.get(id)
  if (cached) return cached
  const wavBytes = synthesizeBuiltinTrack(id)
  const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' })
  const url = URL.createObjectURL(blob)
  blobUrlCache.set(id, url)
  return url
}

export function getBuiltinTrackArrayBuffer(id: BuiltinTrackId): ArrayBuffer {
  const wavBytes = synthesizeBuiltinTrack(id)
  return wavBytes.buffer.slice(wavBytes.byteOffset, wavBytes.byteOffset + wavBytes.byteLength) as ArrayBuffer
}
