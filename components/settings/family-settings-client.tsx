'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Download,
  Home,
  ImagePlus,
  Loader2,
  Palette,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { updateFamilySettingsAction } from '@/app/actions/family'
import { useJuls } from '@/components/providers/juls-providers'
import { CozyControls } from '@/components/controls/cozy-controls'
import { BillingPlanCard } from '@/components/settings/billing-plan-card'
import { PushNotificationsCard } from '@/components/settings/push-notifications-card'
import type { FamilyAiQuotaStatus } from '@/lib/billing/ai-quota'
import { DEFAULT_PHOTO_EDITS, renderEditedPhoto } from '@/lib/media/image-processor'
import {
  ACCENT_OPTIONS,
  FAMILY_THEME_PRESETS,
  SEASON_MODES,
  type FamilyThemePreset,
  type SeasonMode,
} from '@/lib/theme'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import {
  FAMILY_EMBLEM_IDS,
  FamilyEmblemIcon,
  resolveFamilyEmblemId,
} from '@/components/ui/family-emblem'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const MEMBER_PHOTO_LIMIT_OPTIONS = [1, 3, 6, 10, 15, 20, 30, 40] as const

interface FamilySettingsClientProps {
  familyId: string | null
  isAdmin: boolean
  supabaseConfigured: boolean
  initialName: string
  initialSubtitle: string
  initialLogoEmoji: string
  initialLogoUrl: string | null
  initialLogoKey: string | null
  initialRequireApproval: boolean
  initialMemberMaxPhotos?: number
  vapidPublicKey: string | null
  aiQuota?: FamilyAiQuotaStatus | null
  stripeConfigured?: boolean
  hasYearlyPrice?: boolean
}

export function FamilySettingsClient({
  familyId,
  isAdmin,
  supabaseConfigured,
  initialName,
  initialSubtitle,
  initialLogoEmoji,
  initialLogoUrl,
  initialLogoKey,
  initialRequireApproval,
  initialMemberMaxPhotos = 6,
  vapidPublicKey,
  aiQuota = null,
  stripeConfigured = false,
  hasYearlyPrice = false,
}: FamilySettingsClientProps) {
  const router = useRouter()
  const {
    t,
    familyTheme,
    setFamilyTheme,
    accentColor,
    setAccentColor,
    seasonMode,
    setSeasonMode,
    reduceSeasonEffects,
    setReduceSeasonEffects,
  } = useJuls()

  const [familyName, setFamilyName] = useState(initialName)
  const [familySubtitle, setFamilySubtitle] = useState(initialSubtitle)
  const [logoEmoji, setLogoEmoji] = useState<string>(() =>
    resolveFamilyEmblemId(initialLogoEmoji),
  )
  const [logoKey, setLogoKey] = useState<string | null>(initialLogoKey)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(initialLogoUrl)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [requireApproval, setRequireApproval] = useState(initialRequireApproval)
  const [memberMaxPhotos, setMemberMaxPhotos] = useState(initialMemberMaxPhotos)
  const [isPending, startTransition] = useTransition()

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const localBlobUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      if (localBlobUrlRef.current) {
        URL.revokeObjectURL(localBlobUrlRef.current)
      }
    }
  }, [])

  const persistSettings = (overrides?: {
    logoKey?: string | null
    logoEmoji?: string
  }) => {
    if (!supabaseConfigured) {
      toast.success(t('settings.savedToast'))
      return
    }
    const trimmedName = familyName.trim()
    const validName = trimmedName.length >= 2 ? trimmedName : initialName
    const nextLogoKey = overrides && 'logoKey' in overrides ? overrides.logoKey : logoKey
    const nextLogoEmoji = overrides?.logoEmoji ?? logoEmoji

    startTransition(async () => {
      const res = await updateFamilySettingsAction({
        name: validName,
        subtitle: familySubtitle.trim(),
        logoEmoji: nextLogoEmoji || 'icon:home',
        logoKey: nextLogoKey,
        themePreset: familyTheme,
        accentColor,
        seasonMode,
        requireInviteApproval: requireApproval,
        memberMaxPhotosPerMemory: memberMaxPhotos,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('settings.savedToast'))
      router.refresh()
    })
  }

  const handleSave = () => {
    if (familyName.trim().length < 2) {
      toast.error('El nombre de la familia debe tener al menos 2 caracteres.')
      return
    }
    persistSettings()
  }

  const handleLogoFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !isAdmin) return

    if (!file.type.startsWith('image/')) {
      toast.error('Elige una imagen válida (JPG, PNG o WebP).')
      return
    }

    setUploadingLogo(true)
    const sourceUrl = URL.createObjectURL(file)
    try {
      const processed = await renderEditedPhoto(sourceUrl, {
        ...DEFAULT_PHOTO_EDITS,
        aspect: '1:1',
      })
      // Revoke full preview URL from processor; use compact 480px square thumb for logo
      URL.revokeObjectURL(processed.previewUrl)
      const logoBlob = processed.thumbBlob
      const nextPreviewUrl = URL.createObjectURL(logoBlob)

      if (!supabaseConfigured || !familyId) {
        if (localBlobUrlRef.current) URL.revokeObjectURL(localBlobUrlRef.current)
        localBlobUrlRef.current = nextPreviewUrl
        setLogoPreviewUrl(nextPreviewUrl)
        toast.success(t('settings.savedToast'))
        return
      }

      const presignRes = await fetch('/api/media/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memoryId: familyId,
          filename: `family-logo.${processed.extension}`,
          contentType: processed.mimeType,
          sizeBytes: logoBlob.size,
        }),
      })
      const presignData = (await presignRes.json()) as {
        key?: string
        uploadUrl?: string
        error?: string
      }
      if (!presignRes.ok || !presignData.key || !presignData.uploadUrl) {
        URL.revokeObjectURL(nextPreviewUrl)
        throw new Error(presignData.error || 'No se pudo preparar la subida del logo.')
      }

      const uploadRes = await fetch(presignData.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': processed.mimeType },
        body: logoBlob,
      })
      if (!uploadRes.ok) {
        URL.revokeObjectURL(nextPreviewUrl)
        throw new Error('Error al subir el logo al almacenamiento privado.')
      }

      if (localBlobUrlRef.current) URL.revokeObjectURL(localBlobUrlRef.current)
      localBlobUrlRef.current = nextPreviewUrl
      setLogoPreviewUrl(nextPreviewUrl)
      setLogoKey(presignData.key)

      // Persist immediately so the uploaded file is linked and the header updates right away
      persistSettings({ logoKey: presignData.key })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo actualizar el logo.')
    } finally {
      URL.revokeObjectURL(sourceUrl)
      setUploadingLogo(false)
    }
  }

  const handleUseEmojiLogo = (nextEmoji?: string) => {
    const chosen = nextEmoji ?? logoEmoji
    setLogoEmoji(chosen)
    if (localBlobUrlRef.current) {
      URL.revokeObjectURL(localBlobUrlRef.current)
      localBlobUrlRef.current = null
    }
    setLogoKey(null)
    setLogoPreviewUrl(null)
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
          {t('settings.title')}
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">{t('settings.subtitle')}</p>
      </div>

      {/* Family Identity: Logo (photo or symbol) + Name + Subtitle */}
      <Card className="space-y-5">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <Home className="h-5 w-5 text-[var(--accent)]" />
            {t('settings.identityTitle')}
          </CardTitle>
          <CardDescription>{t('settings.identitySubtitle')}</CardDescription>
        </CardHeader>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {/* Live logo preview matching PrivateShell & Yearbook */}
          <div className="flex items-center gap-4">
            {logoPreviewUrl ? (
              <div className="h-18 w-18 shrink-0 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoPreviewUrl}
                  alt={familyName}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-foreground)] shadow-sm">
                <FamilyEmblemIcon value={logoEmoji} size={30} />
              </div>
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileChange}
                  className="hidden"
                  disabled={!isAdmin || uploadingLogo}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={!isAdmin || uploadingLogo || isPending}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadingLogo ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                  {t('settings.logoUpload')}
                </Button>

                {logoPreviewUrl && isAdmin && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={uploadingLogo || isPending}
                    onClick={() => handleUseEmojiLogo()}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t('settings.logoRemove')}
                  </Button>
                )}
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                1:1 · WebP · {familyName || initialName}
              </p>
            </div>
          </div>
        </div>

        {/* Symbol picker */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            {t('settings.logoEmojiLabel')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {FAMILY_EMBLEM_IDS.map((emblemId) => {
              const selected = !logoPreviewUrl && resolveFamilyEmblemId(logoEmoji) === emblemId
              return (
                <button
                  key={emblemId}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => handleUseEmojiLogo(emblemId)}
                  aria-label={emblemId}
                  aria-pressed={selected}
                  className={cn(
                    'flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border transition-all disabled:cursor-not-allowed disabled:opacity-50',
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] ring-2 ring-[var(--accent)]/25'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
                  )}
                >
                  <FamilyEmblemIcon value={emblemId} size={18} />
                </button>
              )
            })}
          </div>
        </div>

        {/* Editable family name & subtitle */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="family-name-input">{t('onboarding.familyNameLabel')}</Label>
            <Input
              id="family-name-input"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              placeholder={t('onboarding.familyNamePlaceholder')}
              maxLength={80}
              disabled={!isAdmin}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="family-subtitle-input">{t('onboarding.familySubtitleLabel')}</Label>
            <Input
              id="family-subtitle-input"
              value={familySubtitle}
              onChange={(e) => setFamilySubtitle(e.target.value)}
              placeholder={t('onboarding.familySubtitlePlaceholder')}
              maxLength={140}
              disabled={!isAdmin}
            />
          </div>
        </div>

        {isAdmin && (
          <Button onClick={handleSave} disabled={isPending || uploadingLogo}>
            {isPending ? t('common.saving') : t('common.save')}
          </Button>
        )}
      </Card>

      {/* Family Aesthetic */}
      <Card className="space-y-5">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-[var(--accent)]" />
            {t('settings.familyThemeTitle')}
          </CardTitle>
          <CardDescription>{t('settings.familyThemeSubtitle')}</CardDescription>
        </CardHeader>

        <div className="grid gap-3 md:grid-cols-3">
          {FAMILY_THEME_PRESETS.map((preset: FamilyThemePreset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setFamilyTheme(preset)}
              className={cn(
                'cursor-pointer rounded-2xl border p-4 text-left transition-all',
                familyTheme === preset
                  ? 'border-[var(--accent)] bg-[var(--bg-warm-tint)]/70 ring-2 ring-[var(--accent)]/20'
                  : 'border-[var(--border-soft)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]/60',
              )}
            >
              <p className="font-editorial text-base font-semibold">
                {t(`themes.${preset}.name`)}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                {t(`themes.${preset}.description`)}
              </p>
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            {t('settings.accentLabel')}
          </p>
          <div className="flex flex-wrap gap-2">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAccentColor(opt.hex)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs',
                  accentColor.toLowerCase() === opt.hex.toLowerCase()
                    ? 'border-[var(--ink-primary)] bg-[var(--bg-surface-muted)] font-semibold'
                    : 'border-[var(--border-soft)] bg-[var(--bg-surface)]',
                )}
              >
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: opt.hex }} />
                {t(opt.labelKey)}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Seasonal & Holiday Global Modes (Phase 5 foundation) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardHeader className="mb-0">
            <CardTitle className="flex items-center gap-2">
              <Snowflake className="h-5 w-5 text-[var(--accent)]" />
              {t('themes.seasons.title')}
            </CardTitle>
            <CardDescription>{t('themes.seasons.description')}</CardDescription>
          </CardHeader>
          <Badge tone="sage">
            <Sparkles className="h-3 w-3" />
            {t('themes.seasons.badge')}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          {SEASON_MODES.map((mode: SeasonMode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSeasonMode(mode)}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1.5 text-xs transition-colors',
                seasonMode === mode
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 font-semibold text-[var(--accent)]'
                  : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]',
              )}
            >
              {t(`themes.seasons.${mode}`)}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs text-[var(--ink-secondary)]">
          <input
            type="checkbox"
            checked={reduceSeasonEffects}
            onChange={(e) => setReduceSeasonEffects(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>{t('themes.seasons.reduceEffects')}</span>
        </label>
      </Card>

      {/* Invite Privacy */}
      <Card className="space-y-4">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--sage)]" />
            {t('settings.privacyTitle')}
          </CardTitle>
        </CardHeader>

        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-4">
          <input
            type="checkbox"
            checked={requireApproval}
            disabled={!isAdmin}
            onChange={(e) => setRequireApproval(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[var(--accent)]"
          />
          <div>
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              {t('settings.requireApprovalLabel')}
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              {t('settings.requireApprovalDesc')}
            </p>
          </div>
        </label>

        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              {t('settings.memberPhotoLimitTitle')}
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              {t('settings.memberPhotoLimitDesc')}
            </p>
          </div>
          <Select
            value={String(memberMaxPhotos)}
            disabled={!isAdmin}
            onValueChange={(val) => setMemberMaxPhotos(Number(val))}
          >
            <SelectTrigger className="sm:w-[175px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MEMBER_PHOTO_LIMIT_OPTIONS.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {t('family.photoLimitOption', { max: n })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isAdmin && (
          <Button onClick={handleSave} disabled={isPending || uploadingLogo}>
            {isPending ? t('common.saving') : t('common.save')}
          </Button>
        )}
      </Card>

      {/* Juls Plus & Family AI Quota */}
      <BillingPlanCard
        quota={aiQuota}
        stripeConfigured={stripeConfigured}
        hasYearlyPrice={hasYearlyPrice}
        isAdmin={isAdmin}
      />

      {/* Gentle Web Push Notifications */}
      <PushNotificationsCard
        vapidPublicKey={vapidPublicKey}
        databaseConfigured={supabaseConfigured}
      />

      {/* Personal preferences */}
      <Card className="space-y-3">
        <CardHeader className="mb-0">
          <CardTitle>{t('settings.personalTitle')}</CardTitle>
          <CardDescription>{t('settings.personalSubtitle')}</CardDescription>
        </CardHeader>
        <CozyControls />
      </Card>

      {/* Data Ownership, Export & Privacy */}
      <Card className="space-y-4">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-[var(--accent)]" />
            {t('settings.exportTitle')}
          </CardTitle>
          <CardDescription>{t('settings.exportSubtitle')}</CardDescription>
        </CardHeader>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && supabaseConfigured ? (
            <a href="/api/family/export" download>
              <Button type="button" variant="secondary">
                <Download className="h-4 w-4" />
                {t('settings.exportButton')}
              </Button>
            </a>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">{t('settings.exportAdminOnly')}</p>
          )}
          <Link
            href="/privacy"
            className="text-xs font-medium text-[var(--ink-secondary)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
          >
            {t('privacy.linkLabel')}
          </Link>
        </div>
      </Card>
    </div>
  )
}
