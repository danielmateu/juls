'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Mic, Quote, Search, Sparkles, Square, Trash2, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { createQuoteAction, deleteQuoteAction } from '@/app/actions/quotes'
import { useJuls } from '@/components/providers/juls-providers'
import { formatMemoryDate, getTodayIsoDate } from '@/lib/memories/date-utils'
import { formatMediaDuration } from '@/lib/media/video-processor'
import type { HydratedQuoteItem } from '@/lib/quotes/service'
import type { FamilyProfileRow } from '@/lib/family/context'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

interface DraftQuoteVoice {
  blob: Blob
  mimeType: string
  extension: 'webm' | 'm4a' | 'ogg'
  previewUrl: string
  durationSeconds: number
}

interface QuotesBoardClientProps {
  quotes: HydratedQuoteItem[]
  profiles: FamilyProfileRow[]
  viewerProfileId: string
  viewerIsAdmin: boolean
  databaseConfigured: boolean
  geminiConfigured: boolean
}

function pickSupportedAudioMime(): { mimeType: string; extension: 'webm' | 'm4a' | 'ogg' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'audio/webm', extension: 'webm' }
  }
  const candidates: { mimeType: string; extension: 'webm' | 'm4a' | 'ogg' }[] = [
    { mimeType: 'audio/webm;codecs=opus', extension: 'webm' },
    { mimeType: 'audio/webm', extension: 'webm' },
    { mimeType: 'audio/mp4', extension: 'm4a' },
    { mimeType: 'audio/ogg;codecs=opus', extension: 'ogg' },
  ]
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c
  }
  return { mimeType: 'audio/webm', extension: 'webm' }
}

export function QuotesBoardClient({
  quotes,
  profiles,
  viewerProfileId,
  viewerIsAdmin,
  databaseConfigured,
  geminiConfigured,
}: QuotesBoardClientProps) {
  const { t, locale } = useJuls()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Fast composer state
  const [quoteText, setQuoteText] = useState('')
  const [speakerId, setSpeakerId] = useState(profiles[0]?.id ?? '')
  const [context, setContext] = useState('')
  const [saidAt, setSaidAt] = useState(() => getTodayIsoDate())

  // Original voice recording & AI transcription state
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [voiceDraft, setVoiceDraft] = useState<DraftQuoteVoice | null>(null)
  const [transcribing, setTranscribing] = useState(false)
  const [uploading, setUploading] = useState(false)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const elapsedRef = useRef(0)

  // Filters & delete dialog
  const [search, setSearch] = useState('')
  const [filterSpeakerId, setFilterSpeakerId] = useState('')
  const [deletingQuoteId, setDeletingQuoteId] = useState<string | null>(null)

  const cleanupRecorder = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((tr) => tr.stop())
    timerRef.current = null
    streamRef.current = null
  }

  useEffect(() => {
    return () => cleanupRecorder()
  }, [])

  const runTranscription = async (draft: DraftQuoteVoice) => {
    if (!geminiConfigured) {
      toast.info(t('memories.geminiNotConfigured'))
      return
    }
    setTranscribing(true)
    try {
      const formData = new FormData()
      formData.append('audio', new File([draft.blob], `quote.${draft.extension}`, { type: draft.mimeType }))
      formData.append('locale', locale)

      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        body: formData,
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        transcript?: string
        error?: string
      }
      if (!res.ok || !data.ok) {
        toast.error(data.error || 'No se pudo transcribir el audio.')
        return
      }
      if (data.transcript) {
        setQuoteText(data.transcript)
        toast.success(t('memories.transcribedToast'))
      }
    } catch {
      toast.error('Error al transcribir el audio.')
    } finally {
      setTranscribing(false)
    }
  }

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    setRecording(false)
  }

  const startRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      toast.error(t('memories.micUnsupported'))
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const { mimeType, extension } = pickSupportedAudioMime()
      const recorder = new MediaRecorder(
        stream,
        MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined,
      )
      recorderRef.current = recorder
      chunksRef.current = []
      elapsedRef.current = 0
      setElapsed(0)

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data)
      }

      recorder.onstop = () => {
        const finalType = (recorder.mimeType || mimeType).split(';')[0] || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: finalType })
        const durationSeconds = Math.max(1, elapsedRef.current)
        cleanupRecorder()

        if (blob.size > 0) {
          const nextDraft: DraftQuoteVoice = {
            blob,
            mimeType: finalType,
            extension,
            previewUrl: URL.createObjectURL(blob),
            durationSeconds,
          }
          setVoiceDraft((prev) => {
            if (prev) URL.revokeObjectURL(prev.previewUrl)
            return nextDraft
          })
          // Auto-transcribe immediately when Gemini is configured
          if (geminiConfigured) {
            void runTranscription(nextDraft)
          }
        }
      }

      recorder.start(250)
      setRecording(true)
      timerRef.current = setInterval(() => {
        elapsedRef.current += 1
        setElapsed(elapsedRef.current)
        if (elapsedRef.current >= 120) {
          stopRecording()
        }
      }, 1000)
    } catch {
      cleanupRecorder()
      toast.error(t('memories.micPermissionError'))
    }
  }

  const clearVoiceDraft = () => {
    setVoiceDraft((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl)
      return null
    })
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return quotes.filter((item) => {
      if (filterSpeakerId && item.speakerProfileId !== filterSpeakerId) return false
      if (q) {
        const hay = `${item.quoteText} ${item.context} ${item.speakerName}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [quotes, search, filterSpeakerId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quoteText.trim() || !speakerId) return
    if (!databaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }

    setUploading(true)
    const quoteId = crypto.randomUUID()

    try {
      let audioKey: string | null = null
      let audioDurationSeconds: number | null = null

      if (voiceDraft) {
        const presignRes = await fetch('/api/media/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            memoryId: quoteId,
            filename: `quote-${crypto.randomUUID()}.${voiceDraft.extension}`,
            contentType: voiceDraft.mimeType,
            sizeBytes: voiceDraft.blob.size,
          }),
        })
        if (!presignRes.ok) {
          throw new Error('No se pudo preparar la subida del audio.')
        }
        const { key, uploadUrl } = (await presignRes.json()) as {
          key: string
          uploadUrl: string
        }
        const putRes = await fetch(uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': voiceDraft.mimeType },
          body: voiceDraft.blob,
        })
        if (!putRes.ok) {
          throw new Error('Error al subir el audio a Cloudflare R2.')
        }
        audioKey = key
        audioDurationSeconds = voiceDraft.durationSeconds
      }

      const res = await createQuoteAction({
        id: quoteId,
        speakerProfileId: speakerId,
        quoteText: quoteText.trim(),
        context: context.trim(),
        saidAt,
        audioKey,
        audioDurationSeconds,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      setQuoteText('')
      setContext('')
      clearVoiceDraft()
      toast.success(t('quotes.savedToast'))
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo guardar la perla.')
    } finally {
      setUploading(false)
    }
  }

  const handleConfirmDelete = () => {
    if (!deletingQuoteId) return
    startTransition(async () => {
      const res = await deleteQuoteAction(deletingQuoteId)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setDeletingQuoteId(null)
      toast.success(t('quotes.deletedToast'))
      router.refresh()
    })
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
          {t('quotes.title')}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--ink-secondary)]">{t('quotes.subtitle')}</p>
      </div>

      {/* 5-second quick capture card + Original Voice + AI Transcription */}
      <Card className="bg-[var(--bg-warm-tint)]/45 p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Quote className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[var(--accent)]/60" />
            <textarea
              rows={2}
              required
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              placeholder={
                transcribing ? t('quotes.transcribingVoice') : t('quotes.quotePlaceholder')
              }
              className="font-editorial w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-3 pl-11 pr-4 text-lg text-[var(--ink-primary)] placeholder:font-sans placeholder:text-sm placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>

          {/* Inline Voice Capture & Transcription */}
          <div className="space-y-2.5">
            {recording ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent)] bg-[var(--bg-surface)] px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--accent)]" />
                  <span>{t('memories.recordingLive')}</span>
                  <span className="font-mono text-[var(--ink-primary)]">
                    {formatMediaDuration(elapsed)}
                  </span>
                </div>
                <Button type="button" size="sm" variant="danger" onClick={stopRecording}>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  {t('quotes.stopVoiceButton')}
                </Button>
              </div>
            ) : voiceDraft ? (
              <div className="space-y-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                    <Mic className="h-3.5 w-3.5" />
                    {t('quotes.voiceAttached')} · {formatMediaDuration(voiceDraft.durationSeconds)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={transcribing}
                      onClick={() => runTranscription(voiceDraft)}
                    >
                      {transcribing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                      )}
                      {transcribing ? t('quotes.transcribingVoice') : t('quotes.transcribeVoice')}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={clearVoiceDraft}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <audio controls src={voiceDraft.previewUrl} className="h-9 w-full" />
              </div>
            ) : (
              <div>
                <Button type="button" size="sm" variant="outline" onClick={startRecording}>
                  <Mic className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {t('quotes.recordVoiceButton')}
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-xs text-[var(--ink-secondary)]">{t('quotes.whoSaidIt')}</Label>
            <div className="flex flex-wrap gap-2">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSpeakerId(p.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all',
                    speakerId === p.id
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
                  )}
                >
                  <MemberAvatar
                    avatarUrl={p.avatar_url}
                    emoji={p.avatar_emoji || '🌼'}
                    name={p.display_name}
                    size="xs"
                  />
                  <span>{p.display_name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder={t('quotes.contextPlaceholder')}
              className="flex-1"
            />
            <DatePicker
              value={saidAt}
              onChange={setSaidAt}
              className="sm:w-48"
              align="end"
            />
            <Button
              type="submit"
              disabled={uploading || isPending || recording || !quoteText.trim() || !speakerId}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {uploading ? t('common.saving') : t('quotes.saveButton')}
            </Button>
          </div>
        </form>
      </Card>

      {/* Filters */}
      {quotes.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('quotes.searchPlaceholder')}
              className="pl-10"
            />
          </div>

          <Tabs
            value={filterSpeakerId || '__all__'}
            onValueChange={(val) => setFilterSpeakerId(val === '__all__' ? '' : val)}
          >
            <TabsList className="h-auto flex-wrap justify-start">
              <TabsTrigger value="__all__">{t('quotes.allSpeakers')}</TabsTrigger>
              {profiles.map((p) => (
                <TabsTrigger key={p.id} value={p.id}>
                  <MemberAvatar
                    avatarUrl={p.avatar_url}
                    emoji={p.avatar_emoji || '🌼'}
                    name={p.display_name}
                    size="xs"
                  />
                  <span>{p.display_name}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      )}

      {/* Quote Wall */}
      {quotes.length === 0 ? (
        <Card className="p-10 text-center">
          <Quote className="mx-auto mb-3 h-9 w-9 text-[var(--accent)]/70" />
          <h2 className="font-editorial text-2xl font-semibold">{t('quotes.emptyTitle')}</h2>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">{t('quotes.emptySubtitle')}</p>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, idx) => {
            const canDelete = viewerIsAdmin || item.authorProfileId === viewerProfileId
            return (
              <article
                key={item.id}
                className={cn(
                  'cozy-card flex flex-col justify-between p-6 transition-transform duration-200 hover:-translate-y-0.5',
                  idx % 3 === 1 && 'bg-[var(--bg-warm-tint)]/55',
                )}
              >
                <div>
                  <Quote className="mb-2 h-5 w-5 text-[var(--accent)]/70" />
                  <p className="font-editorial text-lg leading-snug text-[var(--ink-primary)]">
                    «{item.quoteText}»
                  </p>
                  {item.context && (
                    <p className="mt-2.5 text-xs italic leading-relaxed text-[var(--ink-secondary)]">
                      {item.context}
                    </p>
                  )}

                  {item.audioUrl && (
                    <div className="mt-4 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)]/90 p-2.5">
                      <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-[var(--accent)]">
                        <span className="inline-flex items-center gap-1">
                          <Mic className="h-3 w-3" />
                          {t('quotes.voiceAttached')}
                        </span>
                        {item.audioDurationSeconds && (
                          <span className="font-mono text-[var(--ink-muted)]">
                            {formatMediaDuration(item.audioDurationSeconds)}
                          </span>
                        )}
                      </div>
                      <audio controls src={item.audioUrl} className="h-8 w-full" />
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-end justify-between gap-2 border-t border-[var(--border-soft)]/70 pt-3">
                  <div className="flex items-center gap-2.5">
                    <MemberAvatar
                      avatarUrl={item.speakerAvatarUrl}
                      emoji={item.speakerEmoji}
                      name={item.speakerName}
                      size="sm"
                    />
                    <div>
                      <p className="font-handwriting text-xl leading-none text-[var(--ink-primary)]">
                        {item.speakerName}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                        {formatMemoryDate(item.saidAt, 'day', locale)}
                      </p>
                    </div>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeletingQuoteId(item.id)}
                      className="cursor-pointer rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-surface-muted)] hover:text-[#B84A39]"
                      aria-label={t('quotes.deleteTitle')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingQuoteId)}
        title={t('quotes.deleteTitle')}
        description={t('quotes.deleteConfirm')}
        confirmLabel={t('quotes.deleteTitle')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        loading={isPending}
        onCancel={() => setDeletingQuoteId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
