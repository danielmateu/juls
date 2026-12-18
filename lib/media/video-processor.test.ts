import { describe, expect, it } from 'vitest'
import {
  MAX_RAW_VIDEO_BYTES,
  MAX_VIDEO_BYTES,
  clampTrimRange,
  estimateCompressedVideoMB,
  formatMediaDuration,
  validateVideoFile,
} from '@/lib/media/video-processor'

describe('video-processor validation, trimming & formatting', () => {
  it('accepts valid mp4, webm, and mov videos within 40 MB directly', () => {
    expect(validateVideoFile({ type: 'video/mp4', size: 5 * 1024 * 1024 })).toEqual({
      ok: true,
      mimeType: 'video/mp4',
      extension: 'mp4',
      needsTrim: false,
    })
    expect(validateVideoFile({ type: 'video/quicktime', size: 12 * 1024 * 1024 })).toEqual({
      ok: true,
      mimeType: 'video/quicktime',
      extension: 'mov',
      needsTrim: false,
    })
    expect(validateVideoFile({ type: '', size: 3 * 1024 * 1024, name: 'IMG_1024.MOV' })).toEqual({
      ok: true,
      mimeType: 'video/quicktime',
      extension: 'mov',
      needsTrim: false,
    })
  })

  it('flags videos between 40 MB and 500 MB as needsTrim instead of rejecting', () => {
    expect(validateVideoFile({ type: 'video/mp4', size: MAX_VIDEO_BYTES + 10_000_000 })).toEqual({
      ok: true,
      mimeType: 'video/mp4',
      extension: 'mp4',
      needsTrim: true,
    })
    expect(validateVideoFile({ type: 'video/mp4', size: MAX_RAW_VIDEO_BYTES + 1 })).toEqual({
      ok: false,
      reason: 'too_large',
    })
    expect(validateVideoFile({ type: 'application/pdf', size: 1000, name: 'doc.pdf' })).toEqual({
      ok: false,
      reason: 'unsupported_type',
    })
  })

  it('clamps trim ranges and estimates compressed 720p size accurately', () => {
    expect(clampTrimRange(10, 140, 200, 90)).toEqual({ start: 10, end: 100 })
    expect(clampTrimRange(-5, 25, 60, 90)).toEqual({ start: 0, end: 25 })
    expect(clampTrimRange(10, 10, 60, 90)).toEqual({ start: 10, end: 10.5 })

    const est30s = estimateCompressedVideoMB(30)
    expect(est30s).toBeGreaterThan(7)
    expect(est30s).toBeLessThan(12)
  })

  it('formats media durations cleanly', () => {
    expect(formatMediaDuration(0)).toBe('0:00')
    expect(formatMediaDuration(9)).toBe('0:09')
    expect(formatMediaDuration(75)).toBe('1:15')
    expect(formatMediaDuration(null)).toBe('0:00')
  })
})
