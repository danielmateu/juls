'use client'

import { ViewTransition, useMemo, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { MorphIcon } from 'morphicons/react'
import { Maximize2 as Maximize2Icon, Minimize2 as Minimize2Icon } from 'lucide'
import {
  ArrowUpRight,
  MapPin,
  Mic,
  Quote,
  Shuffle,
  Sparkles,
} from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { formatMemoryDate } from '@/lib/memories/date-utils'
import { MemoryMoodIcon } from '@/components/memories/memory-icons'
import { MemberAvatar } from '@/components/ui/member-avatar'
import type { MemoryCardItem } from '@/lib/memories/service'
import type { HydratedQuoteItem } from '@/lib/quotes/service'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { RichTextContent } from '@/components/ui/rich-text-content'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type JarFilter = 'all' | 'older' | 'audio' | 'quotes'

type JarEntry =
  | { kind: 'memory'; id: string; memory: MemoryCardItem }
  | { kind: 'quote'; id: string; quote: HydratedQuoteItem }

interface MemoryJarClientProps {
  memories: MemoryCardItem[]
  quotes: HydratedQuoteItem[]
}

function isOlderThanOneYear(isoDate: string): boolean {
  const oneYearAgo = new Date()
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
  return new Date(`${isoDate}T12:00:00Z`).getTime() <= oneYearAgo.getTime()
}

export function MemoryJarClient({ memories, quotes }: MemoryJarClientProps) {
  const { t, locale } = useJuls()
  const [filter, setFilter] = useState<JarFilter>('all')
  const [currentEntry, setCurrentEntry] = useState<JarEntry | null>(null)
  const [shaking, setShaking] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  const pool = useMemo<JarEntry[]>(() => {
    const memEntries: JarEntry[] = memories.map((m) => ({
      kind: 'memory',
      id: `m-${m.id}`,
      memory: m,
    }))
    const quoteEntries: JarEntry[] = quotes.map((q) => ({
      kind: 'quote',
      id: `q-${q.id}`,
      quote: q,
    }))

    switch (filter) {
      case 'older':
        return [
          ...memEntries.filter((e) => e.kind === 'memory' && isOlderThanOneYear(e.memory.happenedAt)),
          ...quoteEntries.filter((e) => e.kind === 'quote' && isOlderThanOneYear(e.quote.saidAt)),
        ]
      case 'audio':
        return [
          ...memEntries.filter((e) => e.kind === 'memory' && e.memory.voiceNotes.length > 0),
          ...quoteEntries.filter((e) => e.kind === 'quote' && Boolean(e.quote.audioUrl)),
        ]
      case 'quotes':
        return quoteEntries
      case 'all':
      default:
        return [...memEntries, ...quoteEntries]
    }
  }, [memories, quotes, filter])

  const totalCount = memories.length + quotes.length

  const pullRandom = () => {
    if (pool.length === 0) return
    setShaking(true)
    setTimeout(() => {
      const candidates =
        pool.length > 1 && currentEntry
          ? pool.filter((item) => item.id !== currentEntry.id)
          : pool
      const picked = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0]
      setCurrentEntry(picked)
      setShaking(false)
    }, 320)
  }

  const renderDrawnCard = (entry: JarEntry, large = false) => {
    if (entry.kind === 'quote') {
      const q = entry.quote
      return (
        <motion.div
          key={entry.id}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.96 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            'cozy-card bg-[var(--bg-warm-tint)]/65 text-center',
            large ? 'mx-auto max-w-2xl p-8 sm:p-12' : 'p-6 sm:p-8',
          )}
        >
          <Badge tone="accent" className="mb-4">
            <Quote className="h-3 w-3" />
            {t('jar.quoteLabel')}
          </Badge>
          <p
            className={cn(
              'font-editorial leading-snug text-[var(--ink-primary)]',
              large ? 'text-2xl sm:text-4xl' : 'text-2xl',
            )}
          >
            «{q.quoteText}»
          </p>
          {q.context && (
            <p className="mt-3 text-sm italic text-[var(--ink-secondary)]">{q.context}</p>
          )}
          {q.audioUrl && (
            <div className="mx-auto mt-4 max-w-md rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3">
              <audio controls src={q.audioUrl} className="h-9 w-full" />
            </div>
          )}
          <div className="mt-5 flex items-center justify-center gap-2">
            <MemberAvatar
              avatarUrl={q.speakerAvatarUrl}
              emoji={q.speakerEmoji}
              name={q.speakerName}
              size="sm"
            />
            <p className="font-handwriting text-2xl text-[var(--ink-primary)]">{q.speakerName}</p>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            {formatMemoryDate(q.saidAt, 'day', locale)}
          </p>
        </motion.div>
      )
    }

    const mem = entry.memory
    const photoUrl = mem.coverPhoto?.url ?? mem.coverPhoto?.thumbUrl

    return (
      <motion.div
        key={entry.id}
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.96 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'cozy-card space-y-5',
          large ? 'mx-auto max-w-3xl p-6 sm:p-10' : 'p-6',
        )}
      >
        {photoUrl ? (
          large ? (
            <div className="overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl}
                alt={mem.title || 'Recuerdo'}
                className="max-h-[52dvh] w-full object-contain"
              />
            </div>
          ) : (
            <ViewTransition name={`memory-cover-${mem.id}`} share="juls-morph" default="none">
              <div className="overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoUrl}
                  alt={mem.title || 'Recuerdo'}
                  className="max-h-[42dvh] w-full object-contain"
                />
              </div>
            </ViewTransition>
          )
        ) : mem.coverVideo?.url ? (
          <div className="overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-black">
            <video
              controls
              playsInline
              preload="metadata"
              poster={mem.coverVideo.thumbUrl ?? undefined}
              src={mem.coverVideo.url}
              className={cn('w-full object-contain', large ? 'max-h-[52dvh]' : 'max-h-[42dvh]')}
            />
          </div>
        ) : null}

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <Badge tone="warm">
              {formatMemoryDate(mem.happenedAt, mem.happenedPrecision, locale)}
            </Badge>
            <span className="inline-flex items-center gap-1">
              <MemoryMoodIcon mood={mem.mood} active size={14} />
              <span>{t(`memories.moods.${mem.mood}`)}</span>
            </span>
            {mem.locationName && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                {mem.locationName}
              </span>
            )}
          </div>

          {mem.title && (
            <h2
              className={cn(
                'font-editorial font-semibold text-[var(--ink-primary)]',
                large ? 'text-3xl' : 'text-2xl',
              )}
            >
              {mem.title}
            </h2>
          )}

          {mem.coverPhoto?.caption && (
            <p className="font-handwriting text-2xl text-[var(--ink-secondary)]">
              {mem.coverPhoto.caption}
            </p>
          )}

          {mem.story && <RichTextContent content={mem.story} />}
        </div>

        {mem.voiceNotes.length > 0 && mem.voiceNotes[0]?.url && (
          <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/55 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
              <Mic className="h-3.5 w-3.5" />
              <span>{mem.voiceNotes[0].caption || t('memories.voiceLabel')}</span>
            </div>
            <audio controls src={mem.voiceNotes[0].url} className="h-9 w-full" />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] pt-4">
          <div className="flex flex-wrap gap-1.5">
            {mem.people.map((p) => (
              <Badge key={p.id} tone="sage">
                <MemberAvatar
                  avatarUrl={p.avatarUrl}
                  emoji={p.avatarEmoji}
                  name={p.displayName}
                  size="xs"
                />
                <span>{p.displayName}</span>
              </Badge>
            ))}
          </div>
          <Link href={`/album/${mem.id}`}>
            <Button variant="outline" size="sm">
              {t('jar.openFullMemory')}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </motion.div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1 text-center">
        <Badge tone="accent">
          <Sparkles className="h-3.5 w-3.5" />
          Juls
        </Badge>
        <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
          {t('jar.title')}
        </h1>
        <p className="mx-auto max-w-xl text-sm text-[var(--ink-secondary)]">{t('jar.subtitle')}</p>
      </div>

      {/* Filter Tabs */}
      {totalCount > 0 && (
        <div className="flex justify-center">
          <Tabs
            value={filter}
            onValueChange={(val) => {
              setFilter(val as JarFilter)
              setCurrentEntry(null)
            }}
          >
            <TabsList className="flex-wrap">
              {(['all', 'older', 'audio', 'quotes'] as const).map((f) => (
                <TabsTrigger key={f} value={f}>
                  {t(`jar.filters.${f}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      )}

      {totalCount === 0 ? (
        <Card className="mx-auto max-w-lg p-10 text-center">
          <h2 className="font-editorial text-2xl font-semibold">{t('jar.emptyTitle')}</h2>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">{t('jar.emptySubtitle')}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/album/new">
              <Button>{t('album.newMemoryCta')}</Button>
            </Link>
            <Link href="/quotes">
              <Button variant="outline">{t('nav.quotes')}</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Interactive Illustrated Cozy Jar */}
          <div className="flex flex-col items-center gap-4">
            <motion.button
              type="button"
              onClick={pullRandom}
              disabled={pool.length === 0 || shaking}
              animate={
                shaking
                  ? { rotate: [0, -10, 10, -8, 8, 0], scale: [1, 1.04, 1] }
                  : { rotate: 0, scale: 1 }
              }
              transition={{ duration: 0.35 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="group relative cursor-pointer focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              aria-label={t('jar.pullButton')}
            >
              <svg
                viewBox="0 0 180 210"
                className="h-44 w-40 drop-shadow-md"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Wooden Jar Lid */}
                <rect x="44" y="16" width="92" height="22" rx="8" fill="#B88A5A" />
                <rect x="52" y="34" width="76" height="10" rx="4" fill="#9A6B4C" />
                {/* Glass Body */}
                <rect
                  x="26"
                  y="44"
                  width="128"
                  height="152"
                  rx="36"
                  fill="var(--bg-surface)"
                  stroke="var(--border-strong)"
                  strokeWidth="4"
                />
                {/* Folded cozy memory slips inside */}
                <rect x="46" y="138" width="44" height="26" rx="6" transform="rotate(-12 46 138)" fill="#F2DFCA" stroke="#D9C0A3" strokeWidth="2" />
                <rect x="86" y="132" width="48" height="28" rx="6" transform="rotate(9 86 132)" fill="#D8E2D2" stroke="#9EB097" strokeWidth="2" />
                <rect x="56" y="106" width="46" height="24" rx="6" transform="rotate(6 56 106)" fill="#F3C9B6" stroke="#C46D4E" strokeWidth="2" />
                <rect x="92" y="104" width="42" height="24" rx="6" transform="rotate(-15 92 104)" fill="#F5DFB0" stroke="#D8A256" strokeWidth="2" />
                <rect x="64" y="80" width="44" height="22" rx="6" transform="rotate(-5 64 80)" fill="#E9D7DF" stroke="#8E5A6B" strokeWidth="2" />
                {/* Glass shine */}
                <path d="M44 68C44 60 50 54 58 54" stroke="white" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
                <path d="M44 82V132" stroke="white" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
              </svg>
            </motion.button>

            {pool.length === 0 ? (
              <p className="text-sm text-[var(--ink-secondary)]">{t('jar.noMatch')}</p>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button size="lg" onClick={pullRandom} disabled={shaking}>
                  <Shuffle className="h-4 w-4" />
                  {currentEntry ? t('jar.pullAnother') : t('jar.pullButton')}
                </Button>
                {currentEntry && (
                  <Button variant="outline" size="lg" onClick={() => setFullscreen(true)}>
                    <MorphIcon
                      icon={fullscreen ? Minimize2Icon : Maximize2Icon}
                      size={16}
                      spring="snappy"
                      reducedMotion="user"
                    />
                    {t('jar.enterSobremesa')}
                  </Button>
                )}
              </div>
            )}

            {!currentEntry && pool.length > 0 && (
              <p className="text-xs text-[var(--ink-muted)]">{t('jar.jarHint')}</p>
            )}
          </div>

          {/* Drawn Memory Card */}
          <div className="mx-auto max-w-2xl">
            <AnimatePresence mode="wait">
              {currentEntry && renderDrawnCard(currentEntry, false)}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Fullscreen Modo Sobremesa Overlay */}
      <AnimatePresence>
        {fullscreen && currentEntry && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="paper-grain fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[var(--bg-canvas)]/98 p-4 backdrop-blur-md sm:p-8"
          >
            <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
              <Badge tone="accent">
                <Sparkles className="h-3.5 w-3.5" />
                {t('jar.title')}
              </Badge>
              <Button variant="outline" size="sm" onClick={() => setFullscreen(false)}>
                <MorphIcon
                  icon={fullscreen ? Minimize2Icon : Maximize2Icon}
                  size={16}
                  spring="snappy"
                  reducedMotion="user"
                />
                {t('jar.exitSobremesa')}
              </Button>
            </div>

            <div className="my-6 flex-1">
              <AnimatePresence mode="wait">{renderDrawnCard(currentEntry, true)}</AnimatePresence>
            </div>

            <div className="flex justify-center pb-2">
              <Button size="lg" onClick={pullRandom} disabled={shaking}>
                <Shuffle className="h-4 w-4" />
                {t('jar.pullAnother')}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
