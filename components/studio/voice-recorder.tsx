'use client'

import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useJuls } from '@/components/providers/juls-providers'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface DraftVoiceNote {
  id: string
  blob: Blob
  mimeType: string
  extension: 'webm' | 'm4a' | 'ogg'
  previewUrl: string
  durationSeconds: number
  caption: string
}

interface VoiceRecorderProps {
  notes: DraftVoiceNote[]
  maxNotes?: number
  onAdd: (note: DraftVoiceNote) => void
  onRemove: (id: string) => void
  onCaptionChange: (id: string, caption: string) => void
}

const MAX_SECONDS = 180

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

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function VoiceRecorder({
  notes,
  maxNotes = 2,
  onAdd,
  onRemove,
  onCaptionChange,
}: VoiceRecorderProps) {
  const { t } = useJuls()
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [levels, setLevels] = useState<number[]>(() => Array(16).fill(18))

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const rafRef = useRef<number | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const elapsedRef = useRef(0)

  const cleanupStreams = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    audioCtxRef.current?.close().catch(() => {})
    timerRef.current = null
    rafRef.current = null
    streamRef.current = null
    audioCtxRef.current = null
  }

  useEffect(() => {
    return () => cleanupStreams()
  }, [])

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
      const recorder = new MediaRecorder(stream, MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined)
      recorderRef.current = recorder
      chunksRef.current = []
      elapsedRef.current = 0
      setElapsed(0)

      // Live cozy waveform bars
      try {
        const audioCtx = new AudioContext()
        audioCtxRef.current = audioCtx
        const source = audioCtx.createMediaStreamSource(stream)
        const analyser = audioCtx.createAnalyser()
        analyser.fftSize = 64
        source.connect(analyser)
        const data = new Uint8Array(analyser.frequencyBinCount)

        const tick = () => {
          analyser.getByteFrequencyData(data)
          const nextLevels = Array.from({ length: 16 }, (_, idx) => {
            const sample = data[idx] ?? 0
            return Math.max(14, Math.min(100, Math.round((sample / 255) * 100)))
          })
          setLevels(nextLevels)
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      } catch {
        // Non-fatal if AudioContext unavailable
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data)
      }

      recorder.onstop = () => {
        const finalType = recorder.mimeType || mimeType
        const blob = new Blob(chunksRef.current, { type: finalType })
        const durationSeconds = Math.max(1, elapsedRef.current)
        cleanupStreams()
        setLevels(Array(16).fill(18))

        if (blob.size > 0) {
          onAdd({
            id: crypto.randomUUID(),
            blob,
            mimeType: finalType.split(';')[0] || 'audio/webm',
            extension,
            previewUrl: URL.createObjectURL(blob),
            durationSeconds,
            caption: '',
          })
        }
      }

      recorder.start(250)
      setRecording(true)

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1
        setElapsed(elapsedRef.current)
        if (elapsedRef.current >= MAX_SECONDS) {
          stopRecording()
        }
      }, 1000)
    } catch {
      cleanupStreams()
      toast.error(t('memories.micPermissionError'))
    }
  }

  return (
    <div className="space-y-3">
      {recording ? (
        <div className="rounded-2xl border border-[var(--accent)] bg-[var(--bg-warm-tint)]/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--accent)]" />
              {t('memories.recordingLive')}
            </span>
            <span className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              {formatTimer(elapsed)} / {formatTimer(MAX_SECONDS)}
            </span>
          </div>

          <div className="mb-3 flex h-10 items-center gap-1 rounded-xl bg-[var(--bg-surface)] px-3">
            {levels.map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}%` }}
                className="w-1.5 flex-1 rounded-full bg-[var(--accent)] transition-all duration-75"
              />
            ))}
          </div>

          <Button type="button" variant="danger" size="sm" onClick={stopRecording}>
            <Square className="h-3.5 w-3.5 fill-current" />
            {t('memories.stopRecording')}
          </Button>
        </div>
      ) : (
        notes.length < maxNotes && (
          <Button type="button" variant="outline" onClick={startRecording}>
            <Mic className="h-4 w-4 text-[var(--accent)]" />
            {t('memories.startRecording')}
          </Button>
        )
      )}

      {notes.length > 0 && (
        <div className="space-y-2.5">
          {notes.map((note) => (
            <div
              key={note.id}
              className="space-y-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/50 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink-secondary)]">
                  <Mic className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span className="font-mono">{formatTimer(note.durationSeconds)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(note.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[#B84A39]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t('memories.removePhoto')}
                </button>
              </div>
              <audio controls src={note.previewUrl} className="h-9 w-full" />
              <Input
                value={note.caption}
                onChange={(e) => onCaptionChange(note.id, e.target.value)}
                placeholder={t('memories.voiceNoteCaptionPlaceholder')}
                className="h-9 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
