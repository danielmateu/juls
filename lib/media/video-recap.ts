import type { MemoryMood } from '@/lib/memories/date-utils'
import type { MemoryCardItem } from '@/lib/memories/service'
import { getBuiltinTrackArrayBuffer, isBuiltinTrackId } from '@/lib/music/ambient-synth'

export type RecapScope = 'week' | 'month' | 'year' | 'mood' | 'person'
export type RecapFormat = 'square' | 'landscape' | 'portrait'
export type RecapPace = 'gentle' | 'dynamic'

export interface RecapFilterOptions {
  scope: RecapScope
  year: number
  month: number // 1..12
  weekEndIso?: string // YYYY-MM-DD (inclusive end of 7-day window)
  mood?: MemoryMood
  personId?: string
}

export const RECAP_DIMENSIONS: Record<RecapFormat, { width: number; height: number }> = {
  square: { width: 1080, height: 1080 },
  landscape: { width: 1280, height: 720 },
  portrait: { width: 720, height: 1280 },
}

export const RECAP_SLIDE_SECONDS: Record<RecapPace, number> = {
  gentle: 3.6,
  dynamic: 2.3,
}

/**
 * Pure filter selecting photo memories for a recap film, ordered chronologically
 * from oldest to newest so the movie tells the story forward in time.
 */
export function filterMemoriesForRecap(
  memories: readonly MemoryCardItem[],
  options: RecapFilterOptions,
): MemoryCardItem[] {
  const withPhotos = memories.filter((m) => Boolean(m.coverPhoto))
  const sortedAsc = [...withPhotos].sort((a, b) => a.happenedAt.localeCompare(b.happenedAt))

  if (options.scope === 'year') {
    const prefix = `${options.year}-`
    return sortedAsc.filter((m) => m.happenedAt.startsWith(prefix))
  }

  if (options.scope === 'month') {
    const prefix = `${options.year}-${String(options.month).padStart(2, '0')}`
    return sortedAsc.filter((m) => m.happenedAt.startsWith(prefix))
  }

  if (options.scope === 'week') {
    const anchorIso =
      options.weekEndIso || sortedAsc[sortedAsc.length - 1]?.happenedAt || ''
    if (!anchorIso) return []
    const endDate = new Date(`${anchorIso}T23:59:59Z`)
    const startDate = new Date(endDate.getTime() - 6 * 24 * 60 * 60 * 1000)
    startDate.setUTCHours(0, 0, 0, 0)
    return sortedAsc.filter((m) => {
      const d = new Date(`${m.happenedAt}T12:00:00Z`)
      return d >= startDate && d <= endDate
    })
  }

  if (options.scope === 'mood') {
    if (!options.mood) return sortedAsc
    return sortedAsc.filter((m) => m.mood === options.mood)
  }

  if (options.scope === 'person') {
    if (!options.personId) return sortedAsc
    return sortedAsc.filter(
      (m) =>
        m.authorProfileId === options.personId ||
        m.people.some((p) => p.id === options.personId),
    )
  }

  return sortedAsc
}

export interface RecapSlideInput {
  mediaId: string
  dateLabel: string
  title: string
  caption: string
  locationName: string
}

export interface RenderRecapOptions {
  slides: RecapSlideInput[]
  familyName: string
  subtitle: string
  closingLine: string
  format: RecapFormat
  pace: RecapPace
  trackId: string | null // 'none' | null | builtin:* | family track uuid
  previewCanvas?: HTMLCanvasElement | null
  signal?: AbortSignal
  onProgress?: (percent: number) => void
}

export interface RenderedRecapResult {
  blob: Blob
  url: string
  mimeType: string
  extension: 'mp4' | 'webm'
  durationSeconds: number
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo cargar una de las fotos para el vídeo.'))
    img.src = src
  })
}

function pickRecorderMime(): { mimeType: string; extension: 'mp4' | 'webm' } {
  const candidates: { mimeType: string; extension: 'mp4' | 'webm' }[] = [
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ]
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.closePath()
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
) {
  const words = text.trim().split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const test = current ? `${current} ${word}` : word
    if (ctx.measureText(test).width <= maxWidth) {
      current = test
    } else {
      if (current) lines.push(current)
      current = word
      if (lines.length === maxLines - 1) break
    }
  }
  if (current && lines.length < maxLines) lines.push(current)

  lines.forEach((line, idx) => {
    const suffix = idx === maxLines - 1 && lines.length === maxLines && words.join(' ').length > lines.join(' ').length ? '…' : ''
    ctx.fillText(line + suffix, centerX, startY + idx * lineHeight)
  })
}

function drawSlideFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement,
  slide: RecapSlideInput,
  progress: number, // 0..1 within slide
  alpha: number,
) {
  ctx.save()
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))

  // 1. Soft blurred warm backdrop so any orientation fills gracefully without black bars
  const bgScale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.12
  const bgW = img.naturalWidth * bgScale
  const bgH = img.naturalHeight * bgScale
  ctx.save()
  ctx.filter = 'blur(26px) brightness(0.86) saturate(0.95)'
  ctx.drawImage(img, (w - bgW) / 2, (h - bgH) / 2, bgW, bgH)
  ctx.restore()

  // Warm parchment veil
  ctx.fillStyle = 'rgba(250, 246, 240, 0.52)'
  ctx.fillRect(0, 0, w, h)

  // 2. Centered Polaroid editorial mat (full face-safe contain inside)
  const padX = Math.round(w * 0.07)
  const padTop = Math.round(h * 0.065)
  const captionAreaH = Math.round(h * 0.19)
  const frameW = w - padX * 2
  const frameH = h - padTop - Math.round(h * 0.065)
  const photoPad = Math.round(Math.min(w, h) * 0.025)
  const photoBoxX = padX + photoPad
  const photoBoxY = padTop + photoPad
  const photoBoxW = frameW - photoPad * 2
  const photoBoxH = frameH - photoPad - captionAreaH

  // Polaroid drop shadow + warm paper card
  ctx.save()
  ctx.shadowColor = 'rgba(42, 30, 20, 0.24)'
  ctx.shadowBlur = 32
  ctx.shadowOffsetY = 14
  ctx.fillStyle = '#FFFDF9'
  drawRoundedRect(ctx, padX, padTop, frameW, frameH, 24)
  ctx.fill()
  ctx.restore()

  // Clipped photo area with gentle Ken Burns zoom (1.0 -> 1.045)
  ctx.save()
  drawRoundedRect(ctx, photoBoxX, photoBoxY, photoBoxW, photoBoxH, 16)
  ctx.clip()

  ctx.fillStyle = '#EFE8DE'
  ctx.fillRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH)

  const containScale = Math.min(photoBoxW / img.naturalWidth, photoBoxH / img.naturalHeight)
  const zoom = 1 + progress * 0.045
  const drawW = img.naturalWidth * containScale * zoom
  const drawH = img.naturalHeight * containScale * zoom
  const drawX = photoBoxX + (photoBoxW - drawW) / 2
  const drawY = photoBoxY + (photoBoxH - drawH) / 2
  ctx.drawImage(img, drawX, drawY, drawW, drawH)
  ctx.restore()

  // 3. Polaroid editorial caption bar (date + title/caption)
  const textCenterX = w / 2
  const dateY = photoBoxY + photoBoxH + Math.round(captionAreaH * 0.3)
  const titleY = dateY + Math.round(captionAreaH * 0.34)
  const baseFont = Math.round(Math.min(w, h) * 0.032)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#B85D3E'
  ctx.font = `600 ${Math.max(16, Math.round(baseFont * 0.62))}px system-ui, -apple-system, sans-serif`
  const metaLine = slide.locationName ? `${slide.dateLabel} · ${slide.locationName}` : slide.dateLabel
  ctx.fillText(metaLine.toUpperCase(), textCenterX, dateY)

  const headline = slide.title || slide.caption
  if (headline) {
    ctx.fillStyle = '#2B231D'
    ctx.font = `600 ${Math.max(20, Math.round(baseFont * 1.05))}px Georgia, serif`
    drawWrappedText(
      ctx,
      headline,
      textCenterX,
      titleY,
      photoBoxW - 16,
      Math.round(baseFont * 1.25),
      2,
    )
  }

  ctx.restore()
}

function drawCardScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  eyebrow: string,
  heading: string,
  subtext: string,
  alpha: number,
) {
  ctx.save()
  const grad = ctx.createRadialGradient(w * 0.3, h * 0.25, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.8)
  grad.addColorStop(0, '#FFFDF9')
  grad.addColorStop(1, '#F2E7DA')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
  ctx.strokeStyle = 'rgba(196, 109, 78, 0.3)'
  ctx.lineWidth = 2
  drawRoundedRect(ctx, 42, 42, w - 84, h - 84, 28)
  ctx.stroke()

  const base = Math.min(w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = '#C46D4E'
  ctx.font = `600 ${Math.round(base * 0.028)}px system-ui, sans-serif`
  ctx.fillText(eyebrow.toUpperCase(), w / 2, h * 0.39)

  ctx.fillStyle = '#2B231D'
  ctx.font = `600 ${Math.round(base * 0.068)}px Georgia, serif`
  drawWrappedText(ctx, heading, w / 2, h * 0.5, w * 0.78, Math.round(base * 0.082), 2)

  if (subtext) {
    ctx.fillStyle = '#6E5E52'
    ctx.font = `italic ${Math.round(base * 0.036)}px Georgia, serif`
    drawWrappedText(ctx, subtext, w / 2, h * 0.64, w * 0.74, Math.round(base * 0.046), 2)
  }

  ctx.restore()
}

/**
 * Generates a downloadable cozy family recap video entirely client-side
 * (Canvas 30fps + Ken Burns Polaroid slides + optional Web Audio soundtrack muxing).
 */
export async function renderFamilyRecapVideo(
  options: RenderRecapOptions,
): Promise<RenderedRecapResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Tu navegador no soporta la grabación de vídeo integrada.')
  }
  if (options.slides.length === 0) {
    throw new Error('No hay recuerdos con foto en este periodo.')
  }

  const { width, height } = RECAP_DIMENSIONS[options.format]
  const canvas = options.previewCanvas ?? document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible.')

  options.onProgress?.(5)

  // 1. Preload all slide photos via same-origin proxy (zero CORS issues)
  const loadedImages: HTMLImageElement[] = []
  for (let i = 0; i < options.slides.length; i++) {
    if (options.signal?.aborted) throw new Error('CANCELLED')
    const img = await loadImage(
      `/api/media/proxy?mediaId=${encodeURIComponent(options.slides[i].mediaId)}`,
    )
    loadedImages.push(img)
    options.onProgress?.(5 + Math.round(((i + 1) / options.slides.length) * 20))
  }

  // Timing breakdown (seconds)
  const introSec = 2.0
  const slideSec = RECAP_SLIDE_SECONDS[options.pace]
  const outroSec = 1.8
  const crossfadeSec = 0.45
  const totalSec = introSec + options.slides.length * slideSec + outroSec

  // 2. Prepare optional audio stream for muxing
  let audioCtx: AudioContext | null = null
  let audioTrack: MediaStreamTrack | null = null
  let audioSource: AudioBufferSourceNode | null = null

  if (options.trackId && options.trackId !== 'none') {
    try {
      audioCtx = new AudioContext()
      let arrayBuf: ArrayBuffer
      if (isBuiltinTrackId(options.trackId)) {
        arrayBuf = getBuiltinTrackArrayBuffer(options.trackId)
      } else {
        const res = await fetch(`/api/media/proxy?trackId=${encodeURIComponent(options.trackId)}`)
        if (!res.ok) throw new Error('Audio no disponible')
        arrayBuf = await res.arrayBuffer()
      }
      const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0))
      const dest = audioCtx.createMediaStreamDestination()
      const gain = audioCtx.createGain()
      const now = audioCtx.currentTime
      gain.gain.setValueAtTime(0.01, now)
      gain.gain.linearRampToValueAtTime(0.65, now + 1.0)
      gain.gain.setValueAtTime(0.65, now + Math.max(1.1, totalSec - 1.5))
      gain.gain.linearRampToValueAtTime(0.001, now + totalSec)

      audioSource = audioCtx.createBufferSource()
      audioSource.buffer = decoded
      audioSource.loop = true
      audioSource.connect(gain)
      gain.connect(dest)
      audioTrack = dest.stream.getAudioTracks()[0] ?? null
    } catch {
      // Fall back cleanly to silent video if audio decoding fails on a browser
      if (audioCtx) {
        await audioCtx.close().catch(() => {})
        audioCtx = null
      }
    }
  }

  // 3. Combine video + audio stream into MediaRecorder
  const videoStream = canvas.captureStream(30)
  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()]
  if (audioTrack) combinedTracks.push(audioTrack)
  const combinedStream = new MediaStream(combinedTracks)

  const { mimeType, extension } = pickRecorderMime()
  const chunks: Blob[] = []
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 3_600_000,
  })
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data)
  }

  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve()
    recorder.onerror = () => reject(new Error('Error al codificar el vídeo recuerdo.'))
  })

  recorder.start(250)
  audioSource?.start()

  const startMs = performance.now()
  const totalMs = totalSec * 1000

  try {
    await new Promise<void>((resolve, reject) => {
      const renderTick = () => {
        if (options.signal?.aborted) {
          reject(new Error('CANCELLED'))
          return
        }

        const elapsedMs = performance.now() - startMs
        const t = Math.min(totalSec, elapsedMs / 1000)

        ctx.fillStyle = '#FAF6F0'
        ctx.fillRect(0, 0, width, height)

        if (t < introSec) {
          const fadeIn = Math.min(1, t / 0.5)
          const fadeOut = t > introSec - 0.4 ? Math.max(0, (introSec - t) / 0.4) : 1
          drawCardScreen(
            ctx,
            width,
            height,
            'Juls · Recuerdos en familia',
            options.familyName,
            options.subtitle,
            Math.min(fadeIn, fadeOut),
          )
        } else if (t < introSec + options.slides.length * slideSec) {
          const slidesTime = t - introSec
          const idx = Math.min(options.slides.length - 1, Math.floor(slidesTime / slideSec))
          const localT = slidesTime - idx * slideSec
          const progress = Math.min(1, localT / slideSec)

          // Crossfade from previous slide if within crossfade window
          if (idx > 0 && localT < crossfadeSec) {
            const blend = localT / crossfadeSec
            drawSlideFrame(ctx, width, height, loadedImages[idx - 1], options.slides[idx - 1], 1, 1)
            drawSlideFrame(ctx, width, height, loadedImages[idx], options.slides[idx], progress, blend)
          } else {
            const firstFade = idx === 0 && localT < 0.35 ? localT / 0.35 : 1
            drawSlideFrame(
              ctx,
              width,
              height,
              loadedImages[idx],
              options.slides[idx],
              progress,
              firstFade,
            )
          }
        } else {
          const outroT = t - (introSec + options.slides.length * slideSec)
          const fadeIn = Math.min(1, outroT / 0.45)
          const fadeOut = outroT > outroSec - 0.45 ? Math.max(0, (outroSec - outroT) / 0.45) : 1
          drawCardScreen(
            ctx,
            width,
            height,
            options.familyName,
            options.closingLine,
            options.subtitle,
            Math.min(fadeIn, fadeOut),
          )
        }

        options.onProgress?.(25 + Math.min(73, Math.round((elapsedMs / totalMs) * 73)))

        if (elapsedMs >= totalMs) {
          resolve()
        } else {
          requestAnimationFrame(renderTick)
        }
      }
      requestAnimationFrame(renderTick)
    })
  } finally {
    if (recorder.state !== 'inactive') {
      recorder.stop()
    }
    try {
      audioSource?.stop()
    } catch {
      // ignore
    }
    if (audioCtx) {
      await audioCtx.close().catch(() => {})
    }
  }

  await stopped
  options.onProgress?.(100)

  const blob = new Blob(chunks, { type: mimeType })
  return {
    blob,
    url: URL.createObjectURL(blob),
    mimeType,
    extension,
    durationSeconds: Math.round(totalSec),
  }
}
