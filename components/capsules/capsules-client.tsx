'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import { MorphIcon } from 'morphicons/react'
import { Lock as LockIcon, LockOpen as LockOpenIcon } from 'lucide'
import {
  Calendar,
  Camera,
  Hourglass,
  Loader2,
  Lock,
  LockOpen,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createTimeCapsuleAction,
  deleteTimeCapsuleAction,
  openTimeCapsuleAction,
} from '@/app/actions/capsules'
import { useJuls } from '@/components/providers/juls-providers'
import {
  WAX_SEAL_COLORS,
  getDaysUntilUnlock,
} from '@/lib/capsules/capsule-utils'
import { DEFAULT_PHOTO_EDITS, renderEditedPhoto } from '@/lib/media/image-processor'
import { formatMemoryDate } from '@/lib/memories/date-utils'
import type { HydratedCapsuleItem } from '@/lib/capsules/service'
import type { FamilyProfileRow } from '@/lib/family/context'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CozyRichEditor } from '@/components/ui/cozy-rich-editor'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { RichTextContent } from '@/components/ui/rich-text-content'
import { cn } from '@/lib/utils'

interface CapsulesClientProps {
  capsules: HydratedCapsuleItem[]
  profiles: FamilyProfileRow[]
  viewerProfileId: string
  viewerIsAdmin: boolean
  databaseConfigured: boolean
}

function defaultOneYearFromNow(): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString().slice(0, 10)
}

async function uploadCapsulePhoto(capsuleId: string, file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const processed = await renderEditedPhoto(objectUrl, DEFAULT_PHOTO_EDITS)
    URL.revokeObjectURL(processed.previewUrl)

    const filename = `capsule-${crypto.randomUUID()}.${processed.extension}`
    const presignRes = await fetch('/api/media/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memoryId: capsuleId,
        filename,
        contentType: processed.mimeType,
        sizeBytes: processed.fullBlob.size,
      }),
    })

    if (!presignRes.ok) {
      throw new Error('No se pudo preparar la subida de la foto secreta.')
    }

    const { key, uploadUrl } = (await presignRes.json()) as { key: string; uploadUrl: string }
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': processed.mimeType },
      body: processed.fullBlob,
    })

    if (!putRes.ok) {
      throw new Error('Error al subir la foto a Cloudflare R2.')
    }
    return key
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function CapsulesClient({
  capsules,
  profiles,
  viewerProfileId,
  viewerIsAdmin,
  databaseConfigured,
}: CapsulesClientProps) {
  const { t, locale } = useJuls()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [sealLabel, setSealLabel] = useState('')
  const [unlockDate, setUnlockDate] = useState(() => defaultOneYearFromNow())
  const [sealColor, setSealColor] = useState<string>(WAX_SEAL_COLORS[0].hex)
  const [recipientIds, setRecipientIds] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [submitting, setSubmitting] = useState(false)

  const [breakingId, setBreakingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const readyCapsules = capsules.filter((c) => c.state === 'ready')
  const sealedCapsules = capsules.filter((c) => c.state === 'sealed')
  const openedCapsules = capsules.filter((c) => c.state === 'opened')

  const toggleRecipient = (id: string) => {
    setRecipientIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!databaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }
    setSubmitting(true)
    const capsuleId = crypto.randomUUID()

    try {
      const mediaKeys: string[] = []
      for (const file of selectedFiles.slice(0, 4)) {
        const key = await uploadCapsulePhoto(capsuleId, file)
        mediaKeys.push(key)
      }

      // Set unlock time to 00:00 local of the selected date
      const unlockIso = new Date(`${unlockDate}T00:00:00`).toISOString()

      const res = await createTimeCapsuleAction({
        id: capsuleId,
        title: title.trim(),
        sealLabel: sealLabel.trim(),
        sealColor,
        unlockAt: unlockIso,
        message: message.trim(),
        recipientProfileIds: recipientIds,
        mediaKeys,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(t('capsules.createdToast'))
      setCreateOpen(false)
      setTitle('')
      setSealLabel('')
      setMessage('')
      setRecipientIds([])
      setSelectedFiles([])
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo sellar la cápsula.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleBreakSeal = (capsuleId: string) => {
    setBreakingId(capsuleId)
    startTransition(async () => {
      // Brief pause so the wax-seal crack animation is tangible
      await new Promise((resolve) => setTimeout(resolve, 420))
      const res = await openTimeCapsuleAction(capsuleId)
      setBreakingId(null)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('capsules.openedToast'))
      router.refresh()
    })
  }

  const handleConfirmDelete = () => {
    if (!deletingId) return
    startTransition(async () => {
      const res = await deleteTimeCapsuleAction(deletingId)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setDeletingId(null)
      toast.success(t('capsules.deletedToast'))
      router.refresh()
    })
  }

  const renderEnvelopeCard = (capsule: HydratedCapsuleItem) => {
    const canDelete = viewerIsAdmin || capsule.authorProfileId === viewerProfileId
    const daysLeft = getDaysUntilUnlock(capsule.unlockAt)
    const isBreaking = breakingId === capsule.id

    return (
      <Card
        key={capsule.id}
        className={cn(
          'relative overflow-hidden p-6 transition-all',
          capsule.state === 'ready' && 'border-[var(--accent)] bg-[var(--bg-warm-tint)]/60',
          capsule.state === 'sealed' && 'bg-[var(--bg-surface)]',
        )}
      >
        {/* Subtle decorative envelope fold line for sealed/ready capsules */}
        {capsule.state !== 'opened' && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-transparent via-[var(--border-strong)] to-transparent opacity-60" />
        )}

        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {capsule.state === 'sealed' && (
                <Badge tone="muted">
                  <Lock className="h-3 w-3" />
                  {t('capsules.sealedBadge')}
                </Badge>
              )}
              {capsule.state === 'ready' && (
                <Badge tone="accent">
                  <Sparkles className="h-3 w-3" />
                  {t('capsules.readyBadge')}
                </Badge>
              )}
              {capsule.state === 'opened' && (
                <Badge tone="sage">
                  <LockOpen className="h-3 w-3" />
                  {t('capsules.openedBadge')}
                </Badge>
              )}
              <span className="text-xs text-[var(--ink-muted)]">
                {t('capsules.unlocksOn', {
                  date: formatMemoryDate(capsule.unlockAt.slice(0, 10), 'day', locale),
                })}
              </span>
            </div>

            <h3 className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
              {capsule.title}
            </h3>

            {capsule.sealLabel && (
              <p className="font-handwriting text-xl text-[var(--ink-secondary)]">
                {capsule.sealLabel}
              </p>
            )}
          </div>

          {/* Embossed Wax Seal */}
          <motion.div
            animate={
              isBreaking
                ? { scale: [1, 1.2, 0.2], rotate: [0, -14, 24], opacity: [1, 1, 0] }
                : capsule.state === 'ready'
                  ? { scale: [1, 1.06, 1] }
                  : undefined
            }
            transition={
              isBreaking
                ? { duration: 0.42 }
                : capsule.state === 'ready'
                  ? { duration: 2.4, repeat: Infinity }
                  : undefined
            }
            style={{ backgroundColor: capsule.sealColor }}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white shadow-md ring-4 ring-white/25"
          >
            <MorphIcon
              icon={capsule.state === 'opened' || isBreaking ? LockOpenIcon : LockIcon}
              size={20}
              spring="bouncy"
              reducedMotion="user"
            />
          </motion.div>
        </div>

        {/* Meta line */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <MemberAvatar emoji={capsule.authorEmoji} name={capsule.authorName} size="xs" />
            <span>{t('capsules.writtenBy', { name: capsule.authorName })}</span>
          </span>
          {capsule.recipientNames.length > 0 && (
            <span>· {t('capsules.forRecipients', { names: capsule.recipientNames.join(', ') })}</span>
          )}
          {capsule.openedByName && (
            <span>· {t('capsules.openedBy', { name: capsule.openedByName })}</span>
          )}
        </div>

        {/* State-specific content */}
        {capsule.state === 'sealed' && (
          <div className="mt-5 flex items-center justify-between rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-muted)]/55 px-4 py-3 text-xs text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Hourglass className="h-3.5 w-3.5 text-[var(--accent)]" />
              {daysLeft > 0
                ? t('capsules.daysLeft', { count: daysLeft })
                : t('capsules.hoursLeft')}
            </span>
            {canDelete && (
              <button
                type="button"
                onClick={() => setDeletingId(capsule.id)}
                className="cursor-pointer rounded-full p-1 text-[var(--ink-muted)] hover:text-[#B84A39]"
                aria-label={t('capsules.deleteTitle')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {capsule.state === 'ready' && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Button onClick={() => handleBreakSeal(capsule.id)} disabled={isPending}>
              <Sparkles className="h-4 w-4" />
              {isBreaking ? t('capsules.openingSeal') : t('capsules.breakSealButton')}
            </Button>
            {canDelete && (
              <Button variant="ghost" size="sm" onClick={() => setDeletingId(capsule.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}

        {capsule.state === 'opened' && (
          <div className="mt-5 space-y-4 border-t border-[var(--border-soft)] pt-4">
            {capsule.message && (
              <div className="rounded-2xl bg-[var(--bg-warm-tint)]/45 p-4">
                <RichTextContent content={capsule.message} className="text-sm text-[var(--ink-primary)]" />
              </div>
            )}

            {capsule.mediaUrls.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {capsule.mediaUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`${capsule.title} ${idx + 1}`}
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}

            {canDelete && (
              <div className="flex justify-end">
                <Button variant="ghost" size="sm" onClick={() => setDeletingId(capsule.id)}>
                  <Trash2 className="h-3.5 w-3.5 text-[#B84A39]" />
                  {t('capsules.deleteTitle')}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
            {t('capsules.title')}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--ink-secondary)]">{t('capsules.subtitle')}</p>
        </div>

        <Button size="lg" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('capsules.newButton')}
        </Button>
      </div>

      {capsules.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#B84A39] text-white shadow-md">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="font-editorial text-2xl font-semibold">{t('capsules.emptyTitle')}</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--ink-secondary)]">
            {t('capsules.emptySubtitle')}
          </p>
          <Button className="mt-6" size="lg" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('capsules.newButton')}
          </Button>
        </Card>
      ) : (
        <div className="space-y-10">
          {readyCapsules.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[var(--accent)]">
                {t('capsules.readySection')}
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                {readyCapsules.map(renderEnvelopeCard)}
              </div>
            </section>
          )}

          {sealedCapsules.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
                {t('capsules.sealedSection')}
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                {sealedCapsules.map(renderEnvelopeCard)}
              </div>
            </section>
          )}

          {openedCapsules.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
                {t('capsules.openedSection')}
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                {openedCapsules.map(renderEnvelopeCard)}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Create Capsule Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => !submitting && setCreateOpen(false)}
        >
          <Card
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-semibold">
                {t('capsules.createTitle')}
              </h2>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-surface-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cap-title">{t('capsules.titleLabel')}</Label>
                <Input
                  id="cap-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('capsules.titlePlaceholder')}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cap-seal">{t('capsules.sealLabel')}</Label>
                  <Input
                    id="cap-seal"
                    value={sealLabel}
                    onChange={(e) => setSealLabel(e.target.value)}
                    placeholder={t('capsules.sealPlaceholder')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cap-date" className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {t('capsules.unlockDateLabel')}
                  </Label>
                  <Input
                    id="cap-date"
                    type="date"
                    required
                    value={unlockDate}
                    onChange={(e) => setUnlockDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{t('capsules.sealColorLabel')}</Label>
                <div className="flex flex-wrap gap-2">
                  {WAX_SEAL_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSealColor(c.hex)}
                      style={{ backgroundColor: c.hex }}
                      className={cn(
                        'h-9 w-9 cursor-pointer rounded-full transition-transform',
                        sealColor === c.hex
                          ? 'scale-110 ring-2 ring-[var(--ink-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]'
                          : 'opacity-80 hover:opacity-100',
                      )}
                      aria-label={c.id}
                    />
                  ))}
                </div>
              </div>

              {profiles.length > 0 && (
                <div className="space-y-1.5">
                  <Label>{t('capsules.recipientsLabel')}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {profiles.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleRecipient(p.id)}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs',
                          recipientIds.includes(p.id)
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                            : 'border-[var(--border-soft)] bg-[var(--bg-surface)]',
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
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="cap-msg">{t('capsules.messageLabel')}</Label>
                <CozyRichEditor
                  id="cap-msg"
                  value={message}
                  onChange={setMessage}
                  placeholder={t('capsules.messagePlaceholder')}
                  minHeightClassName="min-h-[120px]"
                />
              </div>

              <div className="space-y-2">
                <Label>{t('capsules.photosLabel')}</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? [])
                    setSelectedFiles((prev) => [...prev, ...files].slice(0, 4))
                    e.target.value = ''
                  }}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {t('memories.addPhotos')} ({selectedFiles.length}/4)
                  </Button>
                  {selectedFiles.map((f, idx) => (
                    <Badge key={`${f.name}-${idx}`} tone="muted" className="gap-1">
                      <span className="max-w-[120px] truncate">{f.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                  disabled={submitting}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('capsules.sealing')}
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      {t('capsules.sealSubmit')}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingId)}
        title={t('capsules.deleteTitle')}
        description={t('capsules.deleteConfirm')}
        confirmLabel={t('capsules.deleteTitle')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        loading={isPending}
        onCancel={() => setDeletingId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
