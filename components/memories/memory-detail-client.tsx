'use client'

import { ViewTransition, startTransition as reactStartTransition, useCallback, useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useEmblaCarousel from 'embla-carousel-react'
import { MorphIcon } from 'morphicons/react'
import { Pin as PinIcon, PinOff as PinOffIcon } from 'lucide'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Lock,
  MapPin,
  Maximize2,
  MessageSquareText,
  Mic,
  MoreHorizontal,
  Pencil,
  Send,
  Share2,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  addMemoryNoteAction,
  deleteMemoryAction,
  deleteMemoryNoteAction,
  toggleMemoryReactionAction,
  togglePinMemoryAction,
  transcribeMemoryAudioAction,
} from '@/app/actions/memories'
import { useJuls } from '@/components/providers/juls-providers'
import {
  MEMORY_REACTIONS,
  formatMemoryDate,
  type MemoryReactionKind,
} from '@/lib/memories/date-utils'
import { MemoryMoodIcon, MemoryReactionIcon } from '@/components/memories/memory-icons'
import { canEditMemory } from '@/lib/memories/permissions'
import type { MemoryDetailItem } from '@/lib/memories/service'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RichTextContent } from '@/components/ui/rich-text-content'
import { cn } from '@/lib/utils'

interface MemoryDetailClientProps {
  memory: MemoryDetailItem
  viewerProfileId: string
  viewerIsAdmin: boolean
  viewerCanWrite?: boolean
}

export function MemoryDetailClient({
  memory,
  viewerProfileId,
  viewerIsAdmin,
  viewerCanWrite = true,
}: MemoryDetailClientProps) {
  const { t, locale } = useJuls()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [noteText, setNoteText] = useState('')
  const [actionsOpen, setActionsOpen] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [downloadingPhotoId, setDownloadingPhotoId] = useState<string | null>(null)
  const [transcribingMediaId, setTranscribingMediaId] = useState<string | null>(null)
  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null)
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false })
  const [selectedSlide, setSelectedSlide] = useState(0)

  const lightboxPhoto = lightboxPhotoId
    ? (memory.photos.find((p) => p.id === lightboxPhotoId) ?? null)
    : null

  const openLightbox = (photoId: string) => {
    reactStartTransition(() => {
      setLightboxPhotoId(photoId)
    })
  }

  const closeLightbox = useCallback(() => {
    reactStartTransition(() => {
      setLightboxPhotoId(null)
    })
  }, [])

  useEffect(() => {
    if (!lightboxPhotoId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxPhotoId, closeLightbox])

  const onSelect = useCallback(() => {
    if (!emblaApi) return
    setSelectedSlide(emblaApi.selectedScrollSnap())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    emblaApi.on('select', onSelect)
    return () => {
      emblaApi.off('select', onSelect)
    }
  }, [emblaApi, onSelect])

  const canEdit =
    viewerCanWrite &&
    canEditMemory({
      authorProfileId: memory.authorProfileId,
      taggedProfileIds: memory.people.map((p) => p.id),
      viewerProfileId,
    })
  const canDeleteMemory = viewerIsAdmin || memory.authorProfileId === viewerProfileId
  const activeVisual = memory.visualMedia[selectedSlide] ?? memory.visualMedia[0] ?? null
  const activePhoto = activeVisual?.kind === 'photo' && activeVisual.url ? activeVisual : null
  const hasActions = canEdit || viewerCanWrite || canDeleteMemory || Boolean(activePhoto)

  const fetchPhotoBlob = async (photo: { id: string; url: string | null }) => {
    const proxyRes = await fetch(`/api/media/proxy?mediaId=${encodeURIComponent(photo.id)}`)
    if (proxyRes.ok) {
      return proxyRes.blob()
    }
    if (photo.url) {
      const directRes = await fetch(photo.url)
      if (directRes.ok) return directRes.blob()
    }
    throw new Error('Could not load photo')
  }

  const buildPhotoFilename = (mimeType: string) => {
    const ext = mimeType.includes('png')
      ? 'png'
      : mimeType.includes('jpeg') || mimeType.includes('jpg')
        ? 'jpg'
        : 'webp'
    const base = (memory.title || 'recuerdo')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36)
    return `juls-${memory.happenedAt}-${base || 'foto'}.${ext}`
  }

  const handleDownloadPhoto = async (photo: { id: string; url: string | null }) => {
    setDownloadingPhotoId(photo.id)
    try {
      const blob = await fetchPhotoBlob(photo)
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = buildPhotoFilename(blob.type)
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
      toast.success(t('memories.photoDownloadedToast'))
    } catch {
      toast.error(t('memories.photoDownloadError'))
    } finally {
      setDownloadingPhotoId(null)
    }
  }

  const handleSharePhoto = async (photo: {
    id: string
    url: string | null
    caption: string
  }) => {
    setDownloadingPhotoId(photo.id)
    try {
      const blob = await fetchPhotoBlob(photo)
      const filename = buildPhotoFilename(blob.type)
      const file = new File([blob], filename, { type: blob.type || 'image/webp' })

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: memory.title || 'Juls',
          text: photo.caption || memory.title || undefined,
        })
        return
      }

      // Fallback when browser doesn't support native file sharing
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
      toast.success(t('memories.photoDownloadedToast'))
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return
      toast.error(t('memories.photoDownloadError'))
    } finally {
      setDownloadingPhotoId(null)
    }
  }

  const handleTogglePin = () => {
    startTransition(async () => {
      const res = await togglePinMemoryAction(memory.id)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      router.refresh()
    })
  }

  const handleConfirmDeleteMemory = () => {
    startTransition(async () => {
      const res = await deleteMemoryAction(memory.id)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setConfirmDeleteOpen(false)
      toast.success(t('memories.deletedToast'))
      router.push('/album')
      router.refresh()
    })
  }

  const handleReaction = (reaction: MemoryReactionKind) => {
    startTransition(async () => {
      const res = await toggleMemoryReactionAction({ memoryId: memory.id, reaction })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      router.refresh()
    })
  }

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteText.trim()) return
    startTransition(async () => {
      const res = await addMemoryNoteAction({ memoryId: memory.id, content: noteText })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setNoteText('')
      toast.success(t('memories.noteAddedToast'))
      router.refresh()
    })
  }

  const handleDeleteNote = (noteId: string) => {
    startTransition(async () => {
      const res = await deleteMemoryNoteAction(noteId, memory.id)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      router.refresh()
    })
  }

  const handleTranscribeVoice = (mediaId: string) => {
    setTranscribingMediaId(mediaId)
    startTransition(async () => {
      const res = await transcribeMemoryAudioAction(mediaId, locale)
      setTranscribingMediaId(null)
      if (!res.ok) {
        if (!res.configured) {
          toast.info(t('memories.geminiNotConfigured'))
        } else {
          toast.error(res.error)
        }
        return
      }
      toast.success(t('memories.transcribedToast'))
      router.refresh()
    })
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
      {/* Compact Single-Row Top Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/album"
          className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span className="truncate">{t('memories.detailBack')}</span>
        </Link>

        {hasActions && (
          <div className="flex shrink-0 items-center gap-1.5">
            {viewerCanWrite && (
              <button
                type="button"
                onClick={handleTogglePin}
                disabled={isPending}
                aria-pressed={memory.isPinned}
                aria-label={memory.isPinned ? t('memories.unpinMemory') : t('memories.pinMemory')}
                title={memory.isPinned ? t('memories.unpinMemory') : t('memories.pinMemory')}
                className={cn(
                  'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors disabled:opacity-50',
                  memory.isPinned
                    ? 'border-[var(--accent)]/50 bg-[var(--accent)]/12 text-[var(--accent)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
                )}
              >
                <MorphIcon
                  icon={memory.isPinned ? PinOffIcon : PinIcon}
                  size={15}
                  spring="snappy"
                  reducedMotion="user"
                />
              </button>
            )}

            <Popover open={actionsOpen} onOpenChange={setActionsOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  disabled={isPending}
                  aria-label={t('nav.settings')}
                  className={cn(
                    'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors disabled:opacity-50',
                    actionsOpen
                      ? 'border-[var(--accent)]/50 bg-[var(--bg-warm-tint)] text-[var(--accent)]'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
                  )}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </PopoverTrigger>

              <PopoverContent
                align="end"
                sideOffset={8}
                collisionPadding={12}
                className="w-52 space-y-1 p-1.5"
              >
                {canEdit && (
                  <Link
                    href={`/album/${memory.id}/edit`}
                    onClick={() => setActionsOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
                  >
                    <Pencil className="h-4 w-4 text-[var(--accent)]" />
                    <span>{t('memories.editMemory')}</span>
                  </Link>
                )}

                {viewerCanWrite && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      setActionsOpen(false)
                      handleTogglePin()
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)] disabled:opacity-50"
                  >
                    <MorphIcon
                      icon={memory.isPinned ? PinOffIcon : PinIcon}
                      size={16}
                      spring="snappy"
                      reducedMotion="user"
                      className={memory.isPinned ? 'text-[var(--accent)]' : 'text-[var(--ink-secondary)]'}
                    />
                    <span>
                      {memory.isPinned ? t('memories.unpinMemory') : t('memories.pinMemory')}
                    </span>
                  </button>
                )}

                {activePhoto && (
                  <div
                    className={
                      canEdit || viewerCanWrite
                        ? 'space-y-1 border-t border-[var(--border-soft)] pt-1'
                        : 'space-y-1'
                    }
                  >
                    <button
                      type="button"
                      disabled={downloadingPhotoId === activePhoto.id}
                      onClick={() => {
                        setActionsOpen(false)
                        void handleDownloadPhoto(activePhoto)
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)] disabled:opacity-50"
                    >
                      <Download className="h-4 w-4 text-[var(--ink-secondary)]" />
                      <span>{t('memories.downloadPhoto')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloadingPhotoId === activePhoto.id}
                      onClick={() => {
                        setActionsOpen(false)
                        void handleSharePhoto(activePhoto)
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)] disabled:opacity-50"
                    >
                      <Share2 className="h-4 w-4 text-[var(--ink-secondary)]" />
                      <span>{t('memories.sharePhoto')}</span>
                    </button>
                  </div>
                )}

                {canDeleteMemory && (
                  <div className="border-t border-[var(--border-soft)] pt-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setActionsOpen(false)
                        setConfirmDeleteOpen(true)
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#B84A39] transition-colors hover:bg-[#B84A39]/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>{t('memories.deleteMemory')}</span>
                    </button>
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>
        )}
      </div>

      {/* Main Editorial Card */}
      <Card className="space-y-6 p-5 sm:p-8">
        {/* Photo & Video Carousel */}
        {memory.visualMedia.length > 0 && (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]">
              <div ref={emblaRef} className="overflow-hidden">
                <div className="flex">
                  {memory.visualMedia.map((item, idx) => {
                    const isFirstCover = idx === 0
                    const isOpenInLightbox = lightboxPhotoId === item.id
                    const mediaContent = (
                      <div className="relative flex max-h-[65dvh] min-h-[260px] items-center justify-center bg-[#1A1512]/5 dark:bg-black/30">
                        {item.kind === 'photo' && item.url && (
                          <button
                            type="button"
                            onClick={() => openLightbox(item.id)}
                            className="group relative flex h-full w-full cursor-zoom-in items-center justify-center focus:outline-none"
                            aria-label="Ampliar foto"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.url}
                              alt={item.caption || memory.title || 'Recuerdo'}
                              className="max-h-[65dvh] w-full object-contain"
                            />
                            <span className="pointer-events-none absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                              <Maximize2 className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        )}
                        {item.kind === 'video' && item.url && (
                          <video
                            controls
                            playsInline
                            preload="metadata"
                            poster={item.thumbUrl ?? undefined}
                            src={item.url}
                            className="max-h-[65dvh] w-full bg-black object-contain"
                          />
                        )}
                        {item.kind === 'photo' &&
                          item.filterApplied &&
                          item.filterApplied !== 'original' && (
                            <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                              {t(`studio.filters.${item.filterApplied}`)}
                            </span>
                          )}
                      </div>
                    )

                    return (
                      <div key={item.id} className="min-w-0 flex-[0_0_100%]">
                        {isOpenInLightbox ? (
                          <div className="flex min-h-[260px] items-center justify-center bg-black/10" />
                        ) : isFirstCover ? (
                          <ViewTransition
                            name={`memory-cover-${memory.id}`}
                            share="juls-morph"
                            default="none"
                          >
                            {mediaContent}
                          </ViewTransition>
                        ) : (
                          <ViewTransition
                            name={`memory-photo-${item.id}`}
                            share="juls-morph"
                            default="none"
                          >
                            {mediaContent}
                          </ViewTransition>
                        )}
                        {item.caption && (
                          <p className="font-handwriting border-t border-[var(--border-soft)] bg-[var(--bg-surface)] px-4 py-2.5 text-center text-2xl text-[var(--ink-primary)]">
                            {item.caption}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {memory.visualMedia.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => emblaApi?.scrollPrev()}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-surface)]/90 text-[var(--ink-primary)] shadow-md hover:bg-[var(--bg-surface)]"
                    aria-label="Anterior"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => emblaApi?.scrollNext()}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-surface)]/90 text-[var(--ink-primary)] shadow-md hover:bg-[var(--bg-surface)]"
                    aria-label="Siguiente"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {memory.visualMedia.length > 1 && (
              <div className="flex justify-center gap-1.5">
                {memory.visualMedia.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => emblaApi?.scrollTo(idx)}
                    className={cn(
                      'h-2 cursor-pointer rounded-full transition-all',
                      selectedSlide === idx
                        ? 'w-6 bg-[var(--accent)]'
                        : 'w-2 bg-[var(--border-strong)]',
                    )}
                    aria-label={`Elemento ${idx + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Meta & Story */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <Badge tone="warm">
              {formatMemoryDate(memory.happenedAt, memory.happenedPrecision, locale)}
            </Badge>
            <Badge tone="muted">
              <MemoryMoodIcon mood={memory.mood} active size={14} />
              <span>{t(`memories.moods.${memory.mood}`)}</span>
            </Badge>
            {memory.visibility === 'tagged_only' && (
              <Badge tone="accent">
                <Lock className="h-3 w-3" />
                {t('memories.visibilityTaggedOnly')}
              </Badge>
            )}
            {memory.locationName && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                {memory.locationName}
              </span>
            )}
            <span className="ml-auto inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
              <MemberAvatar
                avatarUrl={memory.authorAvatarUrl}
                emoji={memory.authorEmoji}
                name={memory.authorName}
                size="xs"
              />
              <span>{t('memories.byAuthor', { name: memory.authorName })}</span>
            </span>
          </div>

          {memory.title && (
            <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
              {memory.title}
            </h1>
          )}

          {memory.story && <RichTextContent content={memory.story} />}

          {memory.people.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {memory.people.map((person) => (
                <Badge key={person.id} tone="sage">
                  <MemberAvatar
                    avatarUrl={person.avatarUrl}
                    emoji={person.avatarEmoji}
                    name={person.displayName}
                    size="xs"
                  />
                  <span>{person.displayName}</span>
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Voice Notes */}
        {memory.voiceNotes.length > 0 && (
          <div className="space-y-3 border-t border-[var(--border-soft)] pt-5">
            {memory.voiceNotes.map((voice) => (
              <div
                key={voice.id}
                className="space-y-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/55 p-4"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[var(--accent)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Mic className="h-4 w-4" />
                    {voice.caption || t('memories.voiceLabel')}
                  </span>
                  {voice.durationSeconds && (
                    <span className="font-mono text-[var(--ink-secondary)]">
                      {Math.floor(voice.durationSeconds / 60)}:
                      {String(voice.durationSeconds % 60).padStart(2, '0')}
                    </span>
                  )}
                </div>
                {voice.url && <audio controls src={voice.url} className="h-9 w-full" />}
                {voice.transcript ? (
                  <p className="rounded-xl bg-[var(--bg-surface)]/80 p-3 text-xs italic leading-relaxed text-[var(--ink-secondary)]">
                    «{voice.transcript}»
                  </p>
                ) : (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending && transcribingMediaId === voice.id}
                      onClick={() => handleTranscribeVoice(voice.id)}
                    >
                      {transcribingMediaId === voice.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                      )}
                      {transcribingMediaId === voice.id
                        ? t('memories.transcribing')
                        : t('memories.transcribeButton')}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Warm Reactions Bar */}
        <div className="space-y-2 border-t border-[var(--border-soft)] pt-5">
          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            {t('memories.reactionsTitle')}
          </p>
          <div className="flex flex-wrap gap-2">
            {MEMORY_REACTIONS.map((kind) => {
              const summary = memory.reactions.find((r) => r.reaction === kind)
              const count = summary?.count ?? 0
              const active = Boolean(summary?.reactedByMe)
              const tooltip =
                summary && summary.profileNames.length > 0
                  ? `${t(`memories.reactions.${kind}`)}: ${summary.profileNames.join(', ')}`
                  : t(`memories.reactions.${kind}`)

              return (
                <button
                  key={kind}
                  type="button"
                  disabled={isPending}
                  onClick={() => handleReaction(kind)}
                  title={tooltip}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-all active:scale-95',
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 font-semibold text-[var(--ink-primary)]'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]',
                  )}
                >
                  <MemoryReactionIcon kind={kind} active={active} size={16} />
                  <span className="text-xs">{t(`memories.reactions.${kind}`)}</span>
                  {count > 0 && (
                    <span className="rounded-full bg-[var(--bg-surface-muted)] px-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </Card>

      {/* Margin Notes (Family Perspectives) */}
      <ViewTransition enter="juls-detail-enter" default="none">
        <Card className="space-y-5 p-6">
        <div className="space-y-1">
          <h2 className="font-editorial flex items-center gap-2 text-xl font-semibold text-[var(--ink-primary)]">
            <MessageSquareText className="h-5 w-5 text-[var(--accent)]" />
            {t('memories.notesTitle')}
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">{t('memories.notesSubtitle')}</p>
        </div>

        {memory.notes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/35 p-4 text-sm text-[var(--ink-secondary)]">
            {t('memories.notesEmpty')}
          </p>
        ) : (
          <div className="space-y-3">
            {memory.notes.map((note) => {
              const canDelete = viewerIsAdmin || note.authorProfileId === viewerProfileId
              return (
                <div
                  key={note.id}
                  className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/45 p-4"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MemberAvatar
                        avatarUrl={note.authorAvatarUrl}
                        emoji={note.authorEmoji}
                        name={note.authorName}
                        size="sm"
                      />
                      <span className="text-sm font-semibold text-[var(--ink-primary)]">
                        {note.authorName}
                      </span>
                      {note.authorRelation && (
                        <span className="text-xs text-[var(--ink-muted)]">
                          · {note.authorRelation}
                        </span>
                      )}
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        className="cursor-pointer rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[#B84A39]"
                        aria-label="Eliminar nota"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink-primary)]/90">
                    {note.content}
                  </p>
                </div>
              )
            })}
          </div>
        )}

        <form onSubmit={handleAddNote} className="flex flex-col gap-2.5 sm:flex-row">
          <textarea
            rows={2}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={t('memories.notePlaceholder')}
            className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
          />
          <Button type="submit" disabled={isPending || !noteText.trim()} className="sm:self-end">
            <Send className="h-4 w-4" />
            {t('memories.addNoteButton')}
          </Button>
        </form>
      </Card>
      </ViewTransition>

      {/* Fullscreen View-Transition Photo Lightbox */}
      {lightboxPhoto && lightboxPhoto.url && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/88 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={closeLightbox}
        >
          <div
            className="absolute right-4 top-4 flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={downloadingPhotoId === lightboxPhoto.id}
              onClick={() => void handleDownloadPhoto(lightboxPhoto)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25 disabled:opacity-50"
              aria-label={t('memories.downloadPhoto')}
              title={t('memories.downloadPhoto')}
            >
              {downloadingPhotoId === lightboxPhoto.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              disabled={downloadingPhotoId === lightboxPhoto.id}
              onClick={() => void handleSharePhoto(lightboxPhoto)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25 disabled:opacity-50"
              aria-label={t('memories.sharePhoto')}
              title={t('memories.sharePhoto')}
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={closeLightbox}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25"
              aria-label={t('common.close')}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <ViewTransition
            name={
              memory.visualMedia[0]?.id === lightboxPhoto.id
                ? `memory-cover-${memory.id}`
                : `memory-photo-${lightboxPhoto.id}`
            }
            share="juls-morph"
            default="none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPhoto.url}
              alt={lightboxPhoto.caption || memory.title || 'Recuerdo'}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[86dvh] max-w-[94vw] rounded-2xl object-contain shadow-2xl"
            />
          </ViewTransition>

          {lightboxPhoto.caption && (
            <p className="font-handwriting mt-4 text-center text-2xl text-white/90">
              {lightboxPhoto.caption}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={t('memories.deleteMemory')}
        description={t('memories.deleteConfirm')}
        confirmLabel={t('memories.deleteMemory')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        loading={isPending}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={handleConfirmDeleteMemory}
      />
    </div>
  )
}
