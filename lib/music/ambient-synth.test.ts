import { describe, expect, it } from 'vitest'
import {
  BUILTIN_TRACK_IDS,
  encodeMonoPcmToWav,
  isBuiltinTrackId,
  synthesizeBuiltinTrack,
} from './ambient-synth'

describe('ambient soundtrack synthesizer', () => {
  it('encodes mono PCM samples into a valid RIFF WAVE header', () => {
    const wav = encodeMonoPcmToWav(new Float32Array([0, 0.5, -0.5, 0]), 8000)
    expect(wav.byteLength).toBe(44 + 8)
    expect(String.fromCharCode(wav[0], wav[1], wav[2], wav[3])).toBe('RIFF')
    expect(String.fromCharCode(wav[8], wav[9], wav[10], wav[11])).toBe('WAVE')
  })

  it('synthesizes all built-in cozy tracks with non-silent PCM data', () => {
    for (const id of BUILTIN_TRACK_IDS) {
      expect(isBuiltinTrackId(id)).toBe(true)
      const wav = synthesizeBuiltinTrack(id, 4000)
      expect(wav.byteLength).toBeGreaterThan(44)
      let nonZero = 0
      for (let i = 44; i < Math.min(wav.length, 4000); i++) {
        if (wav[i] !== 0) nonZero += 1
      }
      expect(nonZero).toBeGreaterThan(100)
    }
  })
})
