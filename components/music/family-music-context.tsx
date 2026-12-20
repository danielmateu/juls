'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'
import { createFamilyTrackAction, deleteFamilyTrackAction } from '@/app/actions/music'
import { useJuls } from '@/components/providers/juls-providers'
import {
  BUILTIN_TRACKS,
  getBuiltinTrackBlobUrl,
  isBuiltinTrackId,
} from '@/lib/music/ambient-synth'
import type { HydratedFamilyTrack } from '@/lib/music/service'

export interface PlayableTrack {
  id: string
  title: string
  artist: string
  isBuiltin: boolean
  url: string | null
  durationSeconds: number | null
  uploadedByProfileId: string | null
}

interface FamilyMusicContextValue {
  tracks: PlayableTrack[]
  currentTrack: PlayableTrack | null
  isPlaying: boolean
  volume: number
  uploading: boolean
  canWrite: boolean
  viewerProfileId: string | null
  viewerIsAdmin: boolean
  selectTrack: (trackId: string, autoplay?: boolean) => void
  togglePlay: () => void
  nextTrack: () => void
  prevTrack: () => void
  setVolume: (vol: number) => void
  uploadTrackFile: (file: File, customTitle?: string, customArtist?: string) => Promise<void>
  deleteTrack: (trackId: string) => Promise<void>
}

const FamilyMusicContext = createContext<FamilyMusicContextValue | null>(null)

interface FamilyMusicProviderProps {
  children: React.ReactNode
  familyName: string
  initialTracks: HydratedFamilyTrack[]
  canWrite: boolean
  viewerProfileId: string | null
  viewerIsAdmin: boolean
  databaseConfigured: boolean
}

async function readAudioDuration(file: File): Promise<number | null> {
  const url = URL.createObjectURL(file)
  try {
    return await new Promise<number | null>((resolve) => {
      const audio = document.createElement('audio')
      audio.preload = 'metadata'
      audio.onloadedmetadata = () => {
        resolve(Number.isFinite(audio.duration) ? Math.round(audio.duration) : null)
      }
      audio.onerror = () => resolve(null)
      audio.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function FamilyMusicProvider({
  children,
  familyName,
  initialTracks,
  canWrite,
  viewerProfileId,
  viewerIsAdmin,
  databaseConfigured,
}: FamilyMusicProviderProps) {
  const { t } = useJuls()
  const [customTracks, setCustomTracks] = useState<HydratedFamilyTrack[]>(initialTracks)
  const [currentTrackId, setCurrentTrackId] = useState<string>(
    () => initialTracks[0]?.id ?? BUILTIN_TRACKS[0].id,
  )
  const [isPlaying, setIsPlaying] = useState(false)
  const [volume, setVolumeState] = useState(0.55)
  const [uploading, setUploading] = useState(false)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const shouldPlayRef = useRef(false)

  const tracks = useMemo<PlayableTrack[]>(() => {
    const uploaded: PlayableTrack[] = customTracks
      .filter((tr) => Boolean(tr.url))
      .map((tr) => ({
        id: tr.id,
        title: tr.title,
        artist: tr.artist || familyName,
        isBuiltin: false,
        url: tr.url,
        durationSeconds: tr.durationSeconds,
        uploadedByProfileId: tr.uploadedByProfileId,
      }))

    const builtins: PlayableTrack[] = BUILTIN_TRACKS.map((b) => ({
      id: b.id,
      title: t(b.titleKey),
      artist: t(b.artistKey),
      isBuiltin: true,
      url: null,
      durationSeconds: b.durationSeconds,
      uploadedByProfileId: null,
    }))

    return [...uploaded, ...builtins]
  }, [customTracks, familyName, t])

  const currentTrack = useMemo(
    () => tracks.find((tr) => tr.id === currentTrackId) ?? tracks[0] ?? null,
    [tracks, currentTrackId],
  )

  const resolveTrackAudioSrc = useCallback((track: PlayableTrack): string | null => {
    if (isBuiltinTrackId(track.id)) {
      return getBuiltinTrackBlobUrl(track.id)
    }
    return track.url
  }, [])

  const loadAndPlay = useCallback(
    async (track: PlayableTrack, autoplay: boolean) => {
      const audio = audioRef.current
      if (!audio) return
      const src = resolveTrackAudioSrc(track)
      if (!src) return

      if (audio.dataset.trackId !== track.id) {
        audio.src = src
        audio.dataset.trackId = track.id
        // Loop short ambient melodies smoothly; full custom songs advance to the next track
        audio.loop = track.isBuiltin
      }
      audio.volume = volume

      if (autoplay) {
        shouldPlayRef.current = true
        try {
          await audio.play()
          setIsPlaying(true)
        } catch {
          setIsPlaying(false)
        }
      } else {
        shouldPlayRef.current = false
        audio.pause()
        setIsPlaying(false)
      }
    },
    [resolveTrackAudioSrc, volume],
  )

  const selectTrack = useCallback(
    (trackId: string, autoplay = true) => {
      setCurrentTrackId(trackId)
      const target = tracks.find((tr) => tr.id === trackId)
      if (target) {
        void loadAndPlay(target, autoplay)
      }
    },
    [tracks, loadAndPlay],
  )

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !currentTrack) return
    if (isPlaying) {
      shouldPlayRef.current = false
      audio.pause()
      setIsPlaying(false)
    } else {
      void loadAndPlay(currentTrack, true)
    }
  }, [currentTrack, isPlaying, loadAndPlay])

  const nextTrack = useCallback(() => {
    if (tracks.length === 0) return
    const idx = tracks.findIndex((tr) => tr.id === currentTrack?.id)
    const next = tracks[(idx + 1) % tracks.length]
    if (next) {
      setCurrentTrackId(next.id)
      void loadAndPlay(next, true)
    }
  }, [tracks, currentTrack, loadAndPlay])

  const prevTrack = useCallback(() => {
    if (tracks.length === 0) return
    const idx = tracks.findIndex((tr) => tr.id === currentTrack?.id)
    const prev = tracks[(idx - 1 + tracks.length) % tracks.length]
    if (prev) {
      setCurrentTrackId(prev.id)
      void loadAndPlay(prev, true)
    }
  }, [tracks, currentTrack, loadAndPlay])

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol))
    setVolumeState(clamped)
    if (audioRef.current) {
      audioRef.current.volume = clamped
    }
  }, [])

  // Register OS Media Session API for independent background & lock-screen playback
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentTrack) {
      return
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: `${familyName} · Juls`,
      })
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
      navigator.mediaSession.setActionHandler('play', () => {
        if (currentTrack) void loadAndPlay(currentTrack, true)
      })
      navigator.mediaSession.setActionHandler('pause', () => {
        audioRef.current?.pause()
        setIsPlaying(false)
      })
      navigator.mediaSession.setActionHandler('nexttrack', nextTrack)
      navigator.mediaSession.setActionHandler('previoustrack', prevTrack)
    } catch {
      // Ignore browsers with partial MediaSession support
    }
  }, [currentTrack, familyName, isPlaying, loadAndPlay, nextTrack, prevTrack])

  const uploadTrackFile = useCallback(
    async (file: File, customTitle?: string, customArtist?: string) => {
      if (!databaseConfigured) {
        toast.info(t('auth.supabaseMissingTitle'))
        return
      }
      const baseMime = file.type.split(';')[0]?.trim().toLowerCase() || 'audio/mpeg'
      if (!baseMime.startsWith('audio/')) {
        toast.error(t('music.invalidAudio'))
        return
      }
      if (file.size > 12 * 1024 * 1024) {
        toast.error(t('music.fileTooLarge'))
        return
      }

      setUploading(true)
      try {
        const trackId = crypto.randomUUID()
        const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3'
        const cleanTitle =
          customTitle?.trim() || file.name.replace(/\.[^/.]+$/, '').slice(0, 80) || 'Música familiar'

        const durationSeconds = await readAudioDuration(file)

        const presignRes = await fetch('/api/media/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            memoryId: trackId,
            filename: `track.${ext}`,
            contentType: baseMime,
            sizeBytes: file.size,
          }),
        })
        const presignData = (await presignRes.json()) as {
          key?: string
          uploadUrl?: string
          error?: string
        }
        if (!presignRes.ok || !presignData.key || !presignData.uploadUrl) {
          throw new Error(presignData.error || 'No se pudo preparar la subida del audio.')
        }

        const putRes = await fetch(presignData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': baseMime },
          body: file,
        })
        if (!putRes.ok) {
          throw new Error('Error al subir el audio al almacenamiento privado.')
        }

        const res = await createFamilyTrackAction({
          id: trackId,
          title: cleanTitle,
          artist: customArtist?.trim() || '',
          storageKey: presignData.key,
          durationSeconds,
        })
        if (!res.ok) {
          throw new Error(res.error)
        }

        setCustomTracks((prev) => [res.track, ...prev])
        toast.success(t('music.uploadedToast'))
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'No se pudo añadir la canción.')
      } finally {
        setUploading(false)
      }
    },
    [databaseConfigured, t],
  )

  const deleteTrack = useCallback(
    async (trackId: string) => {
      const res = await deleteFamilyTrackAction(trackId)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setCustomTracks((prev) => prev.filter((tr) => tr.id !== trackId))
      if (currentTrackId === trackId) {
        audioRef.current?.pause()
        setIsPlaying(false)
        setCurrentTrackId(BUILTIN_TRACKS[0].id)
      }
      toast.success(t('music.deletedToast'))
    },
    [currentTrackId, t],
  )

  const value = useMemo<FamilyMusicContextValue>(
    () => ({
      tracks,
      currentTrack,
      isPlaying,
      volume,
      uploading,
      canWrite,
      viewerProfileId,
      viewerIsAdmin,
      selectTrack,
      togglePlay,
      nextTrack,
      prevTrack,
      setVolume,
      uploadTrackFile,
      deleteTrack,
    }),
    [
      tracks,
      currentTrack,
      isPlaying,
      volume,
      uploading,
      canWrite,
      viewerProfileId,
      viewerIsAdmin,
      selectTrack,
      togglePlay,
      nextTrack,
      prevTrack,
      setVolume,
      uploadTrackFile,
      deleteTrack,
    ],
  )

  return (
    <FamilyMusicContext.Provider value={value}>
      {/* Persistent audio element stays mounted across route changes & background playback */}
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          if (currentTrack && !currentTrack.isBuiltin) {
            nextTrack()
          }
        }}
        className="hidden"
      />
      {children}
    </FamilyMusicContext.Provider>
  )
}

export function useFamilyMusic() {
  return useContext(FamilyMusicContext)
}
