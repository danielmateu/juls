'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Film, Loader2, Music, Play, Sparkles, X } from 'lucide-react'
import { toast } from 'sonner'
import { useJuls } from '@/components/providers/juls-providers'
import { useFamilyMusic } from '@/components/music/family-music-context'
import { MemoryMoodIcon } from '@/components/memories/memory-icons'
import {
  RECAP_SLIDE_SECONDS,
  filterMemoriesForRecap,
  renderFamilyRecapVideo,
  type RecapFormat,
  type RecapPace,
  type RecapScope,
  type RenderedRecapResult,
} from '@/lib/media/video-recap'
import {
  MEMORY_MOODS,
  formatMemoryDate,
  formatMonthGroupLabel,
  type MemoryMood,
} from '@/lib/memories/date-utils'
import type { FamilyProfileRow } from '@/lib/family/context'
import type { MemoryCardItem } from '@/lib/memories/service'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/input'
import { MemberAvatar } from '@/components/ui/member-avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

interface VideoRecapModalProps {
  open: boolean
  onClose: () => void
  familyName: string
  familySubtitle: string
  memories: MemoryCardItem[]
  profiles: FamilyProfileRow[]
  availableYears: number[]
  defaultYear: number
}

export function VideoRecapModal({
  open,
  onClose,
  familyName,
  familySubtitle,
  memories,
  profiles,
  availableYears,
  defaultYear,
}: VideoRecapModalProps) {
  const { t, locale } = useJuls()
  const music = useFamilyMusic()

  const latestPhotoMem = useMemo(
    () => memories.find((m) => Boolean(m.coverPhoto)) ?? null,
    [memories],
  )

  const [scope, setScope] = useState<RecapScope>('month')
  const [year, setYear] = useState<number>(defaultYear)
  const [month, setMonth] = useState<number>(() =>
    latestPhotoMem ? Number(latestPhotoMem.happenedAt.slice(5, 7)) || 1 : new Date().getMonth() + 1,
  )
  const [weekEndIso, setWeekEndIso] = useState<string>(
    () => latestPhotoMem?.happenedAt ?? new Date().toISOString().slice(0, 10),
  )
  const [mood, setMood] = useState<MemoryMood>('celebration')
  const [personId, setPersonId] = useState<string>(() => profiles[0]?.id ?? '')
  const [format, setFormat] = useState<RecapFormat>('square')
  const [pace, setPace] = useState<RecapPace>('gentle')
  const [trackId, setTrackId] = useState<string>(
    () => music?.tracks[0]?.id ?? 'builtin:sunday-piano',
  )

  const [rendering, setRendering] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<RenderedRecapResult | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url)
    }
  }, [result])

  const matchedMemories = useMemo(
    () =>
      filterMemoriesForRecap(memories, {
        scope,
        year,
        month,
        weekEndIso,
        mood,
        personId,
      }).slice(0, 30),
    [memories, scope, year, month, weekEndIso, mood, personId],
  )

  const estimatedSeconds = useMemo(() => {
    if (matchedMemories.length === 0) return 0
    return Math.round(3.8 + matchedMemories.length * RECAP_SLIDE_SECONDS[pace])
  }, [matchedMemories.length, pace])

  const recapSubtitle = useMemo(() => {
    if (scope === 'year') return `${t('yearbook.recap.scopes.year')} · ${year}`
    if (scope === 'month') {
      return formatMonthGroupLabel(`${year}-${String(month).padStart(2, '0')}`, locale)
    }
    if (scope === 'week') {
      return `${t('yearbook.recap.scopes.week')} · ${formatMemoryDate(weekEndIso, 'day', locale)}`
    }
    if (scope === 'mood') return t(`memories.moods.${mood}`)
    const person = profiles.find((p) => p.id === personId)
    return person ? person.display_name : familySubtitle
  }, [scope, year, month, weekEndIso, mood, personId, profiles, locale, t, familySubtitle])

  if (!open) return null

  const handleClose = () => {
    if (rendering) {
      abortRef.current?.abort()
      setRendering(false)
    }
    onClose()
  }

  const handleGenerate = async () => {
    if (matchedMemories.length === 0) {
      toast.info(t('yearbook.recap.noPhotosMatch'))
      return
    }

    if (result?.url) {
      URL.revokeObjectURL(result.url)
      setResult(null)
    }

    const controller = new AbortController()
    abortRef.current = controller
    setRendering(true)
    setProgress(2)

    try {
      const slides = matchedMemories
        .filter((m) => Boolean(m.coverPhoto))
        .map((m) => ({
          mediaId: m.coverPhoto!.id,
          dateLabel: formatMemoryDate(m.happenedAt, m.happenedPrecision, locale),
          title: m.title,
          caption: m.coverPhoto?.caption ?? '',
          locationName: m.locationName,
        }))

      const rendered = await renderFamilyRecapVideo({
        slides,
        familyName,
        subtitle: recapSubtitle,
        closingLine: familySubtitle || t('yearbook.recap.defaultClosing'),
        format,
        pace,
        trackId: trackId === 'none' ? null : trackId,
        previewCanvas: canvasRef.current,
        signal: controller.signal,
        onProgress: setProgress,
      })

      setResult(rendered)
      toast.success(t('yearbook.recap.readyToast'))
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED') {
        return
      }
      toast.error(err instanceof Error ? err.message : 'No se pudo generar el vídeo.')
    } finally {
      setRendering(false)
    }
  }

  const monthNames = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1
    return {
      value: m,
      label: formatMonthGroupLabel(`${year}-${String(m).padStart(2, '0')}`, locale).split(' ')[0],
    }
  })

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t('yearbook.recap.title')}
    >
      <div className="cozy-card flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden p-0">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-soft)] px-5 py-3.5">
          <div>
            <h2 className="font-editorial flex items-center gap-2 text-xl font-semibold text-[var(--ink-primary)]">
              <Film className="h-5 w-5 text-[var(--accent)]" />
              {t('yearbook.recap.title')}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">{t('yearbook.recap.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]"
            aria-label={t('common.close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 overflow-y-auto md:grid-cols-12">
          {/* Left: Configuration */}
          <div className="space-y-4 p-5 md:col-span-6">
            <div className="space-y-1.5">
              <Label className="text-xs">{t('yearbook.recap.scopeLabel')}</Label>
              <Tabs value={scope} onValueChange={(v) => setScope(v as RecapScope)}>
                <TabsList className="h-auto w-full flex-wrap justify-start">
                  {(['week', 'month', 'year', 'mood', 'person'] as const).map((s) => (
                    <TabsTrigger key={s} value={s}>
                      {t(`yearbook.recap.scopes.${s}`)}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            {/* Scope-specific controls */}
            {scope === 'week' && (
              <div className="space-y-1.5">
                <Label className="text-xs">{t('yearbook.recap.weekEndLabel')}</Label>
                <input
                  type="date"
                  value={weekEndIso}
                  onChange={(e) => setWeekEndIso(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
                />
              </div>
            )}

            {(scope === 'month' || scope === 'year') && (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('yearbook.selectYear')}</Label>
                  <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableYears.map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {scope === 'month' && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('yearbook.recap.monthLabel')}</Label>
                    <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                      <SelectTrigger className="h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {monthNames.map((m) => (
                          <SelectItem key={m.value} value={String(m.value)}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}

            {scope === 'mood' && (
              <div className="flex flex-wrap gap-1.5">
                {MEMORY_MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                      mood === m
                        ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]',
                    )}
                  >
                    <MemoryMoodIcon mood={m} active={mood === m} size={14} />
                    <span>{t(`memories.moods.${m}`)}</span>
                  </button>
                ))}
              </div>
            )}

            {scope === 'person' && (
              <div className="flex flex-wrap gap-1.5">
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPersonId(p.id)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                      personId === p.id
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)]',
                    )}
                  >
                    <MemberAvatar
                      avatarUrl={p.avatar_url}
                      emoji={p.avatar_emoji}
                      name={p.display_name}
                      size="xs"
                    />
                    <span>{p.display_name}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Format & Pace */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <Label className="text-xs">{t('yearbook.recap.formatLabel')}</Label>
                <Select value={format} onValueChange={(v) => setFormat(v as RecapFormat)}>
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="square">{t('yearbook.recap.formats.square')}</SelectItem>
                    <SelectItem value="landscape">
                      {t('yearbook.recap.formats.landscape')}
                    </SelectItem>
                    <SelectItem value="portrait">{t('yearbook.recap.formats.portrait')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('yearbook.recap.paceLabel')}</Label>
                <Select value={pace} onValueChange={(v) => setPace(v as RecapPace)}>
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gentle">{t('yearbook.recap.paces.gentle')}</SelectItem>
                    <SelectItem value="dynamic">{t('yearbook.recap.paces.dynamic')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Soundtrack selector */}
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-xs">
                <Music className="h-3.5 w-3.5 text-[var(--accent)]" />
                {t('yearbook.recap.musicLabel')}
              </Label>
              <Select value={trackId} onValueChange={setTrackId}>
                <SelectTrigger className="h-10 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('yearbook.recap.noMusic')}</SelectItem>
                  {(music?.tracks ?? []).map((tr) => (
                    <SelectItem key={tr.id} value={tr.id}>
                      {tr.title} · {tr.artist}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Summary badge + Generate button */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/55 p-3.5">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  {t('yearbook.recap.matchSummary', {
                    count: matchedMemories.length,
                    seconds: estimatedSeconds,
                  })}
                </p>
                <p className="text-[11px] text-[var(--ink-secondary)]">{recapSubtitle}</p>
              </div>
              <Button
                type="button"
                disabled={rendering || matchedMemories.length === 0}
                onClick={() => void handleGenerate()}
              >
                {rendering ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {rendering
                  ? t('yearbook.recap.generating', { progress })
                  : t('yearbook.recap.generateButton')}
              </Button>
            </div>
          </div>

          {/* Right: Live Preview Canvas & Rendered Video */}
          <div className="flex flex-col items-center justify-center gap-4 border-t border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/55 p-5 md:col-span-6 md:border-l md:border-t-0">
            {result ? (
              <div className="w-full space-y-3">
                <video
                  controls
                  autoPlay
                  playsInline
                  src={result.url}
                  className="mx-auto max-h-[46dvh] w-full rounded-2xl border border-[var(--border-soft)] bg-black object-contain shadow-md"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="sage">
                    {result.durationSeconds}s · {(result.blob.size / (1024 * 1024)).toFixed(1)} MB
                  </Badge>
                  <a
                    href={result.url}
                    download={`juls-resumen-${scope}-${year}.${result.extension}`}
                  >
                    <Button type="button" size="sm">
                      <Download className="h-4 w-4" />
                      {t('yearbook.recap.downloadButton')}
                    </Button>
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex w-full flex-col items-center justify-center gap-3">
                <canvas
                  ref={canvasRef}
                  className={cn(
                    'max-h-[42dvh] max-w-full rounded-2xl border border-[var(--border-soft)] bg-[#FAF6F0] object-contain shadow-sm',
                    rendering ? 'block' : 'hidden',
                  )}
                />

                {!rendering && (
                  <div className="flex aspect-square w-full max-w-[260px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/80 p-6 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-warm-tint)] text-[var(--accent)]">
                      <Play className="ml-0.5 h-5 w-5" />
                    </span>
                    <p className="font-editorial text-base font-semibold text-[var(--ink-primary)]">
                      {t('yearbook.recap.previewTitle')}
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {t('yearbook.recap.previewHint')}
                    </p>
                  </div>
                )}

                {rendering && (
                  <div className="w-full max-w-xs space-y-1.5">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-soft)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all duration-150"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-center text-xs text-[var(--ink-secondary)]">
                      {t('yearbook.recap.generating', { progress })}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
