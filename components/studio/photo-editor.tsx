'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Brush,
  Check,
  Crop,
  Droplets,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  ImagePlus,
  Layers,
  Loader2,
  Redo2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Undo2,
  Wand2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useJuls } from '@/components/providers/juls-providers'
import {
  DEFAULT_PHOTO_EDITS,
  PHOTO_FILTER_IDS,
  computeCropRect,
  computeVisualParams,
  fitWithinMaxDimension,
  renderEditedPhoto,
  type AspectPreset,
  type PhotoAdjustments,
  type PhotoEditState,
  type PhotoFilterId,
  type ProcessedPhotoResult,
} from '@/lib/media/image-processor'
import {
  STUDIO_STICKER_IDS,
  clampNormalized,
  drawStudioBrushStrokes,
  drawStudioLayers,
  reorderStudioLayer,
  type StudioBrushPoint,
  type StudioBrushStroke,
  type StudioLayer,
  type StudioStickerId,
  type StudioTextFont,
} from '@/lib/media/studio-layers'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

interface PhotoEditorProps {
  originalUrl: string
  initialEdits: PhotoEditState
  canUseAiStudio?: boolean
  onClose: () => void
  onApply: (
    edits: PhotoEditState,
    processed: ProcessedPhotoResult,
    updatedSourceUrl?: string,
  ) => void
}

type StudioTab = 'filters' | 'adjust' | 'crop' | 'layers' | 'brush' | 'ai'
type AiMode = 'background' | 'erase' | 'enhance'

const ASPECT_OPTIONS: { id: AspectPreset; labelKey: string }[] = [
  { id: 'original', labelKey: 'studio.aspectOriginal' },
  { id: '1:1', labelKey: 'studio.aspectSquare' },
  { id: '4:5', labelKey: 'studio.aspectPortrait' },
  { id: '16:9', labelKey: 'studio.aspectLandscape' },
]

const SLIDER_CONFIG: { key: keyof PhotoAdjustments; min: number; max: number }[] = [
  { key: 'brightness', min: -30, max: 30 },
  { key: 'contrast', min: -30, max: 30 },
  { key: 'warmth', min: -30, max: 40 },
  { key: 'saturation', min: -50, max: 40 },
  { key: 'vignette', min: 0, max: 60 },
  { key: 'grain', min: 0, max: 40 },
]

const STUDIO_COLORS = [
  '#FFFDF9',
  '#2B231D',
  '#C46D4E',
  '#5E7B63',
  '#C59133',
  '#7F5269',
  '#566B7F',
] as const

const AI_BG_PRESETS = [
  { id: 'autumn', prompt: 'a warm sunlit autumn forest park with golden bokeh' },
  { id: 'beach', prompt: 'a soft golden sunset beach with gentle warm light' },
  { id: 'studio', prompt: 'a clean warm cream editorial portrait studio backdrop' },
  { id: 'winter', prompt: 'a cozy softly blurred snowy pine winter backdrop with warm lights' },
] as const

const AI_ENHANCE_PRESETS = [
  { id: 'golden', prompt: 'warm golden hour sunlight and soft natural skin tones' },
  { id: 'glare', prompt: 'remove harsh reflections and glare while balancing shadows naturally' },
  { id: 'crisp', prompt: 'gently restore sharpness and clarity while keeping natural film warmth' },
] as const

async function loadImageEl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo cargar la imagen.'))
    img.src = src
  })
}

export function PhotoEditor({
  originalUrl,
  initialEdits,
  canUseAiStudio = false,
  onClose,
  onApply,
}: PhotoEditorProps) {
  const { t } = useJuls()

  const [edits, setEdits] = useState<PhotoEditState>(() => ({
    ...initialEdits,
    adjustments: { ...initialEdits.adjustments },
    layers: initialEdits.layers ? [...initialEdits.layers] : [],
    strokes: initialEdits.strokes ? [...initialEdits.strokes] : [],
  }))
  const [activeTab, setActiveTab] = useState<StudioTab>('filters')
  const [processing, setProcessing] = useState(false)

  // Base image history (supports Undo / Redo for AI edits + hold-to-compare Original)
  const [sourceHistory, setSourceHistory] = useState<string[]>([originalUrl])
  const [historyIndex, setHistoryIndex] = useState(0)
  const [comparingOriginal, setComparingOriginal] = useState(false)
  const activeSourceUrl = sourceHistory[historyIndex] ?? originalUrl

  // Layer selection & dragging
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null)
  const draggingLayerRef = useRef<{
    id: string
    offsetX: number
    offsetY: number
  } | null>(null)
  const overlayFileInputRef = useRef<HTMLInputElement | null>(null)

  // Brush tool state (local privacy blur or freehand ink)
  const [brushMode, setBrushMode] = useState<'blur' | 'draw'>('blur')
  const [brushColor, setBrushColor] = useState<string>('#C46D4E')
  const [brushSize, setBrushSize] = useState<number>(0.05)
  const activeStrokeRef = useRef<StudioBrushStroke | null>(null)

  // Admin-only AI Retouch state
  const [aiMode, setAiMode] = useState<AiMode>('background')
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiRunning, setAiRunning] = useState(false)
  const [aiMaskStrokes, setAiMaskStrokes] = useState<StudioBrushPoint[][]>([])
  const [aiMaskSize, setAiMaskSize] = useState(0.065)
  const activeAiMaskRef = useRef<StudioBrushPoint[] | null>(null)

  // Loaded HTMLImageElement for instant 60fps WYSIWYG preview canvas
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null)
  const [originalImg, setOriginalImg] = useState<HTMLImageElement | null>(null)
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const layers = useMemo(() => edits.layers ?? [], [edits.layers])
  const strokes = useMemo(() => edits.strokes ?? [], [edits.strokes])
  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? null,
    [layers, selectedLayerId],
  )

  const visual = useMemo(
    () => computeVisualParams(edits.filterId, edits.adjustments),
    [edits.filterId, edits.adjustments],
  )

  // Load original image once for Before/After comparison
  useEffect(() => {
    let cancelled = false
    loadImageEl(originalUrl)
      .then((img) => {
        if (!cancelled) setOriginalImg(img)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [originalUrl])

  // Load active source image whenever AI history changes
  useEffect(() => {
    let cancelled = false
    loadImageEl(activeSourceUrl)
      .then((img) => {
        if (!cancelled) setLoadedImg(img)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [activeSourceUrl])

  // Render live WYSIWYG Studio preview canvas (exact match with final WebP export!)
  const renderPreviewCanvas = useCallback(async () => {
    const canvas = stageCanvasRef.current
    const img = comparingOriginal ? (originalImg ?? loadedImg) : loadedImg
    if (!canvas || !img) return

    const swapDims = edits.rotation === 90 || edits.rotation === 270
    const orientedW = swapDims ? img.naturalHeight : img.naturalWidth
    const orientedH = swapDims ? img.naturalWidth : img.naturalHeight

    const orientedCanvas = document.createElement('canvas')
    orientedCanvas.width = orientedW
    orientedCanvas.height = orientedH
    const octx = orientedCanvas.getContext('2d')
    if (!octx) return
    octx.translate(orientedW / 2, orientedH / 2)
    if (!comparingOriginal) {
      if (edits.rotation !== 0) octx.rotate((edits.rotation * Math.PI) / 180)
      if (edits.flipX) octx.scale(-1, 1)
    }
    octx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)

    const crop = comparingOriginal
      ? { sx: 0, sy: 0, sw: orientedW, sh: orientedH }
      : computeCropRect(orientedW, orientedH, edits.aspect)
    const target = fitWithinMaxDimension(crop.sw, crop.sh, 900)

    canvas.width = target.width
    canvas.height = target.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.filter = comparingOriginal ? 'none' : visual.cssFilter
    ctx.drawImage(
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
    ctx.filter = 'none'

    if (comparingOriginal) return

    // Warmth glaze
    if (visual.warmth !== 0) {
      ctx.save()
      ctx.globalCompositeOperation = 'soft-light'
      const alpha = Math.min(0.35, Math.abs(visual.warmth) / 120)
      ctx.fillStyle =
        visual.warmth > 0 ? `rgba(235, 162, 82, ${alpha})` : `rgba(110, 165, 225, ${alpha})`
      ctx.fillRect(0, 0, target.width, target.height)
      ctx.restore()
    }

    // Vignette
    if (visual.vignette > 0) {
      const cx = target.width / 2
      const cy = target.height / 2
      const radius = Math.hypot(cx, cy)
      const grad = ctx.createRadialGradient(cx, cy, radius * 0.42, cx, cy, radius)
      grad.addColorStop(0, 'rgba(0,0,0,0)')
      grad.addColorStop(1, `rgba(24,16,10,${Math.min(0.62, visual.vignette / 100)})`)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, target.width, target.height)
    }

    // Local brush strokes (privacy blur + freehand ink)
    const allStrokes = activeStrokeRef.current ? [...strokes, activeStrokeRef.current] : strokes
    if (allStrokes.length > 0) {
      drawStudioBrushStrokes(ctx, canvas, allStrokes, target.width, target.height)
    }

    // Creative layers (stickers, text, overlay images)
    if (layers.length > 0) {
      await drawStudioLayers(ctx, layers, target.width, target.height)
    }

    // Selection indicator around active layer when on Layers tab
    if (activeTab === 'layers' && selectedLayer && selectedLayer.visible) {
      const cx = selectedLayer.x * target.width
      const cy = selectedLayer.y * target.height
      const r = Math.min(target.width, target.height) * 0.12 * selectedLayer.scale
      ctx.save()
      ctx.translate(cx, cy)
      ctx.strokeStyle = '#C46D4E'
      ctx.lineWidth = Math.max(2, target.width * 0.003)
      ctx.setLineDash([8, 6])
      ctx.beginPath()
      ctx.roundRect(-r, -r * 0.7, r * 2, r * 1.4, 12)
      ctx.stroke()
      ctx.restore()
    }

    // Translucent red erase mask when on AI Studio -> Erase mode
    if (activeTab === 'ai' && aiMode === 'erase') {
      const allMask = activeAiMaskRef.current
        ? [...aiMaskStrokes, activeAiMaskRef.current]
        : aiMaskStrokes
      if (allMask.length > 0) {
        const minDim = Math.min(target.width, target.height)
        const pxSize = Math.max(12, aiMaskSize * minDim)
        ctx.save()
        ctx.strokeStyle = 'rgba(218, 68, 55, 0.55)'
        ctx.fillStyle = 'rgba(218, 68, 55, 0.55)'
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.lineWidth = pxSize
        for (const pts of allMask) {
          if (pts.length === 0) continue
          if (pts.length === 1) {
            ctx.beginPath()
            ctx.arc(pts[0].x * target.width, pts[0].y * target.height, pxSize / 2, 0, Math.PI * 2)
            ctx.fill()
          } else {
            ctx.beginPath()
            pts.forEach((p, idx) => {
              if (idx === 0) ctx.moveTo(p.x * target.width, p.y * target.height)
              else ctx.lineTo(p.x * target.width, p.y * target.height)
            })
            ctx.stroke()
          }
        }
        ctx.restore()
      }
    }
  }, [
    comparingOriginal,
    originalImg,
    loadedImg,
    edits.rotation,
    edits.flipX,
    edits.aspect,
    visual,
    strokes,
    layers,
    activeTab,
    selectedLayer,
    aiMode,
    aiMaskStrokes,
    aiMaskSize,
  ])

  useEffect(() => {
    void renderPreviewCanvas()
  }, [renderPreviewCanvas])

  // Convert pointer coordinates to normalized (0..1) canvas coordinates
  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): StudioBrushPoint | null => {
    const canvas = stageCanvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    }
  }

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (comparingOriginal) return
    const pt = getNormalizedPoint(e)
    if (!pt) return
    e.currentTarget.setPointerCapture(e.pointerId)

    // 1. Brush drawing (blur / freehand ink)
    if (activeTab === 'brush') {
      activeStrokeRef.current = {
        id: crypto.randomUUID(),
        mode: brushMode,
        color: brushColor,
        size: brushSize,
        points: [pt],
      }
      void renderPreviewCanvas()
      return
    }

    // 2. AI Erase mask painting
    if (activeTab === 'ai' && aiMode === 'erase') {
      activeAiMaskRef.current = [pt]
      void renderPreviewCanvas()
      return
    }

    // 3. Layer hit-test & drag
    if (activeTab === 'layers' && layers.length > 0) {
      // Iterate top-most layer first
      for (let i = layers.length - 1; i >= 0; i--) {
        const layer = layers[i]
        if (!layer.visible) continue
        const hitRadius = Math.max(0.11, 0.14 * layer.scale)
        const dist = Math.hypot(pt.x - layer.x, pt.y - layer.y)
        if (dist <= hitRadius) {
          setSelectedLayerId(layer.id)
          draggingLayerRef.current = {
            id: layer.id,
            offsetX: pt.x - layer.x,
            offsetY: pt.y - layer.y,
          }
          return
        }
      }
    }
  }

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormalizedPoint(e)
    if (!pt) return

    if (activeStrokeRef.current) {
      activeStrokeRef.current.points.push(pt)
      void renderPreviewCanvas()
      return
    }

    if (activeAiMaskRef.current) {
      activeAiMaskRef.current.push(pt)
      void renderPreviewCanvas()
      return
    }

    if (draggingLayerRef.current) {
      const { id, offsetX, offsetY } = draggingLayerRef.current
      const nx = clampNormalized(pt.x - offsetX)
      const ny = clampNormalized(pt.y - offsetY)
      setEdits((prev) => ({
        ...prev,
        layers: (prev.layers ?? []).map((l) => (l.id === id ? { ...l, x: nx, y: ny } : l)),
      }))
    }
  }

  const handleCanvasPointerUp = () => {
    if (activeStrokeRef.current) {
      const finished = activeStrokeRef.current
      activeStrokeRef.current = null
      setEdits((prev) => ({
        ...prev,
        strokes: [...(prev.strokes ?? []), finished],
      }))
    }
    if (activeAiMaskRef.current) {
      const finished = activeAiMaskRef.current
      activeAiMaskRef.current = null
      setAiMaskStrokes((prev) => [...prev, finished])
    }
    draggingLayerRef.current = null
  }

  // Layer actions
  const addTextLayer = () => {
    const id = crypto.randomUUID()
    const nextLayer: StudioLayer = {
      id,
      kind: 'text',
      text: t('studio.layers.defaultText'),
      font: 'hand',
      color: '#2B231D',
      backdrop: true,
      x: 0.5,
      y: 0.82,
      scale: 1,
      rotation: 0,
      opacity: 1,
      visible: true,
    }
    setEdits((prev) => ({ ...prev, layers: [...(prev.layers ?? []), nextLayer] }))
    setSelectedLayerId(id)
  }

  const addStickerLayer = (stickerId: StudioStickerId) => {
    const id = crypto.randomUUID()
    const nextLayer: StudioLayer = {
      id,
      kind: 'sticker',
      stickerId,
      color: stickerId === 'washi' ? '#D4A373' : '#C46D4E',
      x: 0.5,
      y: 0.25,
      scale: 1,
      rotation: stickerId === 'washi' ? -8 : 0,
      opacity: 1,
      visible: true,
    }
    setEdits((prev) => ({ ...prev, layers: [...(prev.layers ?? []), nextLayer] }))
    setSelectedLayerId(id)
  }

  const handleAddOverlayImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !file.type.startsWith('image/')) return
    const src = URL.createObjectURL(file)
    const id = crypto.randomUUID()
    const nextLayer: StudioLayer = {
      id,
      kind: 'image',
      src,
      name: file.name.slice(0, 28),
      x: 0.5,
      y: 0.5,
      scale: 1,
      rotation: 0,
      opacity: 1,
      visible: true,
    }
    setEdits((prev) => ({ ...prev, layers: [...(prev.layers ?? []), nextLayer] }))
    setSelectedLayerId(id)
  }

  const updateSelectedLayer = (patch: Partial<StudioLayer>) => {
    if (!selectedLayerId) return
    setEdits((prev) => ({
      ...prev,
      layers: (prev.layers ?? []).map((l) =>
        l.id === selectedLayerId ? ({ ...l, ...patch } as StudioLayer) : l,
      ),
    }))
  }

  const removeLayer = (id: string) => {
    setEdits((prev) => ({
      ...prev,
      layers: (prev.layers ?? []).filter((l) => l.id !== id),
    }))
    if (selectedLayerId === id) setSelectedLayerId(null)
  }

  // Admin-only AI Retouch execution
  const handleRunAiEdit = async () => {
    if (!loadedImg) return
    if (aiMode === 'erase' && aiMaskStrokes.length === 0 && !aiPrompt.trim()) {
      toast.info(t('studio.ai.paintOrDescribe'))
      return
    }
    if (aiMode !== 'erase' && !aiPrompt.trim()) {
      toast.info(t('studio.ai.enterPrompt'))
      return
    }

    setAiRunning(true)
    try {
      // Export clean current base image (respecting rotation/flip/crop) at max 1280px JPEG
      const swapDims = edits.rotation === 90 || edits.rotation === 270
      const orientedW = swapDims ? loadedImg.naturalHeight : loadedImg.naturalWidth
      const orientedH = swapDims ? loadedImg.naturalWidth : loadedImg.naturalHeight
      const oriented = document.createElement('canvas')
      oriented.width = orientedW
      oriented.height = orientedH
      const octx = oriented.getContext('2d')!
      octx.translate(orientedW / 2, orientedH / 2)
      if (edits.rotation !== 0) octx.rotate((edits.rotation * Math.PI) / 180)
      if (edits.flipX) octx.scale(-1, 1)
      octx.drawImage(loadedImg, -loadedImg.naturalWidth / 2, -loadedImg.naturalHeight / 2)

      const crop = computeCropRect(orientedW, orientedH, edits.aspect)
      const target = fitWithinMaxDimension(crop.sw, crop.sh, 1280)
      const baseCanvas = document.createElement('canvas')
      baseCanvas.width = target.width
      baseCanvas.height = target.height
      const bctx = baseCanvas.getContext('2d')!
      bctx.drawImage(
        oriented,
        crop.sx,
        crop.sy,
        crop.sw,
        crop.sh,
        0,
        0,
        target.width,
        target.height,
      )
      const imageBase64 = baseCanvas.toDataURL('image/jpeg', 0.88).split(',')[1] ?? ''

      // Build red-highlighted guidance image if user painted an erase mask
      let maskBase64: string | null = null
      if (aiMode === 'erase' && aiMaskStrokes.length > 0) {
        const maskCanvas = document.createElement('canvas')
        maskCanvas.width = target.width
        maskCanvas.height = target.height
        const mctx = maskCanvas.getContext('2d')!
        mctx.drawImage(baseCanvas, 0, 0)
        const minDim = Math.min(target.width, target.height)
        const pxSize = Math.max(14, aiMaskSize * minDim)
        mctx.strokeStyle = 'rgba(255, 25, 25, 0.85)'
        mctx.fillStyle = 'rgba(255, 25, 25, 0.85)'
        mctx.lineCap = 'round'
        mctx.lineJoin = 'round'
        mctx.lineWidth = pxSize
        for (const pts of aiMaskStrokes) {
          if (pts.length === 0) continue
          if (pts.length === 1) {
            mctx.beginPath()
            mctx.arc(pts[0].x * target.width, pts[0].y * target.height, pxSize / 2, 0, Math.PI * 2)
            mctx.fill()
          } else {
            mctx.beginPath()
            pts.forEach((p, idx) => {
              if (idx === 0) mctx.moveTo(p.x * target.width, p.y * target.height)
              else mctx.lineTo(p.x * target.width, p.y * target.height)
            })
            mctx.stroke()
          }
        }
        maskBase64 = maskCanvas.toDataURL('image/png').split(',')[1] ?? null
      }

      const res = await fetch('/api/ai/edit-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          imageMimeType: 'image/jpeg',
          maskBase64,
          mode: aiMode,
          prompt: aiPrompt.trim(),
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        imageDataUrl?: string
        error?: string
        configured?: boolean
      }
      if (!res.ok || !data.imageDataUrl) {
        if (data.configured === false) {
          toast.info(t('memories.geminiNotConfigured'))
        } else {
          toast.error(data.error || 'No se pudo completar el retoque IA.')
        }
        return
      }

      // Push AI-edited image onto history stack & normalize geometry (already baked into AI output)
      setSourceHistory((prev) => [...prev.slice(0, historyIndex + 1), data.imageDataUrl!])
      setHistoryIndex((idx) => idx + 1)
      setEdits((prev) => ({
        ...prev,
        rotation: 0,
        flipX: false,
        aspect: 'original',
      }))
      setAiMaskStrokes([])
      toast.success(t('studio.ai.appliedToast'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al contactar con Estudio IA.')
    } finally {
      setAiRunning(false)
    }
  }

  const handleRotate = () => {
    setEdits((prev) => ({
      ...prev,
      rotation: (((prev.rotation + 90) % 360) as 0 | 90 | 180 | 270),
    }))
  }

  const handleReset = () => {
    setSourceHistory([originalUrl])
    setHistoryIndex(0)
    setAiMaskStrokes([])
    setSelectedLayerId(null)
    setEdits({
      ...DEFAULT_PHOTO_EDITS,
      adjustments: { ...DEFAULT_PHOTO_EDITS.adjustments },
      layers: [],
      strokes: [],
    })
  }

  const handleSave = async () => {
    setProcessing(true)
    try {
      const processed = await renderEditedPhoto(activeSourceUrl, edits)
      onApply(
        edits,
        processed,
        activeSourceUrl !== originalUrl ? activeSourceUrl : undefined,
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo procesar la foto.')
    } finally {
      setProcessing(false)
    }
  }

  const interactiveCursor =
    activeTab === 'brush' || (activeTab === 'ai' && aiMode === 'erase')
      ? 'cursor-crosshair'
      : activeTab === 'layers' && layers.length > 0
        ? 'cursor-grab active:cursor-grabbing'
        : 'cursor-default'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t('studio.title')}
    >
      <div className="cozy-card flex max-h-[95dvh] w-full max-w-5xl flex-col overflow-hidden p-0">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[var(--ink-primary)]">
              {t('studio.title')}
            </h2>
            <p className="hidden text-xs text-[var(--ink-secondary)] sm:block">
              {t('studio.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {sourceHistory.length > 1 && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={historyIndex === 0 || aiRunning}
                  onClick={() => setHistoryIndex((i) => Math.max(0, i - 1))}
                  title={t('editor.undo')}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={historyIndex >= sourceHistory.length - 1 || aiRunning}
                  onClick={() =>
                    setHistoryIndex((i) => Math.min(sourceHistory.length - 1, i + 1))
                  }
                  title={t('editor.redo')}
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onPointerDown={() => setComparingOriginal(true)}
              onPointerUp={() => setComparingOriginal(false)}
              onPointerLeave={() => setComparingOriginal(false)}
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('studio.compareOriginal')}</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={handleReset} disabled={processing || aiRunning}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('studio.reset')}</span>
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]"
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body: Live Interactive WYSIWYG Canvas + Tool Panel */}
        <div className="grid min-h-0 flex-1 overflow-hidden md:grid-cols-12">
          {/* Live Interactive Stage */}
          <div className="relative flex min-h-[260px] items-center justify-center overflow-hidden bg-[#1D1815] p-3 sm:p-5 md:col-span-7">
            <canvas
              ref={stageCanvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={cn(
                'max-h-[42dvh] max-w-full touch-none rounded-xl shadow-2xl md:max-h-[68dvh]',
                interactiveCursor,
              )}
            />

            {comparingOriginal && (
              <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                {t('studio.originalBadge')}
              </span>
            )}

            {aiRunning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 text-white backdrop-blur-xs">
                <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
                <p className="text-sm font-medium">{t('studio.ai.working')}</p>
              </div>
            )}
          </div>

          {/* Right Controls Panel */}
          <div className="flex min-h-0 flex-col border-t border-[var(--border-soft)] bg-[var(--bg-surface)] md:col-span-5 md:border-l md:border-t-0">
            {/* Tabs */}
            <Tabs
              value={activeTab}
              onValueChange={(val) => setActiveTab(val as StudioTab)}
              className="border-b border-[var(--border-soft)] p-2"
            >
              <TabsList className="h-auto w-full flex-wrap justify-start gap-0.5">
                <TabsTrigger value="filters" className="px-2.5 text-[11px]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t('studio.tabFilters')}
                </TabsTrigger>
                <TabsTrigger value="adjust" className="px-2.5 text-[11px]">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {t('studio.tabAdjust')}
                </TabsTrigger>
                <TabsTrigger value="crop" className="px-2.5 text-[11px]">
                  <Crop className="h-3.5 w-3.5" />
                  {t('studio.tabCrop')}
                </TabsTrigger>
                <TabsTrigger value="layers" className="px-2.5 text-[11px]">
                  <Layers className="h-3.5 w-3.5" />
                  {t('studio.tabLayers')}
                </TabsTrigger>
                <TabsTrigger value="brush" className="px-2.5 text-[11px]">
                  <Brush className="h-3.5 w-3.5" />
                  {t('studio.tabBrush')}
                </TabsTrigger>
                {canUseAiStudio && (
                  <TabsTrigger value="ai" className="px-2.5 text-[11px]">
                    <Wand2 className="h-3.5 w-3.5" />
                    {t('studio.tabAi')}
                  </TabsTrigger>
                )}
              </TabsList>
            </Tabs>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* 1. FILTERS */}
              {activeTab === 'filters' && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-2">
                  {PHOTO_FILTER_IDS.map((filterId: PhotoFilterId) => {
                    const active = edits.filterId === filterId
                    const thumbVisual = computeVisualParams(filterId, DEFAULT_PHOTO_EDITS.adjustments)
                    return (
                      <button
                        key={filterId}
                        type="button"
                        onClick={() => setEdits((prev) => ({ ...prev, filterId }))}
                        className={cn(
                          'group cursor-pointer overflow-hidden rounded-2xl border p-1.5 text-left transition-all',
                          active
                            ? 'border-[var(--accent)] bg-[var(--bg-warm-tint)]/70 ring-2 ring-[var(--accent)]/20'
                            : 'border-[var(--border-soft)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]',
                        )}
                      >
                        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--bg-surface-muted)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeSourceUrl}
                            alt={t(`studio.filters.${filterId}`)}
                            className="h-full w-full object-cover"
                            style={{ filter: thumbVisual.cssFilter }}
                          />
                        </div>
                        <p className="mt-1.5 truncate px-1 text-xs font-medium text-[var(--ink-primary)]">
                          {t(`studio.filters.${filterId}`)}
                        </p>
                      </button>
                    )
                  })}
                </div>
              )}

              {/* 2. ADJUSTMENTS */}
              {activeTab === 'adjust' && (
                <div className="space-y-4">
                  {SLIDER_CONFIG.map(({ key, min, max }) => (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--ink-primary)]">
                          {t(`studio.sliders.${key}`)}
                        </span>
                        <span className="font-mono text-[var(--ink-muted)]">
                          {edits.adjustments[key]}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={edits.adjustments[key]}
                        onChange={(e) =>
                          setEdits((prev) => ({
                            ...prev,
                            adjustments: {
                              ...prev.adjustments,
                              [key]: Number(e.target.value),
                            },
                          }))
                        }
                        className="h-2 w-full cursor-pointer accent-[var(--accent)]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* 3. CROP & ORIENTATION */}
              {activeTab === 'crop' && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">
                      {t('studio.tabCrop')}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {ASPECT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setEdits((prev) => ({ ...prev, aspect: opt.id }))}
                          className={cn(
                            'cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                            edits.aspect === opt.id
                              ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                              : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]',
                          )}
                        >
                          {t(opt.labelKey)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button type="button" variant="outline" className="flex-1" onClick={handleRotate}>
                      <RotateCw className="h-4 w-4" />
                      {t('studio.rotate')}
                    </Button>
                    <Button
                      type="button"
                      variant={edits.flipX ? 'secondary' : 'outline'}
                      className="flex-1"
                      onClick={() => setEdits((prev) => ({ ...prev, flipX: !prev.flipX }))}
                    >
                      <FlipHorizontal2 className="h-4 w-4" />
                      {t('studio.flip')}
                    </Button>
                  </div>
                </div>
              )}

              {/* 4. CREATIVE LAYERS */}
              {activeTab === 'layers' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="secondary" onClick={addTextLayer}>
                      <Type className="h-3.5 w-3.5" />
                      {t('studio.layers.addText')}
                    </Button>
                    <input
                      ref={overlayFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAddOverlayImage}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => overlayFileInputRef.current?.click()}
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      {t('studio.layers.addImage')}
                    </Button>
                  </div>

                  {/* Quick Cozy Stickers */}
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                      <Sticker className="h-3.5 w-3.5 text-[var(--accent)]" />
                      {t('studio.layers.stickersLabel')}
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {STUDIO_STICKER_IDS.map((sid) => (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => addStickerLayer(sid)}
                          className="cursor-pointer rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/55 px-2 py-1.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-warm-tint)]"
                        >
                          {t(`studio.layers.stickers.${sid}`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Layer Stack */}
                  {layers.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[var(--ink-secondary)]">
                        {t('studio.layers.stackTitle')} ({layers.length}) ·{' '}
                        <span className="font-normal text-[var(--ink-muted)]">
                          {t('studio.layers.dragHint')}
                        </span>
                      </p>
                      <div className="space-y-1.5">
                        {[...layers].reverse().map((layer, revIdx) => {
                          const realIdx = layers.length - 1 - revIdx
                          const active = layer.id === selectedLayerId
                          const label =
                            layer.kind === 'text'
                              ? layer.text || t('studio.layers.addText')
                              : layer.kind === 'sticker'
                                ? t(`studio.layers.stickers.${layer.stickerId}`)
                                : layer.name
                          return (
                            <div
                              key={layer.id}
                              className={cn(
                                'flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs',
                                active
                                  ? 'border-[var(--accent)] bg-[var(--accent)]/12'
                                  : 'border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/40',
                              )}
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedLayerId(layer.id)}
                                className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium text-[var(--ink-primary)]"
                              >
                                {label}
                              </button>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  disabled={realIdx === layers.length - 1}
                                  onClick={() =>
                                    setEdits((prev) => ({
                                      ...prev,
                                      layers: reorderStudioLayer(prev.layers ?? [], layer.id, 'up'),
                                    }))
                                  }
                                  className="cursor-pointer rounded p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                                  aria-label="Subir capa"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={realIdx === 0}
                                  onClick={() =>
                                    setEdits((prev) => ({
                                      ...prev,
                                      layers: reorderStudioLayer(
                                        prev.layers ?? [],
                                        layer.id,
                                        'down',
                                      ),
                                    }))
                                  }
                                  className="cursor-pointer rounded p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                                  aria-label="Bajar capa"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEdits((prev) => ({
                                      ...prev,
                                      layers: (prev.layers ?? []).map((l) =>
                                        l.id === layer.id ? { ...l, visible: !l.visible } : l,
                                      ),
                                    }))
                                  }
                                  className="cursor-pointer rounded p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                                  aria-label="Alternar visibilidad"
                                >
                                  {layer.visible ? (
                                    <Eye className="h-3 w-3" />
                                  ) : (
                                    <EyeOff className="h-3 w-3" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeLayer(layer.id)}
                                  className="cursor-pointer rounded p-1 text-[var(--ink-muted)] hover:text-[#B84A39]"
                                  aria-label="Eliminar capa"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-[var(--border-soft)] p-3 text-center text-xs text-[var(--ink-muted)]">
                      {t('studio.layers.emptyHint')}
                    </p>
                  )}

                  {/* Selected Layer Properties */}
                  {selectedLayer && (
                    <div className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/45 p-3">
                      {selectedLayer.kind === 'text' && (
                        <>
                          <Input
                            value={selectedLayer.text}
                            onChange={(e) => updateSelectedLayer({ text: e.target.value })}
                            placeholder={t('studio.layers.defaultText')}
                            className="h-9 text-xs"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex gap-1">
                              {(['hand', 'editorial', 'sans'] as StudioTextFont[]).map((f) => (
                                <button
                                  key={f}
                                  type="button"
                                  onClick={() => updateSelectedLayer({ font: f })}
                                  className={cn(
                                    'cursor-pointer rounded-lg border px-2 py-1 text-[11px]',
                                    selectedLayer.font === f
                                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 font-semibold text-[var(--accent)]'
                                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)]',
                                  )}
                                >
                                  {t(`studio.layers.fonts.${f}`)}
                                </button>
                              ))}
                            </div>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                              <input
                                type="checkbox"
                                checked={selectedLayer.backdrop}
                                onChange={(e) =>
                                  updateSelectedLayer({ backdrop: e.target.checked })
                                }
                                className="h-3.5 w-3.5 accent-[var(--accent)]"
                              />
                              {t('studio.layers.backdropLabel')}
                            </label>
                          </div>
                        </>
                      )}

                      {(selectedLayer.kind === 'text' || selectedLayer.kind === 'sticker') && (
                        <div className="flex flex-wrap gap-1.5">
                          {STUDIO_COLORS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => updateSelectedLayer({ color: hex })}
                              className={cn(
                                'h-6 w-6 cursor-pointer rounded-full border-2 transition-transform',
                                selectedLayer.color === hex
                                  ? 'scale-110 border-[var(--ink-primary)]'
                                  : 'border-black/15',
                              )}
                              style={{ backgroundColor: hex }}
                              aria-label={hex}
                            />
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <label className="space-y-1">
                          <span className="text-[var(--ink-secondary)]">
                            {t('studio.layers.scale')}
                          </span>
                          <input
                            type="range"
                            min={0.4}
                            max={2.4}
                            step={0.05}
                            value={selectedLayer.scale}
                            onChange={(e) =>
                              updateSelectedLayer({ scale: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent)]"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[var(--ink-secondary)]">
                            {t('studio.layers.rotation')}
                          </span>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={3}
                            value={selectedLayer.rotation}
                            onChange={(e) =>
                              updateSelectedLayer({ rotation: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent)]"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[var(--ink-secondary)]">
                            {t('studio.layers.opacity')}
                          </span>
                          <input
                            type="range"
                            min={0.15}
                            max={1}
                            step={0.05}
                            value={selectedLayer.opacity}
                            onChange={(e) =>
                              updateSelectedLayer({ opacity: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent)]"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 5. PRIVACY BLUR & FREEHAND BRUSH */}
              {activeTab === 'brush' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBrushMode('blur')}
                      className={cn(
                        'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                        brushMode === 'blur'
                          ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                          : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]',
                      )}
                    >
                      <Droplets className="h-3.5 w-3.5" />
                      {t('studio.brush.blurMode')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBrushMode('draw')}
                      className={cn(
                        'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                        brushMode === 'draw'
                          ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                          : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]',
                      )}
                    >
                      <Brush className="h-3.5 w-3.5" />
                      {t('studio.brush.drawMode')}
                    </button>
                  </div>

                  <p className="text-xs text-[var(--ink-secondary)]">
                    {brushMode === 'blur'
                      ? t('studio.brush.blurHint')
                      : t('studio.brush.drawHint')}
                  </p>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[var(--ink-primary)]">
                        {t('studio.brush.sizeLabel')}
                      </span>
                      <span className="font-mono text-[var(--ink-muted)]">
                        {Math.round(brushSize * 100)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.015}
                      max={0.12}
                      step={0.005}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="w-full accent-[var(--accent)]"
                    />
                  </div>

                  {brushMode === 'draw' && (
                    <div className="flex flex-wrap gap-2">
                      {STUDIO_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setBrushColor(hex)}
                          className={cn(
                            'h-7 w-7 cursor-pointer rounded-full border-2 transition-transform',
                            brushColor === hex
                              ? 'scale-110 border-[var(--ink-primary)]'
                              : 'border-black/15',
                          )}
                          style={{ backgroundColor: hex }}
                          aria-label={hex}
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      disabled={strokes.length === 0}
                      onClick={() =>
                        setEdits((prev) => ({
                          ...prev,
                          strokes: (prev.strokes ?? []).slice(0, -1),
                        }))
                      }
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      {t('studio.brush.undoStroke')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={strokes.length === 0}
                      onClick={() => setEdits((prev) => ({ ...prev, strokes: [] }))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('studio.brush.clearAll')}
                    </Button>
                  </div>
                </div>
              )}

              {/* 6. ADMIN-ONLY AI RETOUCH STUDIO */}
              {activeTab === 'ai' && canUseAiStudio && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'background', label: t('studio.ai.modes.background') },
                        { id: 'erase', label: t('studio.ai.modes.erase') },
                        { id: 'enhance', label: t('studio.ai.modes.enhance') },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setAiMode(m.id)
                          if (m.id !== 'erase') setAiMaskStrokes([])
                        }}
                        className={cn(
                          'cursor-pointer rounded-xl border px-2 py-2 text-[11px] font-medium transition-colors',
                          aiMode === m.id
                            ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                            : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]',
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {aiMode === 'erase' && (
                    <div className="space-y-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/50 p-3">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
                        <Eraser className="h-3.5 w-3.5 text-[var(--accent)]" />
                        {t('studio.ai.eraseHint')}
                      </p>
                      <input
                        type="range"
                        min={0.025}
                        max={0.12}
                        step={0.005}
                        value={aiMaskSize}
                        onChange={(e) => setAiMaskSize(Number(e.target.value))}
                        className="w-full accent-[var(--accent)]"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={aiMaskStrokes.length === 0}
                          onClick={() => setAiMaskStrokes((prev) => prev.slice(0, -1))}
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          {t('studio.brush.undoStroke')}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={aiMaskStrokes.length === 0}
                          onClick={() => setAiMaskStrokes([])}
                        >
                          {t('studio.brush.clearAll')}
                        </Button>
                      </div>
                    </div>
                  )}

                  {aiMode === 'background' && (
                    <div className="flex flex-wrap gap-1.5">
                      {AI_BG_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setAiPrompt(p.prompt)}
                          className="cursor-pointer rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/60 px-2.5 py-1 text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent)]"
                        >
                          {t(`studio.ai.bgPresets.${p.id}`)}
                        </button>
                      ))}
                    </div>
                  )}

                  {aiMode === 'enhance' && (
                    <div className="flex flex-wrap gap-1.5">
                      {AI_ENHANCE_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setAiPrompt(p.prompt)}
                          className="cursor-pointer rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/60 px-2.5 py-1 text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent)]"
                        >
                          {t(`studio.ai.enhancePresets.${p.id}`)}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('studio.ai.promptLabel')}</Label>
                    <textarea
                      rows={3}
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder={t(`studio.ai.placeholders.${aiMode}`)}
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  <Button
                    type="button"
                    className="w-full"
                    disabled={aiRunning}
                    onClick={() => void handleRunAiEdit()}
                  >
                    {aiRunning ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Wand2 className="h-4 w-4" />
                    )}
                    {aiRunning ? t('studio.ai.working') : t('studio.ai.applyButton')}
                  </Button>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-soft)] p-3.5">
              <Button variant="outline" onClick={onClose} disabled={processing || aiRunning}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleSave} disabled={processing || aiRunning}>
                <Check className="h-4 w-4" />
                {processing ? t('studio.applying') : t('studio.apply')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
