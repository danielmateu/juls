import { describe, expect, it } from 'vitest'
import {
  MAX_VIDEO_BYTES,
  formatMediaDuration,
  validateVideoFile,
} from '@/lib/media/video-processor'

describe('video-processor validation & formatting', () => {
  it('accepts valid mp4, webm, and mov videos within 40 MB', () => {
    expect(validateVideoFile({ type: 'video/mp4', size: 5 * 1024 * 1024 })).toEqual({
      ok: true,
      mimeType: 'video/mp4',
      extension: 'mp4',
    })
    expect(validateVideoFile({ type: 'video/quicktime', size: 12 * 1024 * 1024 })).toEqual({
      ok: true,
      mimeType: 'video/quicktime',
      extension: 'mov',
    })
    // Mobile fallback when mime is empty but filename ends in .mov
    expect(validateVideoFile({ type: '', size: 3 * 1024 * 1024, name: 'IMG_1024.MOV' })).toEqual({
      ok: true,
      mimeType: 'video/quicktime',
      extension: 'mov',
    })
  })

  it('rejects oversized or unsupported video files', () => {
    expect(validateVideoFile({ type: 'video/mp4', size: MAX_VIDEO_BYTES + 1 })).toEqual({
      ok: false,
      reason: 'too_large',
    })
    expect(validateVideoFile({ type: 'application/pdf', size: 1000, name: 'doc.pdf' })).toEqual({
      ok: false,
      reason: 'unsupported_type',
    })
  })

  it('formats media durations cleanly', () => {
    expect(formatMediaDuration(0)).toBe('0:00')
    expect(formatMediaDuration(9)).toBe('0:09')
    expect(formatMediaDuration(75)).toBe('1:15')
    expect(formatMediaDuration(null)).toBe('0:00')
  })
})
