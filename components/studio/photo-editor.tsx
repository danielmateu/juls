'use client'

import { useMemo, useState } from 'react'
import {
  Check,
  Crop,
  FlipHorizontal2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useJuls } from '@/components/providers/juls-providers'
import {
  DEFAULT_PHOTO_EDITS,
  PHOTO_FILTER_IDS,
  computeVisualParams,
  renderEditedPhoto,
  type AspectPreset,
  type PhotoAdjustments,
  type PhotoEditState,
  type PhotoFilterId,
  type ProcessedPhotoResult,
} from '@/lib/media/image-processor'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PhotoEditorProps {
  originalUrl: string
  initialEdits: PhotoEditState
  onClose: () => void
  onApply: (edits: PhotoEditState, processed: ProcessedPhotoResult) => void
}

const ASPECT_OPTIONS: { id: AspectPreset; labelKey: string; cssAspect?: string }[] = [
  { id: 'original', labelKey: 'studio.aspectOriginal' },
  { id: '1:1', labelKey: 'studio.aspectSquare', cssAspect: '1 / 1' },
  { id: '4:5', labelKey: 'studio.aspectPortrait', cssAspect: '4 / 5' },
  { id: '16:9', labelKey: 'studio.aspectLandscape', cssAspect: '16 / 9' },
]

const SLIDER_CONFIG: { key: keyof PhotoAdjustments; min: number; max: number }[] = [
  { key: 'brightness', min: -30, max: 30 },
  { key: 'contrast', min: -30, max: 30 },
  { key: 'warmth', min: -30, max: 40 },
  { key: 'saturation', min: -50, max: 40 },
  { key: 'vignette', min: 0, max: 60 },
  { key: 'grain', min: 0, max: 40 },
]

export function PhotoEditor({ originalUrl, initialEdits, onClose, onApply }: PhotoEditorProps) {
  const { t } = useJuls()
  const [edits, setEdits] = useState<PhotoEditState>(initialEdits)
  const [activeTab, setActiveTab] = useState<'filters' | 'adjust' | 'crop'>('filters')
  const [processing, setProcessing] = useState(false)

  const visual = useMemo(
    () => computeVisualParams(edits.filterId, edits.adjustments),
    [edits.filterId, edits.adjustments],
  )

  const aspectCss = ASPECT_OPTIONS.find((a) => a.id === edits.aspect)?.cssAspect

  const handleRotate = () => {
    setEdits((prev) => ({
      ...prev,
      rotation: (((prev.rotation + 90) % 360) as 0 | 90 | 180 | 270),
    }))
  }

  const handleReset = () => {
    setEdits({ ...DEFAULT_PHOTO_EDITS, adjustments: { ...DEFAULT_PHOTO_EDITS.adjustments } })
  }

  const handleSave = async () => {
    setProcessing(true)
    try {
      const processed = await renderEditedPhoto(originalUrl, edits)
      onApply(edits, processed)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo procesar la foto.')
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t('studio.title')}
    >
      <div className="cozy-card flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden p-0">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-soft)] px-5 py-3.5">
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[var(--ink-primary)]">
              {t('studio.title')}
            </h2>
            <p className="hidden text-xs text-[var(--ink-secondary)] sm:block">
              {t('studio.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleReset} disabled={processing}>
              <RotateCcw className="h-3.5 w-3.5" />
              {t('studio.reset')}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 overflow-y-auto md:grid-cols-12">
          {/* Live Preview Stage */}
          <div className="flex items-center justify-center bg-[var(--bg-surface-muted)]/70 p-4 sm:p-6 md:col-span-7">
            <div
              className="relative flex max-h-[44dvh] w-full max-w-md items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[#1A1512] shadow-md md:max-h-[60dvh]"
              style={aspectCss ? { aspectRatio: aspectCss } : undefined}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={originalUrl}
                alt="Preview"
                className={cn(
                  'max-h-[44dvh] w-full transition-transform duration-200 md:max-h-[60dvh]',
                  aspectCss ? 'h-full object-cover' : 'object-contain',
                )}
                style={{
                  filter: visual.cssFilter,
                  transform: `rotate(${edits.rotation}deg) scaleX(${edits.flipX ? -1 : 1})`,
                }}
              />

              {/* Warmth Glaze Preview */}
              {visual.warmth !== 0 && (
                <div
                  className="pointer-events-none absolute inset-0 mix-blend-soft-light"
                  style={{
                    backgroundColor:
                      visual.warmth > 0
                        ? `rgba(235, 162, 82, ${Math.min(0.35, Math.abs(visual.warmth) / 120)})`
                        : `rgba(110, 165, 225, ${Math.min(0.35, Math.abs(visual.warmth) / 120)})`,
                  }}
                />
              )}

              {/* Vignette Preview */}
              {visual.vignette > 0 && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(circle, rgba(0,0,0,0) 44%, rgba(24,16,10,${Math.min(0.62, visual.vignette / 100)}) 100%)`,
                  }}
                />
              )}

              {/* Subtle Grain Indicator */}
              {visual.grain > 0 && (
                <div
                  className="paper-grain pointer-events-none absolute inset-0 mix-blend-overlay"
                  style={{ opacity: Math.min(0.55, visual.grain / 70) }}
                />
              )}
            </div>
          </div>

          {/* Controls Panel */}
          <div className="flex flex-col border-t border-[var(--border-soft)] bg-[var(--bg-surface)] md:col-span-5 md:border-l md:border-t-0">
            {/* Tabs */}
            <div className="grid grid-cols-3 border-b border-[var(--border-soft)] p-1.5">
              {(
                [
                  { id: 'filters', label: t('studio.tabFilters'), icon: Sparkles },
                  { id: 'adjust', label: t('studio.tabAdjust'), icon: SlidersHorizontal },
                  { id: 'crop', label: t('studio.tabCrop'), icon: Crop },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors',
                    activeTab === id
                      ? 'bg-[var(--bg-warm-tint)] text-[var(--accent)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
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
                            src={originalUrl}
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

              {activeTab === 'adjust' && (
                <div className="space-y-4">
                  {SLIDER_CONFIG.map(({ key, min, max }) => {
                    const val = edits.adjustments[key]
                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[var(--ink-primary)]">
                            {t(`studio.sliders.${key}`)}
                          </span>
                          <span className="font-mono text-[var(--ink-secondary)]">
                            {val > 0 ? `+${val}` : val}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          value={val}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              adjustments: {
                                ...prev.adjustments,
                                [key]: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-full cursor-pointer accent-[var(--accent)]"
                        />
                      </div>
                    )
                  })}
                </div>
              )}

              {activeTab === 'crop' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-2">
                    {ASPECT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEdits((prev) => ({ ...prev, aspect: opt.id }))}
                        className={cn(
                          'cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors',
                          edits.aspect === opt.id
                            ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]'
                            : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
                        )}
                      >
                        {t(opt.labelKey)}
                      </button>
                    ))}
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
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-soft)] p-4">
              <Button type="button" variant="outline" onClick={onClose} disabled={processing}>
                {t('common.cancel')}
              </Button>
              <Button type="button" onClick={handleSave} disabled={processing}>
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
