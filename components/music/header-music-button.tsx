'use client'

import { useRef, useState } from 'react'
import { MorphIcon } from 'morphicons/react'
import {
  AudioLines as AudioLinesIcon,
  Disc3 as Disc3Icon,
  Music as MusicIcon,
  Pause as PauseIcon,
  Play as PlayIcon,
  Volume2 as Volume2Icon,
  VolumeX as VolumeXIcon,
} from 'lucide'
import {
  Loader2,
  Music,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { useFamilyMusic } from '@/components/music/family-music-context'
import { formatMediaDuration } from '@/lib/media/video-processor'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export function HeaderMusicButton() {
  const { t } = useJuls()
  const music = useFamilyMusic()
  const [open, setOpen] = useState(false)
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadArtist, setUploadArtist] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  if (!music) return null

  const {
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
  } = music

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    await uploadTrackFile(file, uploadTitle, uploadArtist)
    setUploadTitle('')
    setUploadArtist('')
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={t('music.title')}
            title={t('music.title')}
            className={cn(
              'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors',
              open || isPlaying
                ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]'
                : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
            )}
          >
            <MorphIcon
              icon={isPlaying ? AudioLinesIcon : open ? Disc3Icon : MusicIcon}
              size={16}
              spring="bouncy"
              reducedMotion="user"
              className={isPlaying ? 'animate-pulse text-[var(--accent)]' : undefined}
            />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="cozy-card max-h-[calc(100dvh-7rem)] w-[min(22rem,calc(100vw-1.5rem))] space-y-3.5 overflow-y-auto p-4"
        >
          {/* Header + background hint */}
          <div className="flex items-start justify-between gap-2 border-b border-[var(--border-soft)] pb-2.5">
            <div className="min-w-0">
              <p className="font-editorial flex items-center gap-1.5 text-base font-semibold text-[var(--ink-primary)]">
                <Music className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span className="truncate">{t('music.title')}</span>
              </p>
              <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                {t('music.backgroundHint')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('common.close')}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Now Playing Controls */}
          {currentTrack && (
            <div className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/55 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                  {currentTrack.title}
                </p>
                <p className="truncate text-xs text-[var(--ink-secondary)]">
                  {currentTrack.artist}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={prevTrack}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                    aria-label={t('music.previous')}
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] shadow-xs transition-transform active:scale-95"
                    aria-label={isPlaying ? t('music.pause') : t('music.play')}
                  >
                    <MorphIcon
                      icon={isPlaying ? PauseIcon : PlayIcon}
                      size={16}
                      spring="snappy"
                      reducedMotion="user"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={nextTrack}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                    aria-label={t('music.next')}
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                </div>

                {/* Volume */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVolume(volume > 0 ? 0 : 0.55)}
                    className="cursor-pointer text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    aria-label={t('music.volume')}
                  >
                    <MorphIcon
                      icon={volume === 0 ? VolumeXIcon : Volume2Icon}
                      size={14}
                      spring="snappy"
                      reducedMotion="user"
                    />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label={t('music.volume')}
                    className="h-1.5 w-16 accent-[var(--accent)]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Playlist */}
          <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5 sm:max-h-48">
            {tracks.map((tr) => {
              const active = currentTrack?.id === tr.id
              const canDelete =
                !tr.isBuiltin &&
                (viewerIsAdmin || (viewerProfileId && tr.uploadedByProfileId === viewerProfileId))
              return (
                <div
                  key={tr.id}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition-colors',
                    active
                      ? 'bg-[var(--accent)]/12 text-[var(--accent)]'
                      : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]/70',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => selectTrack(tr.id, true)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                  >
                    {tr.isBuiltin ? (
                      <Sparkles className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    ) : (
                      <Music className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{tr.title}</p>
                      <p className="truncate text-[10px] text-[var(--ink-muted)]">
                        {tr.artist}
                        {!tr.isBuiltin && tr.durationSeconds
                          ? ` · ${formatMediaDuration(tr.durationSeconds)}`
                          : ''}
                      </p>
                    </div>
                  </button>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        setDeletingId(tr.id)
                      }}
                      className="cursor-pointer rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[#B84A39]"
                      aria-label={t('music.deleteTrack')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {/* Upload custom family song (MP3 / M4A / OGG / WAV) */}
          {canWrite && (
            <div className="space-y-2 border-t border-[var(--border-soft)] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t('music.addSongTitle')}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <Input
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder={t('music.songTitlePlaceholder')}
                  className="h-8 text-xs"
                />
                <Input
                  value={uploadArtist}
                  onChange={(e) => setUploadArtist(e.target.value)}
                  placeholder={t('music.songArtistPlaceholder')}
                  className="h-8 text-xs"
                />
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="audio/mpeg,audio/mp4,audio/ogg,audio/wav,.mp3,.m4a,.ogg,.wav"
                onChange={handleFilePick}
                className="hidden"
                disabled={uploading}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="w-full"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {uploading ? t('common.saving') : t('music.uploadButton')}
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

      <ConfirmDialog
        open={Boolean(deletingId)}
        title={t('music.deleteTrack')}
        description={t('music.deleteConfirm')}
        confirmLabel={t('music.deleteTrack')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        onCancel={() => setDeletingId(null)}
        onConfirm={() => {
          const id = deletingId
          setDeletingId(null)
          if (id) void deleteTrack(id)
        }}
      />
    </>
  )
}
