'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import {
  BookHeart,
  Loader2,
  MessageCircleHeart,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { deleteFamilyMessageAction, sendFamilyMessageAction } from '@/app/actions/chat'
import { useJuls } from '@/components/providers/juls-providers'
import type { HydratedChatMessage } from '@/lib/chat/service'
import { formatMemoryDate } from '@/lib/memories/date-utils'
import type { MemoryCardItem } from '@/lib/memories/service'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

interface FamilyChatClientProps {
  familyName: string
  initialMessages: HydratedChatMessage[]
  recentMemories: Pick<MemoryCardItem, 'id' | 'title' | 'happenedAt' | 'coverPhoto'>[]
  viewerProfileId: string
  viewerIsAdmin: boolean
  databaseConfigured: boolean
}

function formatMessageTime(iso: string, locale: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale === 'ca' ? 'ca-ES' : locale === 'en' ? 'en-US' : 'es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function FamilyChatClient({
  familyName,
  initialMessages,
  recentMemories,
  viewerProfileId,
  viewerIsAdmin,
  databaseConfigured,
}: FamilyChatClientProps) {
  const { t, locale } = useJuls()
  const [messages, setMessages] = useState<HydratedChatMessage[]>(initialMessages)
  const [draft, setDraft] = useState('')
  const [sharedMemoryId, setSharedMemoryId] = useState<string | null>(null)
  const [memoryPickerOpen, setMemoryPickerOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const listEndRef = useRef<HTMLDivElement | null>(null)
  const latestIsoRef = useRef<string | null>(
    initialMessages.length > 0 ? initialMessages[initialMessages.length - 1].createdAt : null,
  )

  useEffect(() => {
    latestIsoRef.current = messages.length > 0 ? messages[messages.length - 1].createdAt : null
  }, [messages])

  const scrollToBottom = useCallback((smooth = true) => {
    listEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  useEffect(() => {
    scrollToBottom(false)
  }, [scrollToBottom])

  // Gentle Neon polling every 3.5s ONLY while the page is open & visible
  useEffect(() => {
    if (!databaseConfigured) return
    let cancelled = false

    const poll = async () => {
      if (cancelled || document.visibilityState !== 'visible') return
      try {
        const after = latestIsoRef.current
        const url = after
          ? `/api/chat/messages?after=${encodeURIComponent(after)}`
          : '/api/chat/messages'
        const res = await fetch(url, { cache: 'no-store' })
        if (!res.ok) return
        const data = (await res.json()) as { messages?: HydratedChatMessage[] }
        const incoming = data.messages ?? []
        if (incoming.length === 0 || cancelled) return

        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id))
          const fresh = incoming.filter((m) => !existingIds.has(m.id))
          if (fresh.length === 0) return prev
          return [...prev, ...fresh]
        })
        setTimeout(() => scrollToBottom(true), 60)
      } catch {
        // Ignore transient network hiccups
      }
    }

    const interval = window.setInterval(poll, 3500)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void poll()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [databaseConfigured, scrollToBottom])

  const selectedSharedMemory = useMemo(
    () => recentMemories.find((m) => m.id === sharedMemoryId) ?? null,
    [recentMemories, sharedMemoryId],
  )

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault()
    const content = draft.trim()
    if (!content) return
    if (!databaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }

    const memId = sharedMemoryId
    setDraft('')
    setSharedMemoryId(null)

    startTransition(async () => {
      const res = await sendFamilyMessageAction({
        content,
        sharedMemoryId: memId,
      })
      if (!res.ok) {
        setDraft(content)
        setSharedMemoryId(memId)
        toast.error(res.error)
        return
      }
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev
        return [...prev, res.message]
      })
      setTimeout(() => scrollToBottom(true), 50)
    })
  }

  const handleConfirmDelete = () => {
    if (!deletingId) return
    const targetId = deletingId
    startTransition(async () => {
      const res = await deleteFamilyMessageAction(targetId)
      setDeletingId(null)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setMessages((prev) => prev.filter((m) => m.id !== targetId))
    })
  }

  // Group messages by day key (YYYY-MM-DD) for warm date dividers
  const groupedMessages = useMemo(() => {
    const groups: { dayKey: string; items: HydratedChatMessage[] }[] = []
    for (const msg of messages) {
      const dayKey = msg.createdAt.slice(0, 10)
      const last = groups[groups.length - 1]
      if (last && last.dayKey === dayKey) {
        last.items.push(msg)
      } else {
        groups.push({ dayKey, items: [msg] })
      }
    }
    return groups
  }, [messages])

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-editorial flex items-center gap-2 text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
            <MessageCircleHeart className="h-7 w-7 text-[var(--accent)]" />
            {t('chat.title')}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {t('chat.subtitle', { family: familyName })}
          </p>
        </div>

        <Badge tone="sage" className="gap-1.5">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--sage)]" />
          {t('chat.liveBadge')}
        </Badge>
      </div>

      {/* Main Cozy Chat Card */}
      <Card className="flex h-[min(68dvh,640px)] flex-col overflow-hidden p-0">
        {/* Scrollable Message Thread */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-warm-tint)] text-[var(--accent)]">
                <MessageCircleHeart className="h-6 w-6" />
              </span>
              <p className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
                {t('chat.emptyTitle')}
              </p>
              <p className="max-w-sm text-sm text-[var(--ink-secondary)]">
                {t('chat.emptySubtitle')}
              </p>
            </div>
          ) : (
            groupedMessages.map((group) => (
              <div key={group.dayKey} className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-[var(--border-soft)]" />
                  <span className="rounded-full bg-[var(--bg-surface-muted)]/80 px-3 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                    {formatMemoryDate(group.dayKey, 'day', locale)}
                  </span>
                  <div className="h-px flex-1 bg-[var(--border-soft)]" />
                </div>

                {group.items.map((msg) => {
                  const isMine = msg.authorProfileId === viewerProfileId
                  const canDelete = viewerIsAdmin || isMine

                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        'group flex items-end gap-2.5',
                        isMine ? 'flex-row-reverse' : 'flex-row',
                      )}
                    >
                      <MemberAvatar
                        avatarUrl={msg.authorAvatarUrl}
                        emoji={msg.authorEmoji}
                        name={msg.authorName}
                        size="sm"
                        className="mb-1"
                      />

                      <div
                        className={cn(
                          'max-w-[82%] space-y-1.5 sm:max-w-[70%]',
                          isMine ? 'items-end' : 'items-start',
                        )}
                      >
                        <div
                          className={cn(
                            'flex items-center gap-2 px-1 text-[11px] text-[var(--ink-muted)]',
                            isMine ? 'justify-end' : 'justify-start',
                          )}
                        >
                          {!isMine && (
                            <span className="font-semibold text-[var(--ink-secondary)]">
                              {msg.authorName}
                            </span>
                          )}
                          <span>{formatMessageTime(msg.createdAt, locale)}</span>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeletingId(msg.id)}
                              aria-label={t('chat.deleteTitle')}
                              className="cursor-pointer opacity-70 transition-opacity hover:text-[#B84A39] sm:opacity-0 sm:group-hover:opacity-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>

                        <div
                          className={cn(
                            'rounded-2xl border px-4 py-2.5 text-sm leading-relaxed shadow-2xs',
                            isMine
                              ? 'rounded-br-md border-[var(--accent)]/35 bg-[var(--accent)]/14 text-[var(--ink-primary)]'
                              : 'rounded-bl-md border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/60 text-[var(--ink-primary)]',
                          )}
                        >
                          {msg.sharedMemory && (
                            <Link
                              href={`/album/${msg.sharedMemory.id}`}
                              className="mb-2 flex items-center gap-2.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-2 transition-colors hover:border-[var(--accent)]/60"
                            >
                              {msg.sharedMemory.thumbUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={msg.sharedMemory.thumbUrl}
                                  alt={msg.sharedMemory.title || 'Recuerdo'}
                                  className="h-11 w-11 shrink-0 rounded-lg object-cover"
                                />
                              ) : (
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-warm-tint)] text-[var(--accent)]">
                                  <BookHeart className="h-4 w-4" />
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                                  {msg.sharedMemory.title || t('chat.sharedMemoryFallback')}
                                </p>
                                <p className="text-[10px] text-[var(--ink-muted)]">
                                  {formatMemoryDate(msg.sharedMemory.happenedAt, 'day', locale)}
                                </p>
                              </div>
                            </Link>
                          )}
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ))
          )}
          <div ref={listEndRef} />
        </div>

        {/* Selected shared memory preview chip */}
        {selectedSharedMemory && (
          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/55 px-4 py-2 text-xs">
            <span className="inline-flex min-w-0 items-center gap-2 text-[var(--ink-primary)]">
              <BookHeart className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              <span className="truncate font-medium">
                {selectedSharedMemory.title ||
                  formatMemoryDate(selectedSharedMemory.happenedAt, 'day', locale)}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setSharedMemoryId(null)}
              className="cursor-pointer rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]"
              aria-label={t('common.close')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Composer Bar */}
        <form
          onSubmit={handleSend}
          className="flex items-end gap-2 border-t border-[var(--border-soft)] bg-[var(--bg-surface)] p-3 sm:p-4"
        >
          {recentMemories.length > 0 && (
            <Popover open={memoryPickerOpen} onOpenChange={setMemoryPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant={sharedMemoryId ? 'secondary' : 'outline'}
                  title={t('chat.shareMemoryButton')}
                  aria-label={t('chat.shareMemoryButton')}
                >
                  <BookHeart className="h-4 w-4 text-[var(--accent)]" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 space-y-2 p-3">
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  {t('chat.shareMemoryTitle')}
                </p>
                <div className="max-h-56 space-y-1 overflow-y-auto">
                  {recentMemories.slice(0, 12).map((mem) => (
                    <button
                      key={mem.id}
                      type="button"
                      onClick={() => {
                        setSharedMemoryId(mem.id)
                        setMemoryPickerOpen(false)
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors hover:bg-[var(--bg-warm-tint)]"
                    >
                      {mem.coverPhoto?.thumbUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={mem.coverPhoto.thumbUrl}
                          alt={mem.title || 'Recuerdo'}
                          className="h-9 w-9 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface-muted)] text-[var(--accent)]">
                          <BookHeart className="h-4 w-4" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-[var(--ink-primary)]">
                          {mem.title || t('chat.sharedMemoryFallback')}
                        </p>
                        <p className="text-[10px] text-[var(--ink-muted)]">
                          {formatMemoryDate(mem.happenedAt, 'day', locale)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}

          <textarea
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            placeholder={t('chat.placeholder')}
            className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
          />

          <Button type="submit" disabled={isPending || !draft.trim()}>
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">{t('chat.sendButton')}</span>
          </Button>
        </form>
      </Card>

      <ConfirmDialog
        open={Boolean(deletingId)}
        title={t('chat.deleteTitle')}
        description={t('chat.deleteConfirm')}
        confirmLabel={t('chat.deleteTitle')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        loading={isPending}
        onCancel={() => setDeletingId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
