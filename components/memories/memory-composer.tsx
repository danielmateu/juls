'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Film,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Mic,
  MoreHorizontal,
  Play,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Users,
  Video,
} from 'lucide-react'
import { toast } from 'sonner'
import { createMemoryAction, updateMemoryAction } from '@/app/actions/memories'
import { useJuls } from '@/components/providers/juls-providers'
import { PhotoEditor } from '@/components/studio/photo-editor'
import { CameraCaptureModal } from '@/components/studio/camera-capture-modal'
import { VideoTrimmer } from '@/components/studio/video-trimmer'
import { VoiceRecorder, type DraftVoiceNote } from '@/components/studio/voice-recorder'
import {
  DEFAULT_PHOTO_EDITS,
  extractPhotoDate,
  renderEditedPhoto,
  type PhotoEditState,
  type ProcessedPhotoResult,
} from '@/lib/media/image-processor'
import {
  extractVideoPoster,
  formatMediaDuration,
  validateVideoFile,
  type VideoPosterResult,
} from '@/lib/media/video-processor'
import {
  MEMORY_MOODS,
  MEMORY_PRECISIONS,
  getTodayIsoDate,
  type MemoryDatePrecision,
  type MemoryMood,
} from '@/lib/memories/date-utils'
import { MemoryMoodIcon } from '@/components/memories/memory-icons'
import type { FamilyProfileRow } from '@/lib/family/context'
import type { MemoryVisibility } from '@/lib/family/permissions'
import type { MemoryDetailItem } from '@/lib/memories/service'
import { richTextToPlainText } from '@/lib/rich-text'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { CozyRichEditor } from '@/components/ui/cozy-rich-editor'
import { DatePicker } from '@/components/ui/date-picker'
import { Input, Label } from '@/components/ui/input'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface DraftPhoto {
  id: string
  existingMediaId?: string
  savedFilterApplied?: string
  originalUrl: string
  previewUrl: string
  edits: PhotoEditState
  processed: ProcessedPhotoResult | null
  caption: string
}

interface ExistingVideoDraft {
  id: string
  url: string | null
  thumbUrl: string | null
  durationSeconds: number | null
  caption: string
}

interface ExistingVoiceDraft {
  id: string
  url: string | null
  durationSeconds: number | null
  caption: string
  transcript: string
}

interface DraftVideo {
  id: string
  file: File
  mimeType: string
  extension: 'mp4' | 'webm' | 'mov'
  poster: VideoPosterResult
  caption: string
}

interface MemoryComposerProps {
  profiles: FamilyProfileRow[]
  databaseConfigured: boolean
  initialMemory?: MemoryDetailItem
  maxPhotos?: number
  canUseAiStudio?: boolean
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

export function MemoryComposer({
  profiles,
  databaseConfigured,
  initialMemory,
  maxPhotos = 6,
  canUseAiStudio = false,
}: MemoryComposerProps) {
  const isEditing = Boolean(initialMemory)
  const { t } = useJuls()
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const photoCameraInputRef = useRef<HTMLInputElement | null>(null)
  const videoInputRef = useRef<HTMLInputElement | null>(null)
  const videoCameraInputRef = useRef<HTMLInputElement | null>(null)

  const [photos, setPhotos] = useState<DraftPhoto[]>(() =>
    (initialMemory?.photos ?? []).map((p) => ({
      id: p.id,
      existingMediaId: p.id,
      savedFilterApplied: p.filterApplied,
      originalUrl: `/api/media/proxy?mediaId=${encodeURIComponent(p.id)}`,
      previewUrl: p.thumbUrl ?? p.url ?? `/api/media/proxy?mediaId=${encodeURIComponent(p.id)}`,
      edits: { ...DEFAULT_PHOTO_EDITS, adjustments: { ...DEFAULT_PHOTO_EDITS.adjustments } },
      processed: null,
      caption: p.caption,
    })),
  )
  const [existingVideos, setExistingVideos] = useState<ExistingVideoDraft[]>(() =>
    (initialMemory?.videos ?? []).map((v) => ({
      id: v.id,
      url: v.url,
      thumbUrl: v.thumbUrl,
      durationSeconds: v.durationSeconds,
      caption: v.caption,
    })),
  )
  const [videos, setVideos] = useState<DraftVideo[]>([])
  const [existingVoiceNotes, setExistingVoiceNotes] = useState<ExistingVoiceDraft[]>(() =>
    (initialMemory?.voiceNotes ?? []).map((v) => ({
      id: v.id,
      url: v.url,
      durationSeconds: v.durationSeconds,
      caption: v.caption,
      transcript: v.transcript,
    })),
  )
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null)
  const [openPhotoMenuId, setOpenPhotoMenuId] = useState<string | null>(null)
  const [trimmingTarget, setTrimmingTarget] = useState<{
    existingVideoId?: string
    file: File
    oversized: boolean
  } | null>(null)
  const [cameraModalMode, setCameraModalMode] = useState<'photo' | 'video' | null>(null)
  const [voiceNotes, setVoiceNotes] = useState<DraftVoiceNote[]>([])

  const [title, setTitle] = useState(() => initialMemory?.title ?? '')
  const [story, setStory] = useState(() => initialMemory?.story ?? '')
  const [happenedAt, setHappenedAt] = useState(
    () => initialMemory?.happenedAt ?? getTodayIsoDate(),
  )
  const [exifHint, setExifHint] = useState(false)
  const [precision, setPrecision] = useState<MemoryDatePrecision>(
    () => initialMemory?.happenedPrecision ?? 'day',
  )
  const [locationName, setLocationName] = useState(() => initialMemory?.locationName ?? '')
  const [mood, setMood] = useState<MemoryMood>(() => initialMemory?.mood ?? 'warm')
  const [visibility, setVisibility] = useState<MemoryVisibility>(
    () => initialMemory?.visibility ?? 'family',
  )
  const [selectedPeople, setSelectedPeople] = useState<string[]>(() =>
    (initialMemory?.people ?? []).map((p) => p.id),
  )

  const [submitting, setSubmitting] = useState(false)
  const [statusLabel, setStatusLabel] = useState('')

  const activeEditingPhoto = photos.find((p) => p.id === editingPhotoId) ?? null
  const totalVideoCount = existingVideos.length + videos.length

  const addPhotoFiles = async (files: File[]) => {
    if (files.length === 0) return

    const remaining = Math.max(0, maxPhotos - photos.length)
    if (remaining === 0) {
      toast.info(t('memories.photoLimitReached', { max: maxPhotos }))
      return
    }
    const slice = files.slice(0, remaining)
    if (files.length > remaining) {
      toast.info(t('memories.photoLimitTrimmed', { max: maxPhotos }))
    }

    // Try extracting EXIF date from the first newly added photo (create mode only)
    if (!isEditing && photos.length === 0 && slice[0]) {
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

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    await addPhotoFiles(files)
  }

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const found = prev.find((p) => p.id === id)
      if (found) {
        if (!found.existingMediaId && found.originalUrl.startsWith('blob:')) {
          URL.revokeObjectURL(found.originalUrl)
        }
        if (found.previewUrl !== found.originalUrl && found.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(found.previewUrl)
        }
      }
      return prev.filter((p) => p.id !== id)
    })
  }

  const handleSetPhotoAsCover = (id: string) => {
    setPhotos((prev) => {
      const idx = prev.findIndex((p) => p.id === id)
      if (idx <= 0) return prev
      const next = [...prev]
      const [picked] = next.splice(idx, 1)
      next.unshift(picked)
      return next
    })
  }

  const handleMovePhoto = (id: string, delta: -1 | 1) => {
    setPhotos((prev) => {
      const idx = prev.findIndex((p) => p.id === id)
      const target = idx + delta
      if (idx < 0 || target < 0 || target >= prev.length) return prev
      const next = [...prev]
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next
    })
  }

  const addVideoFiles = async (files: File[]) => {
    if (files.length === 0) return

    const remaining = Math.max(0, 2 - totalVideoCount)
    const slice = files.slice(0, remaining)

    const drafts: DraftVideo[] = []
    for (const file of slice) {
      const check = validateVideoFile(file)
      if (!check.ok) {
        toast.error(
          check.reason === 'too_large'
            ? t('memories.videoTooLarge')
            : t('memories.videoUnsupported'),
        )
        continue
      }
      // If video exceeds 40 MB, open the in-app cozy Video Trimmer automatically!
      if (check.needsTrim) {
        setTrimmingTarget({ file, oversized: true })
        continue
      }
      const poster = await extractVideoPoster(file)
      drafts.push({
        id: crypto.randomUUID(),
        file,
        mimeType: check.mimeType,
        extension: check.extension,
        poster,
        caption: '',
      })
    }

    if (drafts.length > 0) {
      setVideos((prev) => [...prev, ...drafts])
    }
  }

  const handleVideosSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    await addVideoFiles(files)
  }

  const isTouchMobile = () =>
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

  const handleOpenPhotoCamera = () => {
    if (isTouchMobile()) {
      photoCameraInputRef.current?.click()
    } else {
      setCameraModalMode('photo')
    }
  }

  const handleOpenVideoCamera = () => {
    if (isTouchMobile()) {
      videoCameraInputRef.current?.click()
    } else {
      setCameraModalMode('video')
    }
  }

  const handleRemoveVideo = (id: string) => {
    setVideos((prev) => {
      const target = prev.find((v) => v.id === id)
      if (target?.poster.posterPreviewUrl) {
        URL.revokeObjectURL(target.poster.posterPreviewUrl)
      }
      return prev.filter((v) => v.id !== id)
    })
  }

  const togglePerson = (profileId: string) => {
    setSelectedPeople((prev) =>
      prev.includes(profileId) ? prev.filter((id) => id !== profileId) : [...prev, profileId],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (
      !title.trim() &&
      !richTextToPlainText(story) &&
      photos.length === 0 &&
      existingVideos.length === 0 &&
      videos.length === 0 &&
      existingVoiceNotes.length === 0 &&
      voiceNotes.length === 0
    ) {
      toast.error(t('memories.atLeastOneContent'))
      return
    }

    if (!databaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }

    setSubmitting(true)
    const memoryId = initialMemory?.id ?? crypto.randomUUID()

    try {
      const keptMedia: { id: string; caption: string; sortOrder: number }[] = []
      const uploadedMedia: {
        kind: 'photo' | 'audio' | 'video'
        storageKey: string
        thumbKey?: string | null
        caption: string
        width?: number | null
        height?: number | null
        durationSeconds?: number | null
        filterApplied: string
        sortOrder: number
      }[] = []

      const needsUpload =
        photos.some((p) => !p.existingMediaId || Boolean(p.processed)) ||
        videos.length > 0 ||
        voiceNotes.length > 0

      if (needsUpload) {
        setStatusLabel(t('memories.uploadingStatus'))
      }

      // 1. Photos: keep untouched existing ones; upload new or Studio re-edited ones
      const photosToUploadCount = photos.filter(
        (p) => !p.existingMediaId || Boolean(p.processed),
      ).length
      let uploadedPhotoIdx = 0

      for (let i = 0; i < photos.length; i++) {
        const draft = photos[i]
        if (draft.existingMediaId && !draft.processed) {
          keptMedia.push({
            id: draft.existingMediaId,
            caption: draft.caption.trim(),
            sortOrder: i,
          })
          continue
        }

        uploadedPhotoIdx += 1
        if (photosToUploadCount > 1) {
          setStatusLabel(
            t('memories.uploadingPhotoProgress', {
              current: uploadedPhotoIdx,
              total: photosToUploadCount,
            }),
          )
        }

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

      // 2a. Keep remaining existing videos
      for (let i = 0; i < existingVideos.length; i++) {
        const existing = existingVideos[i]
        keptMedia.push({
          id: existing.id,
          caption: existing.caption.trim(),
          sortOrder: photos.length + i,
        })
      }

      // 2b. Upload newly added short videos + WebP poster frame to private R2
      for (let i = 0; i < videos.length; i++) {
        const draft = videos[i]
        const base = `video-${crypto.randomUUID()}`
        const storageKey = await uploadBlobToR2({
          memoryId,
          filename: `${base}.${draft.extension}`,
          blob: draft.file,
          contentType: draft.mimeType,
        })

        let thumbKey: string | null = null
        if (draft.poster.posterBlob) {
          thumbKey = await uploadBlobToR2({
            memoryId,
            filename: `${base}-poster.${draft.poster.posterExtension}`,
            blob: draft.poster.posterBlob,
            contentType: draft.poster.posterMimeType,
          })
        }

        uploadedMedia.push({
          kind: 'video',
          storageKey,
          thumbKey,
          caption: draft.caption.trim(),
          width: draft.poster.width,
          height: draft.poster.height,
          durationSeconds: draft.poster.durationSeconds,
          filterApplied: 'original',
          sortOrder: photos.length + existingVideos.length + i,
        })
      }

      // 3a. Keep remaining existing voice notes
      for (let i = 0; i < existingVoiceNotes.length; i++) {
        const existing = existingVoiceNotes[i]
        keptMedia.push({
          id: existing.id,
          caption: existing.caption.trim(),
          sortOrder: photos.length + existingVideos.length + videos.length + i,
        })
      }

      // 3b. Upload newly recorded voice notes to private R2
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
          sortOrder:
            photos.length + existingVideos.length + videos.length + existingVoiceNotes.length + i,
        })
      }

      setStatusLabel(t('memories.savingStatus'))
      const res = isEditing
        ? await updateMemoryAction({
            id: memoryId,
            title: title.trim(),
            story: story.trim(),
            happenedAt,
            happenedPrecision: precision,
            locationName: locationName.trim(),
            mood,
            visibility,
            peopleIds: selectedPeople,
            keptMedia,
            addedMedia: uploadedMedia,
          })
        : await createMemoryAction({
            id: memoryId,
            title: title.trim(),
            story: story.trim(),
            happenedAt,
            happenedPrecision: precision,
            locationName: locationName.trim(),
            mood,
            visibility,
            peopleIds: selectedPeople,
            media: uploadedMedia,
          })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      toast.success(isEditing ? t('memories.updatedToast') : t('memories.savedToast'))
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
          href={isEditing && initialMemory ? `/album/${initialMemory.id}` : '/album'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          {isEditing ? t('memories.backToMemory') : t('memories.detailBack')}
        </Link>
        <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
          {isEditing ? t('memories.editTitle') : t('memories.newTitle')}
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          {isEditing ? t('memories.editSubtitle') : t('memories.newSubtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Photos + Studio */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Label className="text-base font-semibold">{t('memories.photosLabel')}</Label>
                <Badge tone="muted">
                  {photos.length} / {maxPhotos}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                {t('memories.photosHintDynamic', { max: maxPhotos })}
              </p>
            </div>
            {photos.length < maxPhotos && (
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFilesSelected}
                  className="hidden"
                />
                <input
                  ref={photoCameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFilesSelected}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleOpenPhotoCamera}
                >
                  <Camera className="h-4 w-4 text-[var(--accent)]" />
                  {t('memories.takePhoto')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t('memories.addPhotos')}
                </Button>
              </div>
            )}
          </div>

          {photos.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {photos.map((photo, idx) => {
                const isCover = idx === 0
                const canReorder = photos.length > 1
                const filterApplied =
                  photo.edits.filterId !== 'original'
                    ? photo.edits.filterId
                    : !photo.processed &&
                        photo.savedFilterApplied &&
                        photo.savedFilterApplied !== 'original'
                      ? photo.savedFilterApplied
                      : null

                return (
                  <motion.div
                    key={photo.id}
                    layout
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="space-y-2.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-3"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--bg-surface)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.previewUrl}
                        alt={photo.caption || 'Foto'}
                        className="h-full w-full object-cover"
                      />
                      {(isCover && canReorder) || filterApplied ? (
                        <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
                          {isCover && canReorder && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                              <Star className="h-2.5 w-2.5 fill-current" />
                              {t('memories.coverBadge')}
                            </span>
                          )}
                          {filterApplied && (
                            <span className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                              {t(`studio.filters.${filterApplied}`)}
                            </span>
                          )}
                        </div>
                      ) : null}

                      <Popover
                        open={openPhotoMenuId === photo.id}
                        onOpenChange={(nextOpen) =>
                          setOpenPhotoMenuId(nextOpen ? photo.id : null)
                        }
                      >
                        <PopoverTrigger asChild>
                          <button
                            type="button"
                            aria-label={t('memories.editPhoto')}
                            className="absolute right-2 top-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition-colors hover:bg-black/75"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </PopoverTrigger>
                        <PopoverContent
                          align="end"
                          sideOffset={6}
                          collisionPadding={12}
                          className="w-48 space-y-1 p-1.5"
                        >
                          {canReorder && !isCover && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPhotoMenuId(null)
                                handleSetPhotoAsCover(photo.id)
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
                            >
                              <Star className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span>{t('memories.setAsCover')}</span>
                            </button>
                          )}

                          {canReorder && idx > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPhotoMenuId(null)
                                handleMovePhoto(photo.id, -1)
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
                            >
                              <ArrowLeft className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                              <span>{t('memories.movePhotoPrev')}</span>
                            </button>
                          )}

                          {canReorder && idx < photos.length - 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPhotoMenuId(null)
                                handleMovePhoto(photo.id, 1)
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
                            >
                              <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                              <span>{t('memories.movePhotoNext')}</span>
                            </button>
                          )}

                          <div
                            className={
                              canReorder ? 'border-t border-[var(--border-soft)] pt-1' : undefined
                            }
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPhotoMenuId(null)
                                setEditingPhotoId(photo.id)
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span>{t('memories.editPhoto')}</span>
                            </button>
                          </div>

                          <div className="border-t border-[var(--border-soft)] pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPhotoMenuId(null)
                                handleRemovePhoto(photo.id)
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#B84A39] transition-colors hover:bg-[#B84A39]/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>{t('memories.removePhoto')}</span>
                            </button>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>

                    <Input
                      value={photo.caption}
                      onChange={(e) =>
                        setPhotos((prev) =>
                          prev.map((p) =>
                            p.id === photo.id ? { ...p, caption: e.target.value } : p,
                          ),
                        )
                      }
                      placeholder={t('memories.photoCaptionPlaceholder')}
                      className="h-9 text-xs"
                    />
                  </motion.div>
                )
              })}
            </div>
          )}
        </Card>

        {/* Short Videos */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Label className="text-base font-semibold">{t('memories.videosLabel')}</Label>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                {t('memories.videosHint')}
              </p>
            </div>
            {totalVideoCount < 2 && (
              <div className="flex flex-wrap gap-2">
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,.mp4,.mov,.webm"
                  multiple
                  onChange={handleVideosSelected}
                  className="hidden"
                />
                <input
                  ref={videoCameraInputRef}
                  type="file"
                  accept="video/*"
                  capture="environment"
                  onChange={handleVideosSelected}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleOpenVideoCamera}
                >
                  <Video className="h-4 w-4 text-[var(--accent)]" />
                  {t('memories.recordVideo')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => videoInputRef.current?.click()}
                >
                  <Film className="h-4 w-4" />
                  {t('memories.addVideos')}
                </Button>
              </div>
            )}
          </div>

          {(existingVideos.length > 0 || videos.length > 0) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {existingVideos.map((video) => (
                <div
                  key={video.id}
                  className="space-y-2.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-3"
                >
                  <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-[#1A1512]">
                    {video.thumbUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={video.thumbUrl}
                        alt={video.caption || 'Vídeo'}
                        className="h-full w-full object-cover opacity-90"
                      />
                    ) : (
                      <Film className="h-10 w-10 text-white/60" />
                    )}
                    <span className="absolute flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs">
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </span>
                    {video.durationSeconds !== null && (
                      <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                        {formatMediaDuration(video.durationSeconds)}
                      </span>
                    )}

                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          aria-label={t('memories.removePhoto')}
                          className="absolute right-2 top-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition-colors hover:bg-black/75"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        sideOffset={6}
                        collisionPadding={12}
                        className="w-40 p-1.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExistingVideos((prev) => prev.filter((v) => v.id !== video.id))
                          }
                          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#B84A39] transition-colors hover:bg-[#B84A39]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t('memories.removePhoto')}</span>
                        </button>
                      </PopoverContent>
                    </Popover>
                  </div>

                  <Input
                    value={video.caption}
                    onChange={(e) =>
                      setExistingVideos((prev) =>
                        prev.map((v) =>
                          v.id === video.id ? { ...v, caption: e.target.value } : v,
                        ),
                      )
                    }
                    placeholder={t('memories.videoCaptionPlaceholder')}
                    className="h-9 text-xs"
                  />
                </div>
              ))}
              {videos.map((video) => (
                <div
                  key={video.id}
                  className="space-y-2.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-3"
                >
                  <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-[#1A1512]">
                    {video.poster.posterPreviewUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={video.poster.posterPreviewUrl}
                        alt={video.file.name}
                        className="h-full w-full object-cover opacity-90"
                      />
                    ) : (
                      <Film className="h-10 w-10 text-white/60" />
                    )}
                    <span className="absolute flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs">
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </span>
                    <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                      {formatMediaDuration(video.poster.durationSeconds)} ·{' '}
                      {(video.file.size / (1024 * 1024)).toFixed(1)} MB
                    </span>

                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          aria-label={t('memories.videoTrimButton')}
                          className="absolute right-2 top-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition-colors hover:bg-black/75"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        sideOffset={6}
                        collisionPadding={12}
                        className="w-44 space-y-1 p-1.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setTrimmingTarget({
                              existingVideoId: video.id,
                              file: video.file,
                              oversized: false,
                            })
                          }
                          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
                        >
                          <Scissors className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>{t('memories.videoTrimButton')}</span>
                        </button>
                        <div className="border-t border-[var(--border-soft)] pt-1">
                          <button
                            type="button"
                            onClick={() => handleRemoveVideo(video.id)}
                            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#B84A39] transition-colors hover:bg-[#B84A39]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{t('memories.removePhoto')}</span>
                          </button>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>

                  <Input
                    value={video.caption}
                    onChange={(e) =>
                      setVideos((prev) =>
                        prev.map((v) =>
                          v.id === video.id ? { ...v, caption: e.target.value } : v,
                        ),
                      )
                    }
                    placeholder={t('memories.videoCaptionPlaceholder')}
                    className="h-9 text-xs"
                  />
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
          {existingVoiceNotes.length > 0 && (
            <div className="space-y-2.5">
              {existingVoiceNotes.map((voice) => (
                <div
                  key={voice.id}
                  className="space-y-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/55 p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--accent)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Mic className="h-3.5 w-3.5" />
                      {t('memories.existingVoiceHint')}
                    </span>
                    <div className="flex items-center gap-2">
                      {voice.durationSeconds !== null && (
                        <span className="font-mono text-[var(--ink-secondary)]">
                          {formatMediaDuration(voice.durationSeconds)}
                        </span>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setExistingVoiceNotes((prev) => prev.filter((v) => v.id !== voice.id))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {voice.url && <audio controls src={voice.url} className="h-9 w-full" />}
                  <Input
                    value={voice.caption}
                    onChange={(e) =>
                      setExistingVoiceNotes((prev) =>
                        prev.map((v) =>
                          v.id === voice.id ? { ...v, caption: e.target.value } : v,
                        ),
                      )
                    }
                    placeholder={t('memories.voiceNoteCaptionPlaceholder')}
                    className="h-9 text-xs"
                  />
                  {voice.transcript && (
                    <p className="rounded-xl bg-[var(--bg-surface)]/80 px-3 py-2 text-xs italic text-[var(--ink-secondary)]">
                      «{voice.transcript}»
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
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
            <CozyRichEditor
              id="mem-story"
              value={story}
              onChange={setStory}
              placeholder={t('memories.storyPlaceholder')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="mem-date" className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                {t('memories.dateLabel')}
              </Label>
              <DatePicker
                id="mem-date"
                value={happenedAt}
                onChange={(nextIso) => {
                  setHappenedAt(nextIso)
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
              <Select
                value={precision}
                onValueChange={(val) => setPrecision(val as MemoryDatePrecision)}
              >
                <SelectTrigger id="mem-precision">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEMORY_PRECISIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {t(`memories.precision.${p}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                  <MemoryMoodIcon mood={m} active={mood === m} size={15} />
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
                      <MemberAvatar
                        avatarUrl={p.avatar_url}
                        emoji={p.avatar_emoji}
                        name={p.display_name}
                        size="xs"
                      />
                      <span>{p.display_name}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          {/* Visibility (who can see this memory) */}
          <div className="space-y-2 border-t border-[var(--border-soft)] pt-4">
            <Label className="flex items-center gap-1.5">
              {visibility === 'tagged_only' ? (
                <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
              ) : (
                <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
              )}
              {t('memories.visibilityLabel')}
            </Label>
            <Tabs
              value={visibility}
              onValueChange={(val) => setVisibility(val as MemoryVisibility)}
            >
              <TabsList className="h-auto w-full flex-wrap sm:w-auto">
                <TabsTrigger value="family" className="flex-1 sm:flex-initial">
                  <Globe className="h-3.5 w-3.5" />
                  {t('memories.visibilityFamily')}
                </TabsTrigger>
                <TabsTrigger value="tagged_only" className="flex-1 sm:flex-initial">
                  <Lock className="h-3.5 w-3.5" />
                  {t('memories.visibilityTaggedOnly')}
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <p className="text-xs text-[var(--ink-secondary)]">
              {visibility === 'tagged_only'
                ? t('memories.visibilityTaggedOnlyHint')
                : t('memories.visibilityFamilyHint')}
            </p>
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {submitting && statusLabel && (
            <Badge tone="warm" className="px-3 py-1">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {statusLabel}
            </Badge>
          )}
          {isEditing && initialMemory && (
            <Link href={`/album/${initialMemory.id}`}>
              <Button type="button" variant="outline" size="lg" disabled={submitting}>
                {t('common.cancel')}
              </Button>
            </Link>
          )}
          <Button type="submit" size="lg" disabled={submitting}>
            {submitting
              ? t('common.saving')
              : isEditing
                ? t('memories.saveChangesButton')
                : t('memories.publishButton')}
          </Button>
        </div>
      </form>

      {/* Cozy Photo Studio Modal (Filters, Layers, Brush & Admin AI Studio) */}
      {activeEditingPhoto && (
        <PhotoEditor
          originalUrl={activeEditingPhoto.originalUrl}
          initialEdits={activeEditingPhoto.edits}
          canUseAiStudio={canUseAiStudio}
          onClose={() => setEditingPhotoId(null)}
          onApply={(edits, processed, updatedSourceUrl) => {
            setPhotos((prev) =>
              prev.map((p) => {
                if (p.id !== activeEditingPhoto.id) return p
                if (p.previewUrl !== p.originalUrl && p.previewUrl.startsWith('blob:')) {
                  URL.revokeObjectURL(p.previewUrl)
                }
                const nextOriginalUrl = updatedSourceUrl ?? p.originalUrl
                if (
                  updatedSourceUrl &&
                  updatedSourceUrl !== p.originalUrl &&
                  p.originalUrl.startsWith('blob:')
                ) {
                  URL.revokeObjectURL(p.originalUrl)
                }
                return {
                  ...p,
                  originalUrl: nextOriginalUrl,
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
      {/* In-App Video Trimmer & 720p Compressor Modal */}
      {trimmingTarget && (
        <VideoTrimmer
          file={trimmingTarget.file}
          oversized={trimmingTarget.oversized}
          onClose={() => setTrimmingTarget(null)}
          onComplete={async (trimmedFile, mimeType, extension) => {
            const targetId = trimmingTarget.existingVideoId
            setTrimmingTarget(null)
            const poster = await extractVideoPoster(trimmedFile)
            if (targetId) {
              setVideos((prev) =>
                prev.map((v) => {
                  if (v.id !== targetId) return v
                  if (v.poster.posterPreviewUrl) {
                    URL.revokeObjectURL(v.poster.posterPreviewUrl)
                  }
                  return {
                    ...v,
                    file: trimmedFile,
                    mimeType,
                    extension,
                    poster,
                  }
                }),
              )
            } else {
              const maxNewBefore = Math.max(0, 1 - existingVideos.length)
              setVideos((prev) => [
                ...prev.slice(0, maxNewBefore),
                {
                  id: crypto.randomUUID(),
                  file: trimmedFile,
                  mimeType,
                  extension,
                  poster,
                  caption: '',
                },
              ])
            }
          }}
        />
      )}

      {/* Desktop Webcam Capture Modal */}
      {cameraModalMode && (
        <CameraCaptureModal
          mode={cameraModalMode}
          onClose={() => setCameraModalMode(null)}
          onCaptureFile={(file) => {
            const mode = cameraModalMode
            setCameraModalMode(null)
            if (mode === 'photo') {
              void addPhotoFiles([file])
            } else {
              void addVideoFiles([file])
            }
          }}
        />
      )}
    </div>
  )
}
