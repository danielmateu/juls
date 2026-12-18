import { fitWithinMaxDimension } from '@/lib/media/image-processor'

export const MAX_VIDEO_BYTES = 40 * 1024 * 1024 // 40 MB (~20-45s of crisp mobile video)

export const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
])

export function validateVideoFile(file: { type: string; size: number; name?: string }): {
  ok: true
  mimeType: string
  extension: 'mp4' | 'webm' | 'mov'
} | { ok: false; reason: 'too_large' | 'unsupported_type' } {
  if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
    return { ok: false, reason: 'too_large' }
  }

  const baseMime = file.type.split(';')[0]?.trim().toLowerCase() ?? ''
  if (ALLOWED_VIDEO_MIMES.has(baseMime)) {
    return { ok: true, mimeType: baseMime, extension: inferVideoExtension(baseMime) }
  }

  // Fallback by filename extension (some mobile browsers omit video/quicktime mime)
  const lowerName = (file.name ?? '').toLowerCase()
  if (lowerName.endsWith('.mp4') || lowerName.endsWith('.m4v')) {
    return { ok: true, mimeType: 'video/mp4', extension: 'mp4' }
  }
  if (lowerName.endsWith('.webm')) {
    return { ok: true, mimeType: 'video/webm', extension: 'webm' }
  }
  if (lowerName.endsWith('.mov')) {
    return { ok: true, mimeType: 'video/quicktime', extension: 'mov' }
  }

  return { ok: false, reason: 'unsupported_type' }
}

export function inferVideoExtension(mimeType: string): 'mp4' | 'webm' | 'mov' {
  const base = mimeType.split(';')[0]?.trim().toLowerCase()
  if (base === 'video/webm') return 'webm'
  if (base === 'video/quicktime') return 'mov'
  return 'mp4'
}

export function formatMediaDuration(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '0:00'
  const total = Math.round(seconds)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export interface VideoPosterResult {
  posterBlob: Blob | null
  posterMimeType: 'image/webp' | 'image/jpeg'
  posterExtension: 'webp' | 'jpg'
  posterPreviewUrl: string | null
  width: number | null
  height: number | null
  durationSeconds: number | null
}

/**
 * Extracts video metadata (duration, dimensions) and a lightweight 480px WebP poster frame
 * directly in the browser so the Album timeline never downloads full videos just to preview them.
 */
export async function extractVideoPoster(file: File): Promise<VideoPosterResult> {
  const objectUrl = URL.createObjectURL(file)

  try {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true
    video.src = objectUrl

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('timeout')), 8000)
      video.onloadedmetadata = () => {
        clearTimeout(timeout)
        resolve()
      }
      video.onerror = () => {
        clearTimeout(timeout)
        reject(new Error('video_load_error'))
      }
    })

    const durationSeconds =
      Number.isFinite(video.duration) && video.duration > 0 ? Math.max(1, Math.round(video.duration)) : null
    const width = video.videoWidth || null
    const height = video.videoHeight || null

    // Seek slightly forward to skip black opening frames
    const seekTarget = durationSeconds ? Math.min(0.6, durationSeconds / 3) : 0
    if (seekTarget > 0) {
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(resolve, 2500)
        video.onseeked = () => {
          clearTimeout(timeout)
          resolve()
        }
        try {
          video.currentTime = seekTarget
        } catch {
          clearTimeout(timeout)
          resolve()
        }
      })
    }

    if (!width || !height) {
      return {
        posterBlob: null,
        posterMimeType: 'image/webp',
        posterExtension: 'webp',
        posterPreviewUrl: null,
        width,
        height,
        durationSeconds,
      }
    }

    const dims = fitWithinMaxDimension(width, height, 480)
    const canvas = document.createElement('canvas')
    canvas.width = dims.width
    canvas.height = dims.height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return {
        posterBlob: null,
        posterMimeType: 'image/webp',
        posterExtension: 'webp',
        posterPreviewUrl: null,
        width,
        height,
        durationSeconds,
      }
    }

    ctx.drawImage(video, 0, 0, dims.width, dims.height)

    const webp = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.78),
    )
    if (webp && webp.type === 'image/webp') {
      return {
        posterBlob: webp,
        posterMimeType: 'image/webp',
        posterExtension: 'webp',
        posterPreviewUrl: URL.createObjectURL(webp),
        width,
        height,
        durationSeconds,
      }
    }

    const jpg = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.8),
    )
    return {
      posterBlob: jpg,
      posterMimeType: 'image/jpeg',
      posterExtension: 'jpg',
      posterPreviewUrl: jpg ? URL.createObjectURL(jpg) : null,
      width,
      height,
      durationSeconds,
    }
  } catch {
    return {
      posterBlob: null,
      posterMimeType: 'image/webp',
      posterExtension: 'webp',
      posterPreviewUrl: null,
      width: null,
      height: null,
      durationSeconds: null,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
