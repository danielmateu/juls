'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Calendar,
  Camera,
  Loader2,
  MapPin,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { createMemoryAction } from '@/app/actions/memories'
import { useJuls } from '@/components/providers/juls-providers'
import { PhotoEditor } from '@/components/studio/photo-editor'
import { VoiceRecorder, type DraftVoiceNote } from '@/components/studio/voice-recorder'
import {
  DEFAULT_PHOTO_EDITS,
  extractPhotoDate,
  renderEditedPhoto,
  type PhotoEditState,
  type ProcessedPhotoResult,
} from '@/lib/media/image-processor'
import {
  MEMORY_MOODS,
  MEMORY_MOOD_EMOJI,
  MEMORY_PRECISIONS,
  getTodayIsoDate,
  type MemoryDatePrecision,
  type MemoryMood,
} from '@/lib/memories/date-utils'
import type { FamilyProfileRow } from '@/lib/family/context'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface DraftPhoto {
  id: string
  originalUrl: string
  previewUrl: string
  edits: PhotoEditState
  processed: ProcessedPhotoResult | null
  caption: string
}

interface MemoryComposerProps {
  profiles: FamilyProfileRow[]
  databaseConfigured: boolean
}

async function uploadBlobToR2(params: {
  memoryId: string
  filename: string
  blob: Blob
  contentType: string
}): Promise<string> {
  const presignRes = await fetch('/api/media/presign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      memoryId: params.memoryId,
      filename: params.filename,
      contentType: params.contentType,
      sizeBytes: params.blob.size,
    }),
  })

  if (!presignRes.ok) {
    const errData = (await presignRes.json().catch(() => ({}))) as { error?: string }
    throw new Error(errData.error || 'No se pudo preparar la subida del archivo.')
  }

  const { key, uploadUrl } = (await presignRes.json()) as { key: string; uploadUrl: string }

  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': params.contentType },
    body: params.blob,
  })

  if (!putRes.ok) {
    throw new Error('Error al subir el archivo a Cloudflare R2. Comprueba la política CORS.')
  }

  return key
}

export function MemoryComposer({ profiles, databaseConfigured }: MemoryComposerProps) {
  const { t } = useJuls()
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [photos, setPhotos] = useState<DraftPhoto[]>([])
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null)
  const [voiceNotes, setVoiceNotes] = useState<DraftVoiceNote[]>([])

  const [title, setTitle] = useState('')
  const [story, setStory] = useState('')
  const [happenedAt, setHappenedAt] = useState(() => getTodayIsoDate())
  const [exifHint, setExifHint] = useState(false)
  const [precision, setPrecision] = useState<MemoryDatePrecision>('day')
  const [locationName, setLocationName] = useState('')
  const [mood, setMood] = useState<MemoryMood>('warm')
  const [selectedPeople, setSelectedPeople] = useState<string[]>([])

  const [submitting, setSubmitting] = useState(false)
  const [statusLabel, setStatusLabel] = useState('')

  const activeEditingPhoto = photos.find((p) => p.id === editingPhotoId) ?? null

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return

    const remaining = Math.max(0, 6 - photos.length)
    const slice = files.slice(0, remaining)

    // Try extracting EXIF date from the first newly added photo
    if (photos.length === 0 && slice[0]) {
      const detected = await extractPhotoDate(slice[0])
      if (detected) {
        setHappenedAt(detected)
        setExifHint(true)
      }
    }

    const nextDrafts: DraftPhoto[] = slice.map((file) => {
      const url = URL.createObjectURL(file)
      return {
        id: crypto.randomUUID(),
        originalUrl: url,
        previewUrl: url,
        edits: { ...DEFAULT_PHOTO_EDITS, adjustments: { ...DEFAULT_PHOTO_EDITS.adjustments } },
        processed: null,
        caption: '',
      }
    })

    setPhotos((prev) => [...prev, ...nextDrafts])
  }

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const found = prev.find((p) => p.id === id)
      if (found) {
        URL.revokeObjectURL(found.originalUrl)
        if (found.previewUrl !== found.originalUrl) {
          URL.revokeObjectURL(found.previewUrl)
        }
      }
      return prev.filter((p) => p.id !== id)
    })
  }

  const togglePerson = (profileId: string) => {
    setSelectedPeople((prev) =>
      prev.includes(profileId) ? prev.filter((id) => id !== profileId) : [...prev, profileId],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!title.trim() && !story.trim() && photos.length === 0 && voiceNotes.length === 0) {
      toast.error(t('memories.atLeastOneContent'))
      return
    }

    if (!databaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }

    setSubmitting(true)
    const memoryId = crypto.randomUUID()

    try {
      const uploadedMedia: {
        kind: 'photo' | 'audio'
        storageKey: string
        thumbKey?: string | null
        caption: string
        width?: number | null
        height?: number | null
        durationSeconds?: number | null
        filterApplied: string
        sortOrder: number
      }[] = []

      if (photos.length > 0 || voiceNotes.length > 0) {
        setStatusLabel(t('memories.uploadingStatus'))
      }

      // 1. Compress (if not already rendered by Studio) & upload photos to private R2
      for (let i = 0; i < photos.length; i++) {
        const draft = photos[i]
        const processed =
          draft.processed ?? (await renderEditedPhoto(draft.originalUrl, draft.edits))

        const fileBase = crypto.randomUUID()
        const [storageKey, thumbKey] = await Promise.all([
          uploadBlobToR2({
            memoryId,
            filename: `${fileBase}.${processed.extension}`,
            blob: processed.fullBlob,
            contentType: processed.mimeType,
          }),
          uploadBlobToR2({
            memoryId,
            filename: `${fileBase}-thumb.${processed.extension}`,
            blob: processed.thumbBlob,
            contentType: processed.mimeType,
          }),
        ])

        uploadedMedia.push({
          kind: 'photo',
          storageKey,
          thumbKey,
          caption: draft.caption.trim(),
          width: processed.width,
          height: processed.height,
          filterApplied: draft.edits.filterId,
          sortOrder: i,
        })
      }

      // 2. Upload voice notes to private R2
      for (let i = 0; i < voiceNotes.length; i++) {
        const note = voiceNotes[i]
        const storageKey = await uploadBlobToR2({
          memoryId,
          filename: `voice-${crypto.randomUUID()}.${note.extension}`,
          blob: note.blob,
          contentType: note.mimeType,
        })

        uploadedMedia.push({
          kind: 'audio',
          storageKey,
          thumbKey: null,
          caption: note.caption.trim(),
          durationSeconds: note.durationSeconds,
          filterApplied: 'original',
          sortOrder: photos.length + i,
        })
      }

      setStatusLabel(t('memories.savingStatus'))
      const res = await createMemoryAction({
        id: memoryId,
        title: title.trim(),
        story: story.trim(),
        happenedAt,
        happenedPrecision: precision,
        locationName: locationName.trim(),
        mood,
        peopleIds: selectedPeople,
        media: uploadedMedia,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(t('memories.savedToast'))
      router.push(`/album/${res.memoryId}`)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo guardar el recuerdo.')
    } finally {
      setSubmitting(false)
      setStatusLabel('')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/album"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('memories.detailBack')}
        </Link>
        <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
          {t('memories.newTitle')}
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">{t('memories.newSubtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Photos + Studio */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Label className="text-base font-semibold">{t('memories.photosLabel')}</Label>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                {t('memories.photosHint')}
              </p>
            </div>
            {photos.length < 6 && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFilesSelected}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="h-4 w-4 text-[var(--accent)]" />
                  {t('memories.addPhotos')}
                </Button>
              </>
            )}
          </div>

          {photos.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="space-y-2.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-3"
                >
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--bg-surface)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt={photo.caption || 'Foto'}
                      className="h-full w-full object-cover"
                    />
                    {photo.edits.filterId !== 'original' && (
                      <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        {t(`studio.filters.${photo.edits.filterId}`)}
                      </span>
                    )}
                  </div>

                  <Input
                    value={photo.caption}
                    onChange={(e) =>
                      setPhotos((prev) =>
                        prev.map((p) => (p.id === photo.id ? { ...p, caption: e.target.value } : p)),
                      )
                    }
                    placeholder={t('memories.photoCaptionPlaceholder')}
                    className="h-9 text-xs"
                  />

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setEditingPhotoId(photo.id)}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                      {t('memories.editPhoto')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemovePhoto(photo.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Voice Notes */}
        <Card className="space-y-3">
          <div>
            <Label className="text-base font-semibold">{t('memories.voiceLabel')}</Label>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{t('memories.voiceHint')}</p>
          </div>
          <VoiceRecorder
            notes={voiceNotes}
            onAdd={(note) => setVoiceNotes((prev) => [...prev, note])}
            onRemove={(id) =>
              setVoiceNotes((prev) => {
                const target = prev.find((n) => n.id === id)
                if (target) URL.revokeObjectURL(target.previewUrl)
                return prev.filter((n) => n.id !== id)
              })
            }
            onCaptionChange={(id, caption) =>
              setVoiceNotes((prev) => prev.map((n) => (n.id === id ? { ...n, caption } : n)))
            }
          />
        </Card>

        {/* Story, Date, Place, Mood */}
        <Card className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mem-title">{t('memories.titleLabel')}</Label>
            <Input
              id="mem-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('memories.titlePlaceholder')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mem-story">{t('memories.storyLabel')}</Label>
            <textarea
              id="mem-story"
              rows={5}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              placeholder={t('memories.storyPlaceholder')}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="mem-date" className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                {t('memories.dateLabel')}
              </Label>
              <Input
                id="mem-date"
                type="date"
                required
                value={happenedAt}
                onChange={(e) => {
                  setHappenedAt(e.target.value)
                  setExifHint(false)
                }}
              />
              {exifHint && (
                <p className="inline-flex items-center gap-1 text-[11px] text-[var(--sage)]">
                  <Sparkles className="h-3 w-3" />
                  {t('memories.exifDetected')}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mem-precision">{t('memories.precisionLabel')}</Label>
              <select
                id="mem-precision"
                value={precision}
                onChange={(e) => setPrecision(e.target.value as MemoryDatePrecision)}
                className="flex h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              >
                {MEMORY_PRECISIONS.map((p) => (
                  <option key={p} value={p}>
                    {t(`memories.precision.${p}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mem-location" className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                {t('memories.locationLabel')}
              </Label>
              <Input
                id="mem-location"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder={t('memories.locationPlaceholder')}
              />
            </div>
          </div>

          {/* Mood */}
          <div className="space-y-2">
            <Label>{t('memories.moodLabel')}</Label>
            <div className="flex flex-wrap gap-2">
              {MEMORY_MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(m)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    mood === m
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]',
                  )}
                >
                  <span>{MEMORY_MOOD_EMOJI[m]}</span>
                  <span>{t(`memories.moods.${m}`)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* People Tagging (including non-account profiles) */}
          {profiles.length > 0 && (
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
                {t('memories.peopleLabel')}
              </Label>
              <p className="text-xs text-[var(--ink-secondary)]">{t('memories.peopleHint')}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {profiles.map((p) => {
                  const selected = selectedPeople.includes(p.id)
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePerson(p.id)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all',
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                          : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
                      )}
                    >
                      <span>{p.avatar_emoji || '🌿'}</span>
                      <span>{p.display_name}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {submitting && statusLabel && (
            <Badge tone="warm" className="px-3 py-1">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {statusLabel}
            </Badge>
          )}
          <Button type="submit" size="lg" disabled={submitting}>
            {submitting ? t('common.saving') : t('memories.publishButton')}
          </Button>
        </div>
      </form>

      {/* Instagram-style Cozy Photo Studio Modal */}
      {activeEditingPhoto && (
        <PhotoEditor
          originalUrl={activeEditingPhoto.originalUrl}
          initialEdits={activeEditingPhoto.edits}
          onClose={() => setEditingPhotoId(null)}
          onApply={(edits, processed) => {
            setPhotos((prev) =>
              prev.map((p) => {
                if (p.id !== activeEditingPhoto.id) return p
                if (p.previewUrl !== p.originalUrl) {
                  URL.revokeObjectURL(p.previewUrl)
                }
                return {
                  ...p,
                  edits,
                  processed,
                  previewUrl: processed.previewUrl,
                }
              }),
            )
            setEditingPhotoId(null)
          }}
        />
      )}
    </div>
  )
}
