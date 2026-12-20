import {
  drawStudioBrushStrokes,
  drawStudioLayers,
  type StudioBrushStroke,
  type StudioLayer,
} from '@/lib/media/studio-layers'

export const PHOTO_FILTER_IDS = [
  'original',
  'polaroid94',
  'kodakGold',
  'domingos',
  'verano35',
  'sepiaSuave',
  'bnClasico',
] as const

export type PhotoFilterId = (typeof PHOTO_FILTER_IDS)[number]

export type AspectPreset = 'original' | '1:1' | '4:5' | '16:9'

export interface PhotoAdjustments {
  brightness: number // -30..30
  contrast: number // -30..30
  warmth: number // -30..40
  saturation: number // -50..40
  vignette: number // 0..60
  grain: number // 0..40
}

export interface PhotoEditState {
  filterId: PhotoFilterId
  aspect: AspectPreset
  rotation: 0 | 90 | 180 | 270
  flipX: boolean
  adjustments: PhotoAdjustments
  layers?: StudioLayer[]
  strokes?: StudioBrushStroke[]
}

export interface PhotoFilterPreset {
  id: PhotoFilterId
  brightness: number
  contrast: number
  saturation: number
  sepia: number
  warmth: number
  vignette: number
  grain: number
  grayscale?: number
}

export const PHOTO_FILTER_PRESETS: Record<PhotoFilterId, PhotoFilterPreset> = {
  original: {
    id: 'original',
    brightness: 0,
    contrast: 0,
    saturation: 0,
    sepia: 0,
    warmth: 0,
    vignette: 0,
    grain: 0,
  },
  polaroid94: {
    id: 'polaroid94',
    brightness: 6,
    contrast: -6,
    saturation: -8,
    sepia: 16,
    warmth: 14,
    vignette: 20,
    grain: 12,
  },
  kodakGold: {
    id: 'kodakGold',
    brightness: 4,
    contrast: 8,
    saturation: 14,
    sepia: 10,
    warmth: 20,
    vignette: 14,
    grain: 10,
  },
  domingos: {
    id: 'domingos',
    brightness: 8,
    contrast: -10,
    saturation: -4,
    sepia: 8,
    warmth: 10,
    vignette: 10,
    grain: 6,
  },
  verano35: {
    id: 'verano35',
    brightness: 3,
    contrast: 10,
    saturation: 18,
    sepia: 6,
    warmth: 16,
    vignette: 16,
    grain: 16,
  },
  sepiaSuave: {
    id: 'sepiaSuave',
    brightness: 2,
    contrast: 4,
    saturation: -28,
    sepia: 48,
    warmth: 12,
    vignette: 24,
    grain: 14,
  },
  bnClasico: {
    id: 'bnClasico',
    brightness: 2,
    contrast: 14,
    saturation: 0,
    sepia: 0,
    warmth: 0,
    vignette: 22,
    grain: 18,
    grayscale: 100,
  },
}

export const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 0,
  contrast: 0,
  warmth: 0,
  saturation: 0,
  vignette: 0,
  grain: 0,
}

export const DEFAULT_PHOTO_EDITS: PhotoEditState = {
  filterId: 'original',
  aspect: 'original',
  rotation: 0,
  flipX: false,
  adjustments: { ...DEFAULT_ADJUSTMENTS },
}

export function getFilterPreset(id: PhotoFilterId): PhotoFilterPreset {
  return PHOTO_FILTER_PRESETS[id] ?? PHOTO_FILTER_PRESETS.original
}

export function getAspectNumericRatio(aspect: AspectPreset): number | null {
  switch (aspect) {
    case '1:1':
      return 1
    case '4:5':
      return 4 / 5
    case '16:9':
      return 16 / 9
    case 'original':
    default:
      return null
  }
}

export interface CropRect {
  sx: number
  sy: number
  sw: number
  sh: number
}

/**
 * Computes a centered crop rectangle for a target aspect ratio.
 */
export function computeCropRect(
  sourceWidth: number,
  sourceHeight: number,
  aspect: AspectPreset,
): CropRect {
  const targetRatio = getAspectNumericRatio(aspect)
  if (!targetRatio || sourceWidth <= 0 || sourceHeight <= 0) {
    return { sx: 0, sy: 0, sw: sourceWidth, sh: sourceHeight }
  }

  const currentRatio = sourceWidth / sourceHeight
  if (Math.abs(currentRatio - targetRatio) < 0.005) {
    return { sx: 0, sy: 0, sw: sourceWidth, sh: sourceHeight }
  }

  if (currentRatio > targetRatio) {
    const sw = Math.round(sourceHeight * targetRatio)
    const sx = Math.round((sourceWidth - sw) / 2)
    return { sx, sy: 0, sw, sh: sourceHeight }
  }

  const sh = Math.round(sourceWidth / targetRatio)
  const sy = Math.round((sourceHeight - sh) / 2)
  return { sx: 0, sy, sw: sourceWidth, sh }
}

export interface CombinedVisualParams {
  cssFilter: string
  warmth: number
  vignette: number
  grain: number
}

export function computeVisualParams(
  filterId: PhotoFilterId,
  adjustments: PhotoAdjustments,
): CombinedVisualParams {
  const preset = getFilterPreset(filterId)
  const brightness = Math.max(50, Math.min(160, 100 + preset.brightness + adjustments.brightness))
  const contrast = Math.max(50, Math.min(170, 100 + preset.contrast + adjustments.contrast))
  const saturate = Math.max(0, Math.min(180, 100 + preset.saturation + adjustments.saturation))
  const sepia = Math.max(0, Math.min(100, preset.sepia))
  const grayscale = preset.grayscale ?? 0

  const warmth = Math.max(-40, Math.min(60, preset.warmth + adjustments.warmth))
  const vignette = Math.max(0, Math.min(80, preset.vignette + adjustments.vignette))
  const grain = Math.max(0, Math.min(60, preset.grain + adjustments.grain))

  const parts = [
    `brightness(${brightness}%)`,
    `contrast(${contrast}%)`,
    `saturate(${saturate}%)`,
  ]
  if (sepia > 0) parts.push(`sepia(${sepia}%)`)
  if (grayscale > 0) parts.push(`grayscale(${grayscale}%)`)

  return {
    cssFilter: parts.join(' '),
    warmth,
    vignette,
    grain,
  }
}

export function fitWithinMaxDimension(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } {
  if (width <= maxDimension && height <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) }
  }
  const scale = maxDimension / Math.max(width, height)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export interface ProcessedPhotoResult {
  fullBlob: Blob
  thumbBlob: Blob
  mimeType: string
  extension: 'webp' | 'jpg'
  width: number
  height: number
  previewUrl: string
}

async function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo cargar la imagen para editar.'))
    img.src = src
  })
}

async function canvasToCompressedBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<{ blob: Blob; mimeType: string; extension: 'webp' | 'jpg' }> {
  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/webp', quality),
  )
  if (webpBlob && webpBlob.type === 'image/webp') {
    return { blob: webpBlob, mimeType: 'image/webp', extension: 'webp' }
  }
  const jpgBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
  )
  if (!jpgBlob) {
    throw new Error('Error al comprimir la imagen en el navegador.')
  }
  return { blob: jpgBlob, mimeType: 'image/jpeg', extension: 'jpg' }
}

function drawGrainOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, grain: number) {
  if (grain <= 0) return
  // Draw tiled lightweight noise pattern so even 1920px images render in <25ms
  const tileSize = 128
  const tile = document.createElement('canvas')
  tile.width = tileSize
  tile.height = tileSize
  const tctx = tile.getContext('2d')
  if (!tctx) return

  const imageData = tctx.createImageData(tileSize, tileSize)
  const data = imageData.data
  const alpha = Math.round((grain / 100) * 55)

  for (let i = 0; i < data.length; i += 4) {
    const shade = Math.random() > 0.5 ? 255 : 0
    data[i] = shade
    data[i + 1] = shade
    data[i + 2] = shade
    data[i + 3] = alpha
  }
  tctx.putImageData(imageData, 0, 0)

  const pattern = ctx.createPattern(tile, 'repeat')
  if (!pattern) return
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

/**
 * Renders an edited photo onto HTML5 Canvas (rotation, flip, crop, analog filters,
 * warmth glaze, vignette, grain) and produces compressed full + thumbnail WebP blobs.
 */
export async function renderEditedPhoto(
  sourceUrl: string,
  edits: PhotoEditState,
): Promise<ProcessedPhotoResult> {
  const img = await loadHtmlImage(sourceUrl)
  const swapDims = edits.rotation === 90 || edits.rotation === 270
  const orientedW = swapDims ? img.naturalHeight : img.naturalWidth
  const orientedH = swapDims ? img.naturalWidth : img.naturalHeight

  // Step 1: orient onto intermediate canvas
  const orientedCanvas = document.createElement('canvas')
  orientedCanvas.width = orientedW
  orientedCanvas.height = orientedH
  const octx = orientedCanvas.getContext('2d')
  if (!octx) throw new Error('Canvas 2D no disponible.')

  octx.translate(orientedW / 2, orientedH / 2)
  if (edits.rotation !== 0) {
    octx.rotate((edits.rotation * Math.PI) / 180)
  }
  if (edits.flipX) {
    octx.scale(-1, 1)
  }
  octx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)

  // Step 2: crop + resize to max 1920px
  const crop = computeCropRect(orientedW, orientedH, edits.aspect)
  const target = fitWithinMaxDimension(crop.sw, crop.sh, 1920)
  const visual = computeVisualParams(edits.filterId, edits.adjustments)

  const fullCanvas = document.createElement('canvas')
  fullCanvas.width = target.width
  fullCanvas.height = target.height
  const fctx = fullCanvas.getContext('2d')
  if (!fctx) throw new Error('Canvas 2D no disponible.')

  fctx.filter = visual.cssFilter
  fctx.drawImage(
    orientedCanvas,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    0,
    0,
    target.width,
    target.height,
  )
  fctx.filter = 'none'

  // Warmth color glaze
  if (visual.warmth !== 0) {
    fctx.save()
    fctx.globalCompositeOperation = 'soft-light'
    const alpha = Math.min(0.35, Math.abs(visual.warmth) / 120)
    fctx.fillStyle =
      visual.warmth > 0 ? `rgba(235, 162, 82, ${alpha})` : `rgba(110, 165, 225, ${alpha})`
    fctx.fillRect(0, 0, target.width, target.height)
    fctx.restore()
  }

  // Cozy radial vignette
  if (visual.vignette > 0) {
    const cx = target.width / 2
    const cy = target.height / 2
    const radius = Math.hypot(cx, cy)
    const grad = fctx.createRadialGradient(cx, cy, radius * 0.42, cx, cy, radius)
    grad.addColorStop(0, 'rgba(0,0,0,0)')
    grad.addColorStop(1, `rgba(24,16,10,${Math.min(0.62, visual.vignette / 100)})`)
    fctx.fillStyle = grad
    fctx.fillRect(0, 0, target.width, target.height)
  }

  // Organic film grain
  drawGrainOverlay(fctx, target.width, target.height, visual.grain)

  // Step 2b: Privacy blur & freehand brush strokes + creative studio layers
  if (edits.strokes && edits.strokes.length > 0) {
    drawStudioBrushStrokes(fctx, fullCanvas, edits.strokes, target.width, target.height)
  }
  if (edits.layers && edits.layers.length > 0) {
    await drawStudioLayers(fctx, edits.layers, target.width, target.height)
  }

  // Step 3: Thumbnail canvas (480px max)
  const thumbDims = fitWithinMaxDimension(target.width, target.height, 480)
  const thumbCanvas = document.createElement('canvas')
  thumbCanvas.width = thumbDims.width
  thumbCanvas.height = thumbDims.height
  const tctx = thumbCanvas.getContext('2d')
  if (!tctx) throw new Error('Canvas 2D no disponible.')
  tctx.drawImage(fullCanvas, 0, 0, thumbDims.width, thumbDims.height)

  const [fullOut, thumbOut] = await Promise.all([
    canvasToCompressedBlob(fullCanvas, 0.84),
    canvasToCompressedBlob(thumbCanvas, 0.78),
  ])

  return {
    fullBlob: fullOut.blob,
    thumbBlob: thumbOut.blob,
    mimeType: fullOut.mimeType,
    extension: fullOut.extension,
    width: target.width,
    height: target.height,
    previewUrl: URL.createObjectURL(fullOut.blob),
  }
}

/**
 * Extracts original photo capture date (YYYY-MM-DD) from EXIF metadata before compression.
 */
export async function extractPhotoDate(file: File): Promise<string | null> {
  try {
    const exifr = await import('exifr')
    const meta = await exifr.parse(file, ['DateTimeOriginal', 'CreateDate'])
    const raw = meta?.DateTimeOriginal ?? meta?.CreateDate
    if (!(raw instanceof Date) || Number.isNaN(raw.getTime())) return null
    const y = raw.getFullYear()
    const m = String(raw.getMonth() + 1).padStart(2, '0')
    const d = String(raw.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  } catch {
    return null
  }
}
