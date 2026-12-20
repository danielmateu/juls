'use client'

import { useMemo, useState, useTransition } from 'react'
import {
  BookOpenText,
  Film,
  Frame,
  Loader2,
  MapPin,
  Printer,
  Quote,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { toast } from 'sonner'
import { generateYearbookPrologueAction } from '@/app/actions/yearbook'
import { useJuls } from '@/components/providers/juls-providers'
import { VideoRecapModal } from '@/components/yearbook/video-recap-modal'
import {
  formatMemoryDate,
  formatMonthGroupLabel,
  getMonthGroupKey,
} from '@/lib/memories/date-utils'
import type { FamilyProfileRow } from '@/lib/family/context'
import type { MemoryCardItem } from '@/lib/memories/service'
import type { HydratedQuoteItem } from '@/lib/quotes/service'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FamilyEmblemIcon } from '@/components/ui/family-emblem'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { RichTextContent } from '@/components/ui/rich-text-content'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type YearbookPhotoFit = 'contain' | 'top' | 'center'

interface YearbookClientProps {
  familyName: string
  familySubtitle: string
  familyLogoUrl?: string | null
  familyLogoEmoji?: string
  memories: MemoryCardItem[]
  quotes: HydratedQuoteItem[]
  profiles?: FamilyProfileRow[]
  availableYears: number[]
  geminiConfigured: boolean
}

export function YearbookClient({
  familyName,
  familySubtitle,
  familyLogoUrl,
  familyLogoEmoji,
  memories,
  quotes,
  profiles = [],
  availableYears,
  geminiConfigured,
}: YearbookClientProps) {
  const { t, locale } = useJuls()
  const currentYear = new Date().getFullYear()
  const yearOptions = availableYears.length > 0 ? availableYears : [currentYear]

  const [selectedYear, setSelectedYear] = useState<number>(yearOptions[0] ?? currentYear)
  const [onlyPinned, setOnlyPinned] = useState(false)
  const [globalPhotoFit, setGlobalPhotoFit] = useState<YearbookPhotoFit>('contain')
  const [cardPhotoFits, setCardPhotoFits] = useState<Record<string, YearbookPhotoFit>>({})
  const [recapOpen, setRecapOpen] = useState(false)
  const [prologue, setPrologue] = useState('')
  const [isPending, startTransition] = useTransition()

  const cycleCardPhotoFit = (memoryId: string) => {
    const order: YearbookPhotoFit[] = ['contain', 'top', 'center']
    const current = cardPhotoFits[memoryId] ?? globalPhotoFit
    const next = order[(order.indexOf(current) + 1) % order.length]
    setCardPhotoFits((prev) => ({ ...prev, [memoryId]: next }))
  }

  const yearMemories = useMemo(() => {
    const prefix = String(selectedYear)
    return memories
      .filter((m) => m.happenedAt.startsWith(prefix))
      .filter((m) => (!onlyPinned ? true : m.isPinned))
      .slice()
      .reverse() // Chronological order (Jan -> Dec) reads like a real book!
  }, [memories, selectedYear, onlyPinned])

  const yearQuotes = useMemo(() => {
    const prefix = String(selectedYear)
    return quotes
      .filter((q) => q.saidAt.startsWith(prefix))
      .slice()
      .reverse()
  }, [quotes, selectedYear])

  const groupedChapters = useMemo(() => {
    const map = new Map<string, MemoryCardItem[]>()
    for (const mem of yearMemories) {
      const key = getMonthGroupKey(mem.happenedAt)
      const list = map.get(key) ?? []
      list.push(mem)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [yearMemories])

  const totalPhotos = useMemo(
    () => yearMemories.reduce((acc, m) => acc + m.photoCount, 0),
    [yearMemories],
  )

  const handleGeneratePrologue = () => {
    if (!geminiConfigured) {
      toast.info(t('memories.geminiNotConfigured'))
      return
    }
    startTransition(async () => {
      const res = await generateYearbookPrologueAction({ year: selectedYear, locale })
      if (!res.ok) {
        if (!res.configured) {
          toast.info(t('memories.geminiNotConfigured'))
        } else {
          toast.error(res.error)
        }
        return
      }
      setPrologue(res.prologue)
      toast.success(t('yearbook.prologueReadyToast'))
    })
  }

  return (
    <div className="space-y-8">
      {/* Screen-only Toolbar */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-editorial flex items-center gap-2 text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
            <BookOpenText className="h-7 w-7 text-[var(--accent)]" />
            {t('yearbook.title')}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--ink-secondary)]">{t('yearbook.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={String(selectedYear)}
            onValueChange={(val) => setSelectedYear(Number(val))}
          >
            <SelectTrigger
              aria-label={t('yearbook.selectYear')}
              className="w-[110px] rounded-full px-4 font-semibold"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant={onlyPinned ? 'secondary' : 'outline'}
            onClick={() => setOnlyPinned((prev) => !prev)}
          >
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            {onlyPinned ? t('yearbook.onlyPinned') : t('yearbook.allMemories')}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setGlobalPhotoFit((prev) =>
                prev === 'contain' ? 'top' : prev === 'top' ? 'center' : 'contain',
              )
            }
          >
            <Frame className="h-4 w-4 text-[var(--accent)]" />
            {t(`yearbook.photoFit.${globalPhotoFit}`)}
          </Button>

          <Button
            type="button"
            variant="secondary"
            disabled={memories.every((m) => !m.coverPhoto)}
            onClick={() => setRecapOpen(true)}
          >
            <Film className="h-4 w-4 text-[var(--accent)]" />
            {t('yearbook.recap.openButton')}
          </Button>

          <Button type="button" size="lg" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            {t('yearbook.printButton')}
          </Button>
        </div>
      </div>

      {/* Editorial Cover Card */}
      <Card className="print-avoid-break relative p-8 text-center sm:p-14">
        {familyLogoUrl ? (
          <div className="mx-auto mb-4 h-16 w-16 overflow-hidden rounded-2xl border border-[var(--border-soft)] shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={familyLogoUrl} alt={familyName} className="h-full w-full object-cover" />
          </div>
        ) : familyLogoEmoji ? (
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-foreground)] shadow-xs">
            <FamilyEmblemIcon value={familyLogoEmoji} size={26} />
          </div>
        ) : null}
        <Badge tone="accent" className="mb-4">
          {t('yearbook.coverEdition', { year: selectedYear })}
        </Badge>
        <p className="font-editorial text-6xl font-semibold tracking-tight text-[var(--accent)] sm:text-7xl">
          {selectedYear}
        </p>
        <h2 className="font-editorial mt-3 text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
          {familyName}
        </h2>
        {familySubtitle && (
          <p className="font-handwriting mt-2 text-2xl text-[var(--ink-secondary)]">
            {familySubtitle}
          </p>
        )}
        <p className="mt-5 text-xs uppercase tracking-widest text-[var(--ink-muted)]">
          {t('yearbook.statsSummary', {
            memories: yearMemories.length,
            photos: totalPhotos,
            quotes: yearQuotes.length,
          })}
        </p>

        {/* Editable / AI-Drafted Prologue */}
        <div className="mx-auto mt-8 max-w-2xl space-y-3 border-t border-[var(--border-soft)] pt-6 text-left">
          <div className="no-print flex flex-wrap items-center justify-between gap-2">
            <span className="font-editorial text-base font-semibold text-[var(--ink-primary)]">
              {t('yearbook.prologueTitle')}
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isPending || (yearMemories.length === 0 && yearQuotes.length === 0)}
              onClick={handleGeneratePrologue}
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              )}
              {isPending ? t('yearbook.generatingPrologue') : t('yearbook.generatePrologue')}
            </Button>
          </div>

          <textarea
            rows={4}
            value={prologue}
            onChange={(e) => setPrologue(e.target.value)}
            placeholder={t('yearbook.prologuePlaceholder')}
            className="no-print w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-4 text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          {prologue.trim() && (
            <div className="hidden whitespace-pre-line font-editorial text-base leading-relaxed text-[var(--ink-primary)] print:block">
              {prologue}
            </div>
          )}
        </div>
      </Card>

      {/* Empty Year State */}
      {yearMemories.length === 0 && yearQuotes.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--ink-secondary)]">
          {t('yearbook.emptyYear', { year: selectedYear })}
        </Card>
      ) : (
        <div className="space-y-12">
          {/* Monthly Chapters */}
          {groupedChapters.map(([groupKey, items]) => (
            <section key={groupKey} className="space-y-5">
              <div className="flex items-center gap-4">
                <h3 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
                  {formatMonthGroupLabel(groupKey, locale)}
                </h3>
                <div className="h-px flex-1 bg-[var(--border-soft)]" />
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {items.map((mem) => {
                  const photoUrl = mem.coverPhoto?.url ?? mem.coverPhoto?.thumbUrl ?? mem.coverVideo?.thumbUrl
                  const photoFit = cardPhotoFits[mem.id] ?? globalPhotoFit
                  return (
                    <article
                      key={mem.id}
                      className="cozy-card print-avoid-break flex flex-col overflow-hidden p-5"
                    >
                      {photoUrl && (
                        <div className="group relative mb-3.5 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/75">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photoUrl}
                            alt={mem.title || 'Recuerdo'}
                            className={
                              photoFit === 'contain'
                                ? 'mx-auto max-h-[380px] w-full object-contain'
                                : photoFit === 'top'
                                  ? 'aspect-[4/3] w-full object-cover object-[50%_18%]'
                                  : 'aspect-[4/3] w-full object-cover object-center'
                            }
                          />
                          <button
                            type="button"
                            onClick={() => cycleCardPhotoFit(mem.id)}
                            title={t('yearbook.photoFit.cycleTooltip')}
                            className="no-print absolute right-2 top-2 inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-white opacity-85 backdrop-blur-xs transition-opacity hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Frame className="h-3 w-3" />
                            {t(`yearbook.photoFit.${photoFit}`)}
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span>{formatMemoryDate(mem.happenedAt, mem.happenedPrecision, locale)}</span>
                        {mem.locationName && (
                          <span className="inline-flex items-center gap-1">
                            · <MapPin className="h-3 w-3" /> {mem.locationName}
                          </span>
                        )}
                      </div>

                      {mem.title && (
                        <h4 className="font-editorial mt-1.5 text-xl font-semibold text-[var(--ink-primary)]">
                          {mem.title}
                        </h4>
                      )}

                      {mem.coverPhoto?.caption && (
                        <p className="font-handwriting mt-1 text-xl text-[var(--ink-secondary)]">
                          {mem.coverPhoto.caption}
                        </p>
                      )}

                      {mem.story && <RichTextContent content={mem.story} className="mt-2 text-sm" />}

                      {mem.people.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-soft)]/70 pt-2 text-xs text-[var(--ink-muted)]">
                          {mem.people.map((p) => (
                            <span key={p.id} className="inline-flex items-center gap-1">
                              <MemberAvatar
                                avatarUrl={p.avatarUrl}
                                emoji={p.avatarEmoji}
                                name={p.displayName}
                                size="xs"
                              />
                              <span>{p.displayName}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </section>
          ))}

          {/* Quotes Literary Appendix */}
          {yearQuotes.length > 0 && (
            <section className="print-page-break space-y-5">
              <div className="flex items-center gap-4">
                <h3 className="font-editorial flex items-center gap-2 text-2xl font-semibold text-[var(--ink-primary)]">
                  <Quote className="h-5 w-5 text-[var(--accent)]" />
                  {t('yearbook.quotesAppendixTitle', { year: selectedYear })}
                </h3>
                <div className="h-px flex-1 bg-[var(--border-soft)]" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {yearQuotes.map((q) => (
                  <blockquote
                    key={q.id}
                    className="cozy-card print-avoid-break bg-[var(--bg-warm-tint)]/45 p-5"
                  >
                    <p className="font-editorial text-lg leading-snug text-[var(--ink-primary)]">
                      «{q.quoteText}»
                    </p>
                    {q.context && (
                      <p className="mt-1.5 text-xs italic text-[var(--ink-secondary)]">
                        {q.context}
                      </p>
                    )}
                    <footer className="mt-3 flex items-center gap-2 text-[var(--ink-primary)]">
                      <MemberAvatar
                        avatarUrl={q.speakerAvatarUrl}
                        emoji={q.speakerEmoji}
                        name={q.speakerName}
                        size="sm"
                      />
                      <span className="font-handwriting text-xl">{q.speakerName}</span>
                      <span className="font-sans text-xs text-[var(--ink-muted)]">
                        · {formatMemoryDate(q.saidAt, 'day', locale)}
                      </span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <VideoRecapModal
        open={recapOpen}
        onClose={() => setRecapOpen(false)}
        familyName={familyName}
        familySubtitle={familySubtitle}
        memories={memories}
        profiles={profiles}
        availableYears={yearOptions}
        defaultYear={selectedYear}
      />
    </div>
  )
}
