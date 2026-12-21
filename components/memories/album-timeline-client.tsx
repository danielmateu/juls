'use client'

import { ViewTransition, useMemo, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import {
  Cake,
  Camera,
  Check,
  Film,
  Heart,
  Hourglass,
  Lock,
  MapPin,
  MessageSquareText,
  Mic,
  Pin,
  Play,
  Plus,
  Quote,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { formatMediaDuration } from '@/lib/media/video-processor'
import {
  formatMemoryDate,
  formatMonthGroupLabel,
  formatShortDayMonth,
  getCurrentAge,
  getMonthGroupKey,
  getUpcomingBirthday,
  isOnThisDay,
} from '@/lib/memories/date-utils'
import { MemoryMoodIcon } from '@/components/memories/memory-icons'
import type { MemoryCardItem } from '@/lib/memories/service'
import { richTextToPlainText } from '@/lib/rich-text'
import type { FamilyProfileRow } from '@/lib/family/context'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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

interface AlbumTimelineClientProps {
  familyName: string
  familySubtitle?: string
  memories: MemoryCardItem[]
  profiles: FamilyProfileRow[]
  availableYears: number[]
  canCreate?: boolean
}

export function AlbumTimelineClient({
  familyName,
  familySubtitle,
  memories,
  profiles,
  availableYears,
  canCreate = true,
}: AlbumTimelineClientProps) {
  const { t, locale } = useJuls()

  const [query, setQuery] = useState('')
  const [selectedProfileIds, setSelectedProfileIds] = useState<string[]>([])
  const [profileMatchMode, setProfileMatchMode] = useState<'any' | 'all'>('any')
  const [selectedYear, setSelectedYear] = useState<string>('')
  const [mediaFilter, setMediaFilter] = useState<'all' | 'photo' | 'video' | 'audio'>('all')
  const [onlyPinned, setOnlyPinned] = useState(false)

  const onThisDayMemories = useMemo(
    () => memories.filter((m) => isOnThisDay(m.happenedAt)),
    [memories],
  )

  const upcomingBirthdays = useMemo(() => {
    const now = new Date()
    return profiles
      .filter((p) => !p.is_memorial && Boolean(p.birth_date))
      .map((profile) => {
        const info = getUpcomingBirthday(profile.birth_date, now, 30)
        return info ? { profile, ...info } : null
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 3)
  }, [profiles])

  const hasPinnedMemories = useMemo(() => memories.some((m) => m.isPinned), [memories])

  const toggleProfile = (profileId: string) => {
    setSelectedProfileIds((prev) =>
      prev.includes(profileId) ? prev.filter((id) => id !== profileId) : [...prev, profileId],
    )
  }

  const clearFilters = () => {
    setQuery('')
    setSelectedProfileIds([])
    setProfileMatchMode('any')
    setSelectedYear('')
    setMediaFilter('all')
    setOnlyPinned(false)
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return memories.filter((m) => {
      if (selectedYear && !m.happenedAt.startsWith(selectedYear)) return false
      if (onlyPinned && !m.isPinned) return false
      if (selectedProfileIds.length > 0) {
        const personIds = new Set<string>(m.people.map((p) => p.id))
        if (m.authorProfileId) personIds.add(m.authorProfileId)
        const hit =
          profileMatchMode === 'all' && selectedProfileIds.length > 1
            ? selectedProfileIds.every((id) => personIds.has(id))
            : selectedProfileIds.some((id) => personIds.has(id))
        if (!hit) return false
      }
      if (mediaFilter === 'photo' && m.photoCount === 0) return false
      if (mediaFilter === 'video' && m.videoCount === 0) return false
      if (mediaFilter === 'audio' && m.voiceNotes.length === 0) return false
      if (q) {
        const text = `${m.title} ${richTextToPlainText(m.story)} ${m.locationName} ${m.authorName} ${m.transcriptAggregate}`.toLowerCase()
        if (!text.includes(q)) return false
      }
      return true
    })
  }, [memories, query, selectedProfileIds, profileMatchMode, selectedYear, mediaFilter, onlyPinned])

  const grouped = useMemo(() => {
    const map = new Map<string, MemoryCardItem[]>()
    for (const item of filtered) {
      const key = getMonthGroupKey(item.happenedAt)
      const list = map.get(key) ?? []
      list.push(item)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [filtered])

  const focusedProfile = useMemo(() => {
    if (selectedProfileIds.length !== 1) return null
    const targetId = selectedProfileIds[0]
    const profile = profiles.find((p) => p.id === targetId)
    if (!profile) return null

    let totalMemories = 0
    let totalPhotos = 0
    for (const m of memories) {
      if (m.authorProfileId === targetId || m.people.some((p) => p.id === targetId)) {
        totalMemories += 1
        totalPhotos += m.photoCount
      }
    }

    const age = !profile.is_memorial ? getCurrentAge(profile.birth_date) : null

    return {
      profile,
      totalMemories,
      totalPhotos,
      age,
    }
  }, [selectedProfileIds, profiles, memories])

  const hasActiveFilters = Boolean(
    query.trim() || selectedProfileIds.length > 0 || selectedYear || mediaFilter !== 'all' || onlyPinned,
  )

  const mediaOptions = [
    { value: 'all' as const, label: t('album.allTypes'), icon: null },
    { value: 'photo' as const, label: t('album.onlyPhotos'), icon: Camera },
    { value: 'video' as const, label: t('album.onlyVideos'), icon: Film },
    { value: 'audio' as const, label: t('album.onlyAudio'), icon: Mic },
  ]

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
            {t('album.welcome', { family: familyName })}
          </h1>
          {familySubtitle && (
            <p className="font-handwriting text-2xl text-[var(--ink-secondary)]">
              {familySubtitle}
            </p>
          )}
          {(memories.length > 0 || profiles.length > 0) && (
            <p className="flex flex-wrap items-center gap-2 pt-0.5 text-xs font-medium text-[var(--ink-muted)]">
              {memories.length > 0 && (
                <span>
                  {memories.length === 1
                    ? t('album.memoriesCountOne')
                    : t('album.memoriesCount', { count: memories.length })}
                </span>
              )}
              {memories.length > 0 && profiles.length > 0 && <span aria-hidden="true">·</span>}
              {profiles.length > 0 && (
                <span>
                  {profiles.length === 1
                    ? t('album.membersCountOne')
                    : t('album.membersCount', { count: profiles.length })}
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 lg:shrink-0">
          {canCreate && (
            <motion.div
              className="flex-1 sm:flex-initial"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 450, damping: 25 }}
            >
              <Link href="/album/new" className="block">
                <Button
                  size="sm"
                  className="group h-10 w-full px-3.5 text-xs shadow-sm shadow-[var(--accent)]/20 hover:shadow-md hover:shadow-[var(--accent)]/25 sm:h-11 sm:w-auto sm:px-5 sm:text-sm"
                >
                  <Plus className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                  <span className="truncate">{t('album.newMemoryCta')}</span>
                </Button>
              </Link>
            </motion.div>
          )}
          <motion.div
            className="flex-1 sm:flex-initial"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
          >
            <Link href="/family" className="block">
              <Button
                variant="secondary"
                size="sm"
                className="group h-10 w-full bg-[var(--bg-surface)]/85 px-3.5 text-xs hover:border-[var(--border-strong)] hover:bg-[var(--bg-warm-tint)] sm:h-11 sm:w-auto sm:px-4 sm:text-sm"
              >
                <Users className="h-4 w-4 shrink-0 text-[var(--ink-secondary)] transition-all duration-200 group-hover:scale-110 group-hover:text-[var(--accent)]" />
                <span className="truncate">{t('album.inviteCta')}</span>
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* On This Day ("Tal día como hoy") Nostalgic Banner */}
      {onThisDayMemories.length > 0 && (
        <Card className="border-[var(--honey)]/50 bg-[var(--bg-warm-tint)]/75 p-5 sm:p-6">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            <Sparkles className="h-4 w-4" />
            {t('onThisDay.eyebrow')}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {onThisDayMemories.slice(0, 2).map((mem) => {
              const yearsAgo = Math.max(1, new Date().getFullYear() - Number(mem.happenedAt.slice(0, 4)))
              const thumb = mem.coverPhoto?.thumbUrl ?? mem.coverPhoto?.url
              return (
                <Link
                  key={mem.id}
                  href={`/album/${mem.id}`}
                  className="group flex items-center gap-3.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3 transition-all hover:border-[var(--accent)]/50"
                >
                  {thumb ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={thumb}
                      alt={mem.title || 'Recuerdo'}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-warm-tint)]">
                      <MemoryMoodIcon mood={mem.mood} active size={26} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--accent)]">
                      {t('onThisDay.yearsAgo', { years: yearsAgo })}
                    </p>
                    <p className="font-editorial truncate text-base font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                      {mem.title || richTextToPlainText(mem.story) || t('onThisDay.openMemory')}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {formatMemoryDate(mem.happenedAt, mem.happenedPrecision, locale)}
                    </p>
                  </div>
                </Link>
              )
            })}
          </div>
        </Card>
      )}

      {/* Upcoming Family Birthdays Banner */}
      {upcomingBirthdays.length > 0 && (
        <Card className="border-[var(--accent)]/30 bg-[var(--bg-warm-tint)]/65 p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            <Cake className="h-4 w-4" />
            {t('birthdays.eyebrow')}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {upcomingBirthdays.map(({ profile, daysUntil, turningAge, nextDateIso }) => {
              const countdownLabel =
                daysUntil === 0
                  ? t('birthdays.today')
                  : daysUntil === 1
                    ? t('birthdays.tomorrow')
                    : t('birthdays.inDays', { days: daysUntil })
              const ageLabel =
                turningAge === 1
                  ? t('birthdays.turningAgeOne')
                  : turningAge
                    ? t('birthdays.turningAge', { age: turningAge })
                    : null

              return (
                <div
                  key={profile.id}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-2xl border bg-[var(--bg-surface)] p-3 transition-colors',
                    daysUntil === 0
                      ? 'border-[var(--accent)]/55 ring-1 ring-[var(--accent)]/20'
                      : 'border-[var(--border-soft)]',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProfileIds([profile.id])
                      setProfileMatchMode('any')
                    }}
                    className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                  >
                    <MemberAvatar
                      avatarUrl={profile.avatar_url}
                      emoji={profile.avatar_emoji}
                      name={profile.display_name}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="font-editorial truncate text-sm font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                        {profile.display_name}
                      </p>
                      <p className="text-xs font-semibold text-[var(--accent)]">
                        {countdownLabel}
                      </p>
                      <p className="truncate text-[11px] text-[var(--ink-muted)]">
                        {formatShortDayMonth(nextDateIso, locale)}
                        {ageLabel ? ` · ${ageLabel}` : ''}
                      </p>
                    </div>
                  </button>

                  {canCreate && (
                    <Link
                      href="/capsules"
                      title={t('birthdays.newCapsule')}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/60 px-2.5 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent)]/50 hover:bg-[var(--bg-warm-tint)] hover:text-[var(--accent)]"
                    >
                      <Hourglass className="h-3 w-3" />
                      <span>{t('birthdays.newCapsule')}</span>
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {/* Search & Filter Bar */}
      {memories.length > 0 && (
        <Card className="space-y-3.5 p-4">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('album.searchPlaceholder')}
                className="pl-10 pr-9"
              />
              <AnimatePresence>
                {query.length > 0 && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.7 }}
                    transition={{ duration: 0.14 }}
                    onClick={() => setQuery('')}
                    aria-label={t('album.clearSearch')}
                    className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(availableYears.length > 0 || hasPinnedMemories || onlyPinned) && (
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  {availableYears.length > 0 && (
                    <Select
                      value={selectedYear || '__all__'}
                      onValueChange={(val) => setSelectedYear(val === '__all__' ? '' : val)}
                    >
                      <SelectTrigger
                        aria-label={t('album.allYears')}
                        className="h-10 flex-1 sm:h-11 sm:w-[150px] sm:flex-initial"
                      >
                        <SelectValue placeholder={t('album.allYears')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">{t('album.allYears')}</SelectItem>
                        {availableYears.map((y) => (
                          <SelectItem key={y} value={String(y)}>
                            {y}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {(hasPinnedMemories || onlyPinned) && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      aria-pressed={onlyPinned}
                      onClick={() => setOnlyPinned((prev) => !prev)}
                      className={cn(
                        'inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-all sm:h-11',
                        onlyPinned
                          ? 'border-[var(--accent)]/60 bg-[var(--accent)]/12 font-semibold text-[var(--accent)] shadow-xs'
                          : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]',
                      )}
                    >
                      <Pin
                        className={cn(
                          'h-3.5 w-3.5 transition-transform duration-200',
                          onlyPinned && '-rotate-12 fill-current',
                        )}
                      />
                      <span>{t('album.onlyPinned')}</span>
                    </motion.button>
                  )}
                </div>
              )}

              <Tabs
                value={mediaFilter}
                onValueChange={(val) =>
                  setMediaFilter(val as 'all' | 'photo' | 'video' | 'audio')
                }
                className="w-full sm:w-auto"
              >
                <TabsList className="grid h-10 w-full grid-cols-4 sm:inline-flex sm:h-11 sm:w-auto">
                  {mediaOptions.map((option) => {
                    const Icon = option.icon
                    return (
                      <TabsTrigger
                        key={option.value}
                        value={option.value}
                        className="gap-1 px-1.5 text-[11px] sm:gap-1.5 sm:px-3 sm:text-xs"
                      >
                        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                        <span className="truncate">{option.label}</span>
                      </TabsTrigger>
                    )
                  })}
                </TabsList>
              </Tabs>
            </div>
          </div>

          {profiles.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-soft)]/70 pt-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                aria-pressed={selectedProfileIds.length === 0}
                onClick={() => setSelectedProfileIds([])}
                className={cn(
                  'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs transition-all',
                  selectedProfileIds.length === 0
                    ? 'border-[var(--accent)]/50 bg-[var(--accent)]/12 font-semibold text-[var(--accent)] shadow-xs'
                    : 'border-transparent bg-[var(--bg-surface-muted)]/75 font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-warm-tint)] hover:text-[var(--ink-primary)]',
                )}
              >
                <span>{t('album.allPeople')}</span>
              </motion.button>

              {profiles.map((p) => {
                const isSelected = selectedProfileIds.includes(p.id)
                const hasSelection = selectedProfileIds.length > 0
                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    layout="position"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                    aria-pressed={isSelected}
                    onClick={() => toggleProfile(p.id)}
                    className={cn(
                      'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border pl-1.5 pr-2.5 text-xs transition-colors',
                      isSelected
                        ? 'border-[var(--accent)]/60 bg-[var(--bg-surface)] font-semibold text-[var(--accent)] shadow-xs ring-1 ring-[var(--accent)]/25'
                        : cn(
                            'border-[var(--border-soft)]/80 bg-[var(--bg-surface)]/70 font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]',
                            hasSelection && 'opacity-65 hover:opacity-100',
                          ),
                    )}
                  >
                    <span
                      className={cn(
                        'rounded-full transition-shadow',
                        isSelected && 'ring-2 ring-[var(--accent)]/80 ring-offset-1 ring-offset-[var(--bg-surface)]',
                      )}
                    >
                      <MemberAvatar
                        avatarUrl={p.avatar_url}
                        emoji={p.avatar_emoji}
                        name={p.display_name}
                        size="xs"
                      />
                    </span>
                    <span>{p.display_name}</span>
                    <AnimatePresence initial={false}>
                      {isSelected && (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.4, width: 0 }}
                          animate={{ opacity: 1, scale: 1, width: 'auto' }}
                          exit={{ opacity: 0, scale: 0.4, width: 0 }}
                          transition={{ duration: 0.15 }}
                          className="inline-flex overflow-hidden text-[var(--accent)]"
                        >
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                )
              })}

              <AnimatePresence>
                {selectedProfileIds.length >= 2 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, x: -6 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9, x: -6 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    role="radiogroup"
                    aria-label={t('album.matchModeLabel')}
                    className="ml-auto inline-flex h-8 items-center gap-0.5 rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/75 p-0.5 text-[11px]"
                  >
                    {(
                      [
                        { value: 'any', label: t('album.matchAny') },
                        { value: 'all', label: t('album.matchAll') },
                      ] as const
                    ).map((mode) => {
                      const active = profileMatchMode === mode.value
                      return (
                        <button
                          key={mode.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setProfileMatchMode(mode.value)}
                          className={cn(
                            'relative h-full cursor-pointer rounded-full px-2.5 font-medium transition-colors',
                            active
                              ? 'font-semibold text-[var(--accent)]'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="album-match-mode-pill"
                              transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                              className="absolute inset-0 rounded-full bg-[var(--bg-surface)] shadow-xs ring-1 ring-[var(--border-strong)]/60"
                            />
                          )}
                          <span className="relative z-10">{mode.label}</span>
                        </button>
                      )
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <AnimatePresence initial={false}>
            {hasActiveFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)]/70 pt-2.5 text-xs">
                  <span className="text-[var(--ink-secondary)]">
                    {t('album.showingResults', {
                      shown: filtered.length,
                      total: memories.length,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent)]/10"
                  >
                    <X className="h-3 w-3" />
                    <span>{t('album.clearFilters')}</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      )}

      {/* Focused Single-Member Profile Spotlight */}
      <AnimatePresence initial={false}>
        {focusedProfile && (
          <motion.div
            key={focusedProfile.profile.id}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <Card className="border-[var(--accent)]/30 bg-[var(--bg-warm-tint)]/55 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="rounded-full ring-2 ring-[var(--accent)]/40 ring-offset-2 ring-offset-[var(--bg-surface)]">
                    <MemberAvatar
                      avatarUrl={focusedProfile.profile.avatar_url}
                      emoji={focusedProfile.profile.avatar_emoji}
                      name={focusedProfile.profile.display_name}
                      size="lg"
                    />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-editorial truncate text-xl font-semibold text-[var(--ink-primary)]">
                        {focusedProfile.profile.display_name}
                      </h2>
                      {focusedProfile.profile.relationship_label && (
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">
                          · {focusedProfile.profile.relationship_label}
                        </span>
                      )}
                      {focusedProfile.profile.is_memorial && (
                        <Badge tone="warm">{t('family.memorialBadge')}</Badge>
                      )}
                    </div>

                    <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                      {focusedProfile.age && (
                        <>
                          <span className="font-medium text-[var(--accent)]">
                            {focusedProfile.age.years >= 1
                              ? focusedProfile.age.years === 1
                                ? t('album.ageYearsOne')
                                : t('album.ageYears', { count: focusedProfile.age.years })
                              : focusedProfile.age.months === 1
                                ? t('album.ageMonthsOne')
                                : t('album.ageMonths', { count: focusedProfile.age.months })}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>
                        {focusedProfile.totalMemories === 1
                          ? t('album.memoriesCountOne')
                          : t('album.memoriesCount', { count: focusedProfile.totalMemories })}
                      </span>
                      {focusedProfile.totalPhotos > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {focusedProfile.totalPhotos === 1
                              ? t('album.photosCountOne')
                              : t('album.photosCount', { count: focusedProfile.totalPhotos })}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Link
                    href="/quotes"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent)]/50 hover:text-[var(--accent)]"
                  >
                    <Quote className="h-3.5 w-3.5" />
                    <span>{t('album.viewQuotes')}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelectedProfileIds([])}
                    aria-label={t('album.allPeople')}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty Album */}
      {memories.length === 0 ? (
        <Card className="p-8 text-center sm:p-12">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-warm-tint)] text-[var(--accent)]">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
            {t('album.emptyTitle')}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[var(--ink-secondary)]">
            {t('album.emptySubtitle')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/album/new">
              <Button size="lg">
                <Camera className="h-4 w-4" />
                {t('album.newMemoryCta')}
              </Button>
            </Link>
          </div>
        </Card>
      ) : grouped.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-[var(--ink-secondary)]">{t('album.noResults')}</p>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={clearFilters}
            >
              {t('album.clearFilters')}
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-12">
          {grouped.map(([groupKey, items]) => (
            <section key={groupKey} className="space-y-5">
              <div className="flex items-center gap-4">
                <h2 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
                  {formatMonthGroupLabel(groupKey, locale)}
                </h2>
                <div className="h-px flex-1 bg-[var(--border-soft)]" />
              </div>

              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {items.map((mem, idx) => {
                  const hasPhoto = Boolean(mem.coverPhoto?.thumbUrl || mem.coverPhoto?.url)
                  const hasVideoOnly = !hasPhoto && Boolean(mem.coverVideo)
                  const hasVisualCover = hasPhoto || hasVideoOnly
                  const extraVisualCount = mem.photoCount + mem.videoCount - 1

                  return (
                    <article
                      key={mem.id}
                      className={cn(
                        'flex flex-col justify-between',
                        hasVisualCover
                          ? cn('polaroid-frame', idx % 2 === 1 && 'polaroid-frame-alt')
                          : 'cozy-card p-5',
                      )}
                    >
                      <div>
                        <Link href={`/album/${mem.id}`} className="group block">
                          {hasPhoto && (
                            <ViewTransition
                              name={`memory-cover-${mem.id}`}
                              share="juls-morph"
                              default="none"
                            >
                              <div className="relative mb-3 aspect-[4/3] overflow-hidden rounded-lg bg-[var(--bg-surface-muted)]">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={mem.coverPhoto!.thumbUrl ?? mem.coverPhoto!.url!}
                                  alt={mem.title || mem.coverPhoto!.caption || 'Recuerdo'}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                                <div className="absolute left-2 top-2 flex gap-1.5">
                                  {mem.isPinned && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                                      <Pin className="h-2.5 w-2.5" />
                                      {t('album.pinnedBadge')}
                                    </span>
                                  )}
                                  {mem.videoCount > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                                      <Film className="h-2.5 w-2.5" />
                                      {mem.videoCount}
                                    </span>
                                  )}
                                </div>
                                {extraVisualCount > 0 && (
                                  <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                                    +{extraVisualCount}
                                  </span>
                                )}
                              </div>
                            </ViewTransition>
                          )}

                          {hasVideoOnly && (
                            <ViewTransition
                              name={`memory-cover-${mem.id}`}
                              share="juls-morph"
                              default="none"
                            >
                              <div className="relative mb-3 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-[#1A1512]">
                                {mem.coverVideo!.thumbUrl ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={mem.coverVideo!.thumbUrl}
                                    alt={mem.title || 'Vídeo'}
                                    className="h-full w-full object-cover opacity-90 transition-transform duration-300 group-hover:scale-[1.03]"
                                  />
                                ) : (
                                  <Film className="h-10 w-10 text-white/50" />
                                )}
                                <span className="absolute flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white shadow-md backdrop-blur-xs transition-transform group-hover:scale-110">
                                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                                </span>
                                <div className="absolute left-2 top-2 flex gap-1.5">
                                  {mem.isPinned && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                                      <Pin className="h-2.5 w-2.5" />
                                      {t('album.pinnedBadge')}
                                    </span>
                                  )}
                                </div>
                                <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[11px] font-medium text-white backdrop-blur-xs">
                                  {formatMediaDuration(mem.coverVideo!.durationSeconds)}
                                  {extraVisualCount > 0 ? ` · +${extraVisualCount}` : ''}
                                </span>
                              </div>
                            </ViewTransition>
                          )}

                          <div className="space-y-1.5 px-1">
                            <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                              <span>
                                {formatMemoryDate(mem.happenedAt, mem.happenedPrecision, locale)}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                {mem.visibility === 'tagged_only' && (
                                  <span
                                    title={t('memories.visibilityTaggedOnly')}
                                    className="inline-flex items-center text-[var(--accent)]"
                                  >
                                    <Lock className="h-3 w-3" />
                                  </span>
                                )}
                                <span
                                  title={t(`memories.moods.${mem.mood}`)}
                                  className="inline-flex items-center"
                                >
                                  <MemoryMoodIcon mood={mem.mood} active size={15} />
                                </span>
                              </span>
                            </div>

                            {mem.title && (
                              <h3 className="font-editorial text-lg font-semibold leading-snug text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                                {mem.title}
                              </h3>
                            )}

                            {mem.coverPhoto?.caption && (
                              <p className="font-handwriting text-xl leading-snug text-[var(--ink-secondary)]">
                                {mem.coverPhoto.caption}
                              </p>
                            )}

                            {mem.story && (
                              <p className="line-clamp-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
                                {richTextToPlainText(mem.story)}
                              </p>
                            )}
                          </div>
                        </Link>

                        {/* Inline Voice Note Preview */}
                        {mem.voiceNotes.length > 0 && mem.voiceNotes[0]?.url && (
                          <div className="mt-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/60 p-2.5">
                            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent)]">
                              <Mic className="h-3.5 w-3.5" />
                              <span>
                                {mem.voiceNotes[0].caption ||
                                  t('album.voiceNotesCount', { count: mem.voiceNotes.length })}
                              </span>
                            </div>
                            <audio controls src={mem.voiceNotes[0].url} className="h-8 w-full" />
                          </div>
                        )}
                      </div>

                      {/* Footer Metadata */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)]/70 px-1 pt-2.5 text-xs text-[var(--ink-muted)]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {mem.locationName && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {mem.locationName}
                            </span>
                          )}
                          {mem.people.length > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              {mem.people.slice(0, 4).map((p) => (
                                <Badge key={p.id} tone="muted" className="gap-1 px-1.5 py-0.5 text-[10px]">
                                  <MemberAvatar
                                    avatarUrl={p.avatarUrl}
                                    emoji={p.avatarEmoji}
                                    name={p.displayName}
                                    size="xs"
                                    className="h-3.5 w-3.5"
                                  />
                                  <span>{p.displayName}</span>
                                </Badge>
                              ))}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5">
                          {mem.reactionsCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Heart className="h-3 w-3 text-[var(--accent)]" />
                              {mem.reactionsCount}
                            </span>
                          )}
                          {mem.notesCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <MessageSquareText className="h-3 w-3" />
                              {mem.notesCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
