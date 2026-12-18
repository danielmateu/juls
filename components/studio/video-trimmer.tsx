'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { MorphIcon } from 'morphicons/react'
import { Volume2 as Volume2Icon, VolumeX as VolumeXIcon } from 'lucide'
import { Loader2, Play, Scissors, X } from 'lucide-react'
import { toast } from 'sonner'
import { useJuls } from '@/components/providers/juls-providers'
import { fitWithinMaxDimension } from '@/lib/media/image-processor'
import {
  MAX_TRIM_DURATION_SECONDS,
  MAX_VIDEO_BYTES,
  TARGET_VIDEO_BITRATE,
  clampTrimRange,
  estimateCompressedVideoMB,
  formatMediaDuration,
} from '@/lib/media/video-processor'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface VideoTrimmerProps {
  file: File
  oversized: boolean
  onClose: () => void
  onComplete: (trimmedFile: File, mimeType: string, extension: 'mp4' | 'webm') => void
}

function pickRecorderVideoMime(): { mimeType: string; extension: 'webm' | 'mp4' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' }
  }
  const candidates: { mimeType: string; extension: 'webm' | 'mp4' }[] = [
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
    { mimeType: 'video/mp4', extension: 'mp4' },
  ]
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c
  }
  return { mimeType: 'video/webm', extension: 'webm' }
}

export function VideoTrimmer({ file, oversized, onClose, onComplete }: VideoTrimmerProps) {
  const { t } = useJuls()
  const previewVideoRef = useRef<HTMLVideoElement | null>(null)
  const abortRef = useRef(false)

  const objectUrl = useMemo(() => URL.createObjectURL(file), [file])
  const [duration, setDuration] = useState(0)
  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(0)
  const [muteAudio, setMuteAudio] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    return () => {
      abortRef.current = true
      URL.revokeObjectURL(objectUrl)
    }
  }, [objectUrl])

  // Stop preview playback when reaching selected end point
  const handlePreviewTimeUpdate = () => {
    const v = previewVideoRef.current
    if (!v || !endSec) return
    if (v.currentTime >= endSec) {
      v.pause()
      v.currentTime = startSec
    }
  }

  const handleLoadedMetadata = () => {
    const v = previewVideoRef.current
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return
    const total = v.duration
    setDuration(total)
    const initial = clampTrimRange(0, Math.min(total, MAX_TRIM_DURATION_SECONDS), total)
    setStartSec(initial.start)
    setEndSec(initial.end)
  }

  const handleStartChange = (nextStart: number) => {
    const clamped = clampTrimRange(nextStart, Math.max(endSec, nextStart + 0.5), duration)
    setStartSec(clamped.start)
    setEndSec(clamped.end)
    if (previewVideoRef.current) {
      previewVideoRef.current.pause()
      previewVideoRef.current.currentTime = clamped.start
    }
  }

  const handleEndChange = (nextEnd: number) => {
    let nextStart = startSec
    if (nextEnd - nextStart > MAX_TRIM_DURATION_SECONDS) {
      nextStart = Math.max(0, nextEnd - MAX_TRIM_DURATION_SECONDS)
    }
    if (nextEnd < nextStart + 0.5) {
      nextStart = Math.max(0, nextEnd - 0.5)
    }
    const clamped = clampTrimRange(nextStart, nextEnd, duration)
    setStartSec(clamped.start)
    setEndSec(clamped.end)
    if (previewVideoRef.current) {
      previewVideoRef.current.pause()
      previewVideoRef.current.currentTime = clamped.end
    }
  }

  const handlePreviewClip = () => {
    const v = previewVideoRef.current
    if (!v) return
    v.muted = muteAudio
    v.currentTime = startSec
    void v.play()
  }

  const handleTrimAndCompress = async () => {
    if (typeof MediaRecorder === 'undefined') {
      toast.error('Tu navegador no soporta recorte de vídeo en cliente.')
      return
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.pause()
    }

    abortRef.current = false
    setProcessing(true)
    setProgress(0)

    const workerVideo = document.createElement('video')
    workerVideo.src = objectUrl
    workerVideo.playsInline = true
    workerVideo.crossOrigin = 'anonymous'
    workerVideo.muted = muteAudio

    let audioCtx: AudioContext | null = null
    let rafId: number | null = null
    let recorder: MediaRecorder | null = null

    const cleanup = () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      workerVideo.pause()
      workerVideo.src = ''
      audioCtx?.close().catch(() => {})
    }

    try {
      await new Promise<void>((resolve, reject) => {
        workerVideo.onloadedmetadata = () => resolve()
        workerVideo.onerror = () => reject(new Error('No se pudo cargar el vídeo para recortar.'))
      })

      const targetDims = fitWithinMaxDimension(
        workerVideo.videoWidth || 1280,
        workerVideo.videoHeight || 720,
        1280,
      )
      // Ensure even dimensions for hardware encoders
      const outW = targetDims.width % 2 === 0 ? targetDims.width : targetDims.width - 1
      const outH = targetDims.height % 2 === 0 ? targetDims.height : targetDims.height - 1

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(2, outW)
      canvas.height = Math.max(2, outH)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas 2D no disponible.')

      const canvasStream = canvas.captureStream(30)
      const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()]

      // Pipe original video audio cleanly without playing loudly through speakers
      if (!muteAudio) {
        try {
          audioCtx = new AudioContext()
          const source = audioCtx.createMediaElementSource(workerVideo)
          const dest = audioCtx.createMediaStreamDestination()
          source.connect(dest)
          combinedTracks.push(...dest.stream.getAudioTracks())
        } catch {
          // Graceful fallback to video-only if audio track cannot be captured
        }
      }

      const finalStream = new MediaStream(combinedTracks)
      const { mimeType, extension } = pickRecorderVideoMime()

      const chunks: Blob[] = []
      const recorderOptions: MediaRecorderOptions = {
        videoBitsPerSecond: TARGET_VIDEO_BITRATE,
        audioBitsPerSecond: 128_000,
      }
      if (MediaRecorder.isTypeSupported(mimeType)) {
        recorderOptions.mimeType = mimeType
      }

      recorder = new MediaRecorder(finalStream, recorderOptions)
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data)
      }

      const stoppedPromise = new Promise<Blob>((resolve, reject) => {
        recorder!.onstop = () => {
          const baseMime = (recorder!.mimeType || mimeType).split(';')[0] || 'video/webm'
          resolve(new Blob(chunks, { type: baseMime }))
        }
        recorder!.onerror = () => reject(new Error('Error al codificar el vídeo recortado.'))
      })

      // Seek to startSec before recording
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(resolve, 2000)
        workerVideo.onseeked = () => {
          clearTimeout(timeout)
          resolve()
        }
        workerVideo.currentTime = startSec
      })

      const clipLength = Math.max(0.5, endSec - startSec)
      recorder.start(250)
      await workerVideo.play()

      const drawFrame = () => {
        if (abortRef.current) {
          if (recorder && recorder.state !== 'inactive') recorder.stop()
          return
        }
        ctx.drawImage(workerVideo, 0, 0, canvas.width, canvas.height)
        const elapsedClip = Math.max(0, workerVideo.currentTime - startSec)
        setProgress(Math.min(99, Math.round((elapsedClip / clipLength) * 100)))

        if (workerVideo.currentTime >= endSec || workerVideo.ended) {
          workerVideo.pause()
          if (recorder && recorder.state !== 'inactive') {
            recorder.stop()
          }
          return
        }
        rafId = requestAnimationFrame(drawFrame)
      }
      rafId = requestAnimationFrame(drawFrame)

      const blob = await stoppedPromise
      cleanup()

      if (abortRef.current) return

      if (blob.size > MAX_VIDEO_BYTES) {
        toast.error('El tramo sigue pesando más de 40 MB. Acorta un poco la duración.')
        setProcessing(false)
        return
      }

      const baseMime = blob.type.split(';')[0] || (extension === 'mp4' ? 'video/mp4' : 'video/webm')
      const finalExt: 'mp4' | 'webm' = baseMime === 'video/mp4' ? 'mp4' : 'webm'
      const trimmedFile = new File([blob], `juls-clip-${Date.now()}.${finalExt}`, {
        type: baseMime,
      })

      setProgress(100)
      toast.success(
        t('memories.videoTrimDoneToast', {
          size: (trimmedFile.size / (1024 * 1024)).toFixed(1),
        }),
      )
      onComplete(trimmedFile, baseMime, finalExt)
    } catch (err) {
      cleanup()
      if (!abortRef.current) {
        toast.error(err instanceof Error ? err.message : 'No se pudo recortar el vídeo.')
      }
      setProcessing(false)
    }
  }

  const clipDuration = Math.max(0, endSec - startSec)
  const estMB = estimateCompressedVideoMB(clipDuration)
  const originalMB = (file.size / (1024 * 1024)).toFixed(1)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t('memories.videoTrimmerTitle')}
    >
      <div className="cozy-card flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden p-0">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-soft)] px-5 py-4">
          <div className="space-y-1">
            <h2 className="font-editorial flex items-center gap-2 text-xl font-semibold text-[var(--ink-primary)]">
              <Scissors className="h-5 w-5 text-[var(--accent)]" />
              {t('memories.videoTrimmerTitle')}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              {oversized
                ? t('memories.videoTrimmerOversizeHint', { size: originalMB })
                : t('memories.videoTrimmerNormalHint')}
            </p>
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Video Preview + Controls */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-black">
            <video
              ref={previewVideoRef}
              src={objectUrl}
              controls
              playsInline
              onLoadedMetadata={handleLoadedMetadata}
              onTimeUpdate={handlePreviewTimeUpdate}
              className="max-h-[40dvh] w-full object-contain"
            />
          </div>

          {duration > 0 && (
            <div className="space-y-4 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="warm">
                    {t('memories.videoTrimDuration')}: {formatMediaDuration(clipDuration)}
                  </Badge>
                  <Badge tone="sage">
                    {t('memories.videoTrimEstSize')}: ~{estMB} MB
                  </Badge>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={processing}
                  onClick={handlePreviewClip}
                >
                  <Play className="h-3.5 w-3.5" />
                  {t('memories.videoTrimPreview')}
                </Button>
              </div>

              {/* Start Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[var(--ink-primary)]">
                    {t('memories.videoTrimStart')}
                  </span>
                  <span className="font-mono text-[var(--ink-secondary)]">
                    {formatMediaDuration(startSec)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, duration - 0.5)}
                  step={0.5}
                  disabled={processing}
                  value={startSec}
                  onChange={(e) => handleStartChange(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--accent)]"
                />
              </div>

              {/* End Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[var(--ink-primary)]">
                    {t('memories.videoTrimEnd')}
                  </span>
                  <span className="font-mono text-[var(--ink-secondary)]">
                    {formatMediaDuration(endSec)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={duration}
                  step={0.5}
                  disabled={processing}
                  value={endSec}
                  onChange={(e) => handleEndChange(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--accent)]"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)]">
                <input
                  type="checkbox"
                  checked={muteAudio}
                  disabled={processing}
                  onChange={(e) => setMuteAudio(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <MorphIcon
                  icon={muteAudio ? VolumeXIcon : Volume2Icon}
                  size={15}
                  spring="snappy"
                  reducedMotion="user"
                  className={muteAudio ? 'text-[var(--ink-muted)]' : 'text-[var(--accent)]'}
                />
                <span>{t('memories.videoTrimMute')}</span>
              </label>

              {processing && (
                <div className="space-y-1.5 pt-1">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--border-soft)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-center text-xs font-medium text-[var(--ink-secondary)]">
                    {t('memories.videoTrimProcessing', { progress })}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-soft)] p-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={processing}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            onClick={handleTrimAndCompress}
            disabled={processing || duration <= 0}
          >
            {processing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Scissors className="h-4 w-4" />
            )}
            {processing
              ? t('memories.videoTrimProcessing', { progress })
              : t('memories.videoTrimApply')}
          </Button>
        </div>
      </div>
    </div>
  )
}
