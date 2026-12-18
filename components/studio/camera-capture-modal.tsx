'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, RefreshCw, Square, Video, X } from 'lucide-react'
import { toast } from 'sonner'
import { useJuls } from '@/components/providers/juls-providers'
import { formatMediaDuration } from '@/lib/media/video-processor'
import { Button } from '@/components/ui/button'

interface CameraCaptureModalProps {
  mode: 'photo' | 'video'
  onClose: () => void
  onCaptureFile: (file: File) => void
}

function pickSupportedVideoMime(): { mimeType: string; extension: 'webm' | 'mp4' } {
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

const MAX_VIDEO_SECONDS = 45

export function CameraCaptureModal({ mode, onClose, onCaptureFile }: CameraCaptureModalProps) {
  const { t } = useJuls()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [ready, setReady] = useState(false)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    let cancelled = false

    const stopCurrent = () => {
      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = null
      streamRef.current?.getTracks().forEach((tr) => tr.stop())
      streamRef.current = null
    }

    const startCamera = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        toast.error(t('memories.cameraUnsupported'))
        onClose()
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: mode === 'video',
        })

        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop())
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setReady(true)
      } catch {
        if (!cancelled) {
          toast.error(t('memories.cameraPermissionError'))
          onClose()
        }
      }
    }

    void startCamera()

    return () => {
      cancelled = true
      stopCurrent()
    }
  }, [facingMode, mode, onClose, t])

  const handleSnapPhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) return

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const file = new File([blob], `juls-photo-${Date.now()}.webp`, {
          type: blob.type || 'image/webp',
        })
        onCaptureFile(file)
      },
      'image/webp',
      0.9,
    )
  }

  const handleStopVideo = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    setRecording(false)
  }

  const handleStartVideo = () => {
    const stream = streamRef.current
    if (!stream) return

    const { mimeType, extension } = pickSupportedVideoMime()
    const recorder = new MediaRecorder(
      stream,
      MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined,
    )
    recorderRef.current = recorder
    chunksRef.current = []
    setElapsed(0)

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data)
    }

    recorder.onstop = () => {
      const baseType = (recorder.mimeType || mimeType).split(';')[0] || 'video/webm'
      const blob = new Blob(chunksRef.current, { type: baseType })
      if (blob.size > 0) {
        const file = new File([blob], `juls-video-${Date.now()}.${extension}`, {
          type: baseType,
        })
        onCaptureFile(file)
      }
    }

    recorder.start(250)
    setRecording(true)

    let sec = 0
    timerRef.current = setInterval(() => {
      sec += 1
      setElapsed(sec)
      if (sec >= MAX_VIDEO_SECONDS) {
        handleStopVideo()
      }
    }, 1000)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="cozy-card w-full max-w-xl overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-[var(--border-soft)] px-5 py-3.5">
          <h3 className="font-editorial text-lg font-semibold text-[var(--ink-primary)]">
            {mode === 'photo' ? t('memories.cameraTitlePhoto') : t('memories.cameraTitleVideo')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative aspect-[4/3] w-full bg-black">
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            className={`h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
          />

          {recording && (
            <div className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#E05344]" />
              <span className="font-mono">
                {formatMediaDuration(elapsed)} / {formatMediaDuration(MAX_VIDEO_SECONDS)}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={recording}
            onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
          >
            <RefreshCw className="h-4 w-4" />
            {t('memories.cameraSwitch')}
          </Button>

          {mode === 'photo' ? (
            <Button type="button" size="lg" disabled={!ready} onClick={handleSnapPhoto}>
              <Camera className="h-4 w-4" />
              {t('memories.cameraCapture')}
            </Button>
          ) : recording ? (
            <Button type="button" variant="danger" size="lg" onClick={handleStopVideo}>
              <Square className="h-4 w-4 fill-current" />
              {t('memories.cameraStopVideo')}
            </Button>
          ) : (
            <Button type="button" size="lg" disabled={!ready} onClick={handleStartVideo}>
              <Video className="h-4 w-4" />
              {t('memories.cameraStartVideo')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
