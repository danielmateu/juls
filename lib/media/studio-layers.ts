export type StudioTextFont = 'hand' | 'editorial' | 'sans'

export const STUDIO_STICKER_IDS = [
  'washi',
  'heart',
  'star',
  'sparkles',
  'flower',
  'crown',
  'sun',
  'ribbon',
] as const

export type StudioStickerId = (typeof STUDIO_STICKER_IDS)[number]

export interface StudioLayerBase {
  id: string
  /** Normalized center X (0..1) relative to cropped image width */
  x: number
  /** Normalized center Y (0..1) relative to cropped image height */
  y: number
  /** Relative scale (0.4..2.5) */
  scale: number
  /** Rotation in degrees (-180..180) */
  rotation: number
  /** Opacity (0.1..1) */
  opacity: number
  visible: boolean
}

export interface StudioTextLayer extends StudioLayerBase {
  kind: 'text'
  text: string
  font: StudioTextFont
  color: string
  backdrop: boolean
}

export interface StudioStickerLayer extends StudioLayerBase {
  kind: 'sticker'
  stickerId: StudioStickerId
  color: string
}

export interface StudioImageLayer extends StudioLayerBase {
  kind: 'image'
  src: string
  name: string
}

export type StudioLayer = StudioTextLayer | StudioStickerLayer | StudioImageLayer

export interface StudioBrushPoint {
  /** Normalized X (0..1) */
  x: number
  /** Normalized Y (0..1) */
  y: number
}

export interface StudioBrushStroke {
  id: string
  mode: 'blur' | 'draw'
  color: string
  /** Normalized diameter relative to min(width, height), e.g. 0.04 */
  size: number
  points: StudioBrushPoint[]
}

export function reorderStudioLayer(
  layers: readonly StudioLayer[],
  layerId: string,
  direction: 'up' | 'down',
): StudioLayer[] {
  const idx = layers.findIndex((l) => l.id === layerId)
  if (idx === -1) return [...layers]
  const targetIdx = direction === 'up' ? idx + 1 : idx - 1
  if (targetIdx < 0 || targetIdx >= layers.length) return [...layers]
  const copy = [...layers]
  const [moved] = copy.splice(idx, 1)
  copy.splice(targetIdx, 0, moved)
  return copy
}

export function clampNormalized(v: number): number {
  return Math.max(0.02, Math.min(0.98, v))
}

export function resolveCanvasFontFamily(font: StudioTextFont): string {
  if (font === 'hand') return '"Caveat", Georgia, cursive'
  if (font === 'editorial') return '"Fraunces", Georgia, serif'
  return '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif'
}

/**
 * Draws a crisp procedural cozy sticker centered at (0, 0) within [-r, r].
 */
export function drawStudioSticker(
  ctx: CanvasRenderingContext2D,
  stickerId: StudioStickerId,
  color: string,
  radius: number,
) {
  ctx.save()
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (stickerId === 'washi') {
    const w = radius * 2.5
    const h = radius * 0.62
    ctx.globalAlpha *= 0.82
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(-w / 2, -h / 2, w, h, 4)
    ctx.fill()
    // Subtle paper stripe pattern
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = Math.max(1.5, radius * 0.06)
    for (let x = -w / 2 + 12; x < w / 2; x += 14) {
      ctx.beginPath()
      ctx.moveTo(x, -h / 2)
      ctx.lineTo(x - 6, h / 2)
      ctx.stroke()
    }
  } else if (stickerId === 'heart') {
    const s = radius * 0.9
    ctx.beginPath()
    ctx.moveTo(0, s * 0.72)
    ctx.bezierCurveTo(-s * 1.15, s * 0.05, -s * 0.95, -s * 0.85, 0, -s * 0.25)
    ctx.bezierCurveTo(s * 0.95, -s * 0.85, s * 1.15, s * 0.05, 0, s * 0.72)
    ctx.closePath()
    ctx.fill()
  } else if (stickerId === 'star') {
    const spikes = 5
    const outer = radius * 0.95
    const inner = radius * 0.42
    ctx.beginPath()
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner
      const angle = (i * Math.PI) / spikes - Math.PI / 2
      const x = Math.cos(angle) * r
      const y = Math.sin(angle) * r
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
  } else if (stickerId === 'sparkles') {
    const drawFourPoint = (cx: number, cy: number, r: number) => {
      ctx.beginPath()
      ctx.moveTo(cx, cy - r)
      ctx.quadraticCurveTo(cx, cy, cx + r, cy)
      ctx.quadraticCurveTo(cx, cy, cx, cy + r)
      ctx.quadraticCurveTo(cx, cy, cx - r, cy)
      ctx.quadraticCurveTo(cx, cy, cx, cy - r)
      ctx.closePath()
      ctx.fill()
    }
    drawFourPoint(-radius * 0.15, 0, radius * 0.78)
    drawFourPoint(radius * 0.58, -radius * 0.48, radius * 0.36)
    drawFourPoint(radius * 0.52, radius * 0.48, radius * 0.26)
  } else if (stickerId === 'flower') {
    const petals = 6
    const dist = radius * 0.44
    const pr = radius * 0.36
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals
      ctx.beginPath()
      ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, pr, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#FFFDF9'
    ctx.beginPath()
    ctx.arc(0, 0, radius * 0.26, 0, Math.PI * 2)
    ctx.fill()
  } else if (stickerId === 'crown') {
    const w = radius * 1.5
    const h = radius * 0.95
    ctx.beginPath()
    ctx.moveTo(-w / 2, h / 2)
    ctx.lineTo(-w / 2 - radius * 0.1, -h * 0.25)
    ctx.lineTo(-w * 0.2, h * 0.08)
    ctx.lineTo(0, -h * 0.55)
    ctx.lineTo(w * 0.2, h * 0.08)
    ctx.lineTo(w / 2 + radius * 0.1, -h * 0.25)
    ctx.lineTo(w / 2, h / 2)
    ctx.closePath()
    ctx.fill()
  } else if (stickerId === 'sun') {
    ctx.beginPath()
    ctx.arc(0, 0, radius * 0.46, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = Math.max(2.5, radius * 0.12)
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * radius * 0.64, Math.sin(a) * radius * 0.64)
      ctx.lineTo(Math.cos(a) * radius * 0.95, Math.sin(a) * radius * 0.95)
      ctx.stroke()
    }
  } else {
    // ribbon / bow
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-radius * 0.95, -radius * 0.72, -radius * 1.05, radius * 0.52, 0, 0)
    ctx.bezierCurveTo(radius * 1.05, radius * 0.52, radius * 0.95, -radius * 0.72, 0, 0)
    ctx.fill()
    ctx.lineWidth = Math.max(3, radius * 0.14)
    ctx.beginPath()
    ctx.moveTo(-radius * 0.1, radius * 0.1)
    ctx.lineTo(-radius * 0.5, radius * 0.85)
    ctx.moveTo(radius * 0.1, radius * 0.1)
    ctx.lineTo(radius * 0.5, radius * 0.85)
    ctx.stroke()
  }

  ctx.restore()
}

/**
 * Renders privacy blur strokes and freehand ink strokes onto a 2D canvas.
 */
export function drawStudioBrushStrokes(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  strokes: readonly StudioBrushStroke[],
  width: number,
  height: number,
) {
  if (!strokes || strokes.length === 0) return
  const minDim = Math.min(width, height)

  const blurStrokes = strokes.filter((s) => s.mode === 'blur' && s.points.length > 0)
  if (blurStrokes.length > 0) {
    // Build a softly blurred copy of the image once, then reveal it through the blur strokes
    const blurred = document.createElement('canvas')
    blurred.width = width
    blurred.height = height
    const bctx = blurred.getContext('2d')
    if (bctx) {
      const blurPx = Math.max(10, Math.round(minDim * 0.028))
      bctx.filter = `blur(${blurPx}px)`
      bctx.drawImage(sourceCanvas, 0, 0, width, height)
      bctx.filter = 'none'

      const maskCanvas = document.createElement('canvas')
      maskCanvas.width = width
      maskCanvas.height = height
      const mctx = maskCanvas.getContext('2d')
      if (mctx) {
        mctx.lineCap = 'round'
        mctx.lineJoin = 'round'
        mctx.strokeStyle = '#000'
        mctx.fillStyle = '#000'
        for (const stroke of blurStrokes) {
          const pxSize = Math.max(8, stroke.size * minDim)
          mctx.lineWidth = pxSize
          if (stroke.points.length === 1) {
            const p = stroke.points[0]
            mctx.beginPath()
            mctx.arc(p.x * width, p.y * height, pxSize / 2, 0, Math.PI * 2)
            mctx.fill()
          } else {
            mctx.beginPath()
            stroke.points.forEach((p, idx) => {
              if (idx === 0) mctx.moveTo(p.x * width, p.y * height)
              else mctx.lineTo(p.x * width, p.y * height)
            })
            mctx.stroke()
          }
        }
        mctx.globalCompositeOperation = 'source-in'
        mctx.drawImage(blurred, 0, 0)
        ctx.drawImage(maskCanvas, 0, 0)
      }
    }
  }

  const drawStrokes = strokes.filter((s) => s.mode === 'draw' && s.points.length > 0)
  for (const stroke of drawStrokes) {
    const pxSize = Math.max(2, stroke.size * minDim)
    ctx.save()
    ctx.strokeStyle = stroke.color
    ctx.fillStyle = stroke.color
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = pxSize
    if (stroke.points.length === 1) {
      const p = stroke.points[0]
      ctx.beginPath()
      ctx.arc(p.x * width, p.y * height, pxSize / 2, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.beginPath()
      stroke.points.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x * width, p.y * height)
        else ctx.lineTo(p.x * width, p.y * height)
      })
      ctx.stroke()
    }
    ctx.restore()
  }
}

async function loadOverlayImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * Composites visible text, sticker, and photo-overlay layers onto the target canvas.
 */
export async function drawStudioLayers(
  ctx: CanvasRenderingContext2D,
  layers: readonly StudioLayer[],
  width: number,
  height: number,
) {
  if (!layers || layers.length === 0) return
  const minDim = Math.min(width, height)

  for (const layer of layers) {
    if (!layer.visible) continue
    ctx.save()
    ctx.globalAlpha = Math.max(0.05, Math.min(1, layer.opacity))
    ctx.translate(layer.x * width, layer.y * height)
    if (layer.rotation !== 0) {
      ctx.rotate((layer.rotation * Math.PI) / 180)
    }

    if (layer.kind === 'sticker') {
      const baseRadius = minDim * 0.085 * layer.scale
      drawStudioSticker(ctx, layer.stickerId, layer.color, baseRadius)
    } else if (layer.kind === 'text' && layer.text.trim()) {
      const fontSize = Math.max(16, Math.round(minDim * 0.068 * layer.scale))
      const fontFamily = resolveCanvasFontFamily(layer.font)
      const weight = layer.font === 'editorial' ? '600' : '700'
      ctx.font = `${weight} ${fontSize}px ${fontFamily}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      const lines = layer.text.split('\n').slice(0, 4)
      const lineHeight = fontSize * 1.18
      const maxWidth = Math.max(...lines.map((l) => ctx.measureText(l).width), fontSize)
      const totalH = lines.length * lineHeight

      if (layer.backdrop) {
        const padX = fontSize * 0.48
        const padY = fontSize * 0.28
        ctx.fillStyle = 'rgba(255, 253, 249, 0.88)'
        ctx.beginPath()
        ctx.roundRect(
          -maxWidth / 2 - padX,
          -totalH / 2 - padY,
          maxWidth + padX * 2,
          totalH + padY * 2,
          fontSize * 0.4,
        )
        ctx.fill()
      } else {
        ctx.shadowColor = 'rgba(20, 14, 10, 0.42)'
        ctx.shadowBlur = Math.max(4, fontSize * 0.16)
        ctx.shadowOffsetY = 2
      }

      ctx.fillStyle = layer.color
      lines.forEach((line, idx) => {
        const y = -totalH / 2 + lineHeight * (idx + 0.5)
        ctx.fillText(line, 0, y)
      })
    } else if (layer.kind === 'image') {
      const img = await loadOverlayImage(layer.src)
      if (img && img.naturalWidth > 0) {
        const maxSide = minDim * 0.36 * layer.scale
        const aspect = img.naturalWidth / img.naturalHeight
        const drawW = aspect >= 1 ? maxSide : maxSide * aspect
        const drawH = aspect >= 1 ? maxSide / aspect : maxSide
        const radius = Math.max(8, Math.min(drawW, drawH) * 0.08)

        ctx.shadowColor = 'rgba(24, 16, 10, 0.28)'
        ctx.shadowBlur = 18
        ctx.shadowOffsetY = 6
        ctx.beginPath()
        ctx.roundRect(-drawW / 2, -drawH / 2, drawW, drawH, radius)
        ctx.clip()
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)
      }
    }

    ctx.restore()
  }
}
