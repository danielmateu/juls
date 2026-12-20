'use client'

import { ViewTransition, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Camera,
  Film,
  Heart,
  Lock,
  MapPin,
  MessageSquareText,
  Mic,
  Pin,
  Play,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { formatMediaDuration } from '@/lib/media/video-processor'
import {
  formatMemoryDate,
  formatMonthGroupLabel,
  getMonthGroupKey,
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
  const [selectedProfileId, setSelectedProfileId] = useState<string>('')
  const [selectedYear, setSelectedYear] = useState<string>('')
  const [mediaFilter, setMediaFilter] = useState<'all' | 'photo' | 'video' | 'audio'>('all')

  const onThisDayMemories = useMemo(
    () => memories.filter((m) => isOnThisDay(m.happenedAt)),
    [memories],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return memories.filter((m) => {
      if (selectedYear && !m.happenedAt.startsWith(selectedYear)) return false
      if (selectedProfileId) {
        const hit =
          m.authorProfileId === selectedProfileId ||
          m.people.some((p) => p.id === selectedProfileId)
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
  }, [memories, query, selectedProfileId, selectedYear, mediaFilter])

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

  const hasActiveFilters = Boolean(query || selectedProfileId || selectedYear || mediaFilter !== 'all')

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
            {t('album.welcome', { family: familyName })}
          </h1>
          {familySubtitle && (
            <p className="font-handwriting text-2xl text-[var(--ink-secondary)]">
              {familySubtitle}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          {canCreate && (
            <Link href="/album/new">
              <Button size="lg">
                <Plus className="h-4 w-4" />
                {t('album.newMemoryCta')}
              </Button>
            </Link>
          )}
          <Link href="/family">
            <Button variant="outline" size="lg">
              <Users className="h-4 w-4" />
              {t('album.inviteCta')}
            </Button>
          </Link>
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

      {/* Search & Filter Bar */}
      {memories.length > 0 && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('album.searchPlaceholder')}
                className="pl-10"
              />
            </div>

            {availableYears.length > 0 && (
              <Select
                value={selectedYear || '__all__'}
                onValueChange={(val) => setSelectedYear(val === '__all__' ? '' : val)}
              >
                <SelectTrigger
                  aria-label={t('album.allYears')}
                  className="sm:w-[175px]"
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

            <Tabs
              value={mediaFilter}
              onValueChange={(val) =>
                setMediaFilter(val as 'all' | 'photo' | 'video' | 'audio')
              }
            >
              <TabsList className="w-full sm:w-auto">
                <TabsTrigger value="all" className="flex-1 sm:flex-initial">
                  {t('album.allTypes')}
                </TabsTrigger>
                <TabsTrigger value="photo" className="flex-1 sm:flex-initial">
                  {t('album.onlyPhotos')}
                </TabsTrigger>
                <TabsTrigger value="video" className="flex-1 sm:flex-initial">
                  {t('album.onlyVideos')}
                </TabsTrigger>
                <TabsTrigger value="audio" className="flex-1 sm:flex-initial">
                  {t('album.onlyAudio')}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {profiles.length > 0 && (
            <Tabs
              value={selectedProfileId || '__all__'}
              onValueChange={(val) => setSelectedProfileId(val === '__all__' ? '' : val)}
            >
              <TabsList className="h-auto flex-wrap justify-start">
                <TabsTrigger value="__all__">{t('album.allPeople')}</TabsTrigger>
                {profiles.map((p) => (
                  <TabsTrigger key={p.id} value={p.id}>
                    <MemberAvatar
                      avatarUrl={p.avatar_url}
                      emoji={p.avatar_emoji}
                      name={p.display_name}
                      size="xs"
                    />
                    <span>{p.display_name}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          )}
        </Card>
      )}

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
              onClick={() => {
                setQuery('')
                setSelectedProfileId('')
                setSelectedYear('')
                setMediaFilter('all')
              }}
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
