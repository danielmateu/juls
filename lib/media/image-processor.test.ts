import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ADJUSTMENTS,
  computeCropRect,
  computeVisualParams,
  fitWithinMaxDimension,
} from '@/lib/media/image-processor'

describe('image-processor math & presets', () => {
  it('computes centered crop rects for square, portrait, and landscape ratios', () => {
    expect(computeCropRect(1600, 1200, 'original')).toEqual({
      sx: 0,
      sy: 0,
      sw: 1600,
      sh: 1200,
    })

    expect(computeCropRect(1600, 1200, '1:1')).toEqual({
      sx: 200,
      sy: 0,
      sw: 1200,
      sh: 1200,
    })

    expect(computeCropRect(1200, 1200, '4:5')).toEqual({
      sx: 120,
      sy: 0,
      sw: 960,
      sh: 1200,
    })

    expect(computeCropRect(1600, 1600, '16:9')).toEqual({
      sx: 0,
      sy: 350,
      sw: 1600,
      sh: 900,
    })
  })

  it('combines filter presets with manual adjustments and clamps safely', () => {
    const polaroid = computeVisualParams('polaroid94', DEFAULT_ADJUSTMENTS)
    expect(polaroid.cssFilter).toContain('sepia(16%)')
    expect(polaroid.warmth).toBe(14)
    expect(polaroid.vignette).toBe(20)

    const bw = computeVisualParams('bnClasico', {
      ...DEFAULT_ADJUSTMENTS,
      contrast: 30,
      grain: 40,
    })
    expect(bw.cssFilter).toContain('grayscale(100%)')
    expect(bw.cssFilter).toContain('contrast(144%)')
    expect(bw.grain).toBe(58)
  })

  it('fits dimensions within maxDimension preserving aspect ratio', () => {
    expect(fitWithinMaxDimension(800, 600, 1920)).toEqual({ width: 800, height: 600 })
    expect(fitWithinMaxDimension(3840, 2160, 1920)).toEqual({ width: 1920, height: 1080 })
    expect(fitWithinMaxDimension(1000, 2000, 480)).toEqual({ width: 240, height: 480 })
  })
})
