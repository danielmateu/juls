'use client'

import { useState, useTransition } from 'react'
import { Palette, ShieldCheck, Snowflake, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { updateFamilySettingsAction } from '@/app/actions/family'
import { useJuls } from '@/components/providers/juls-providers'
import { CozyControls } from '@/components/controls/cozy-controls'
import { PushNotificationsCard } from '@/components/settings/push-notifications-card'
import {
  ACCENT_OPTIONS,
  FAMILY_THEME_PRESETS,
  SEASON_MODES,
  type FamilyThemePreset,
  type SeasonMode,
} from '@/lib/theme'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface FamilySettingsClientProps {
  isAdmin: boolean
  supabaseConfigured: boolean
  initialRequireApproval: boolean
  vapidPublicKey: string | null
}

export function FamilySettingsClient({
  isAdmin,
  supabaseConfigured,
  initialRequireApproval,
  vapidPublicKey,
}: FamilySettingsClientProps) {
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
  const [requireApproval, setRequireApproval] = useState(initialRequireApproval)
  const [isPending, startTransition] = useTransition()

  const handleSave = () => {
    if (!supabaseConfigured) {
      toast.success(t('settings.savedToast'))
      return
    }
    startTransition(async () => {
      const res = await updateFamilySettingsAction({
        themePreset: familyTheme,
        accentColor,
        seasonMode,
        requireInviteApproval: requireApproval,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('settings.savedToast'))
    })
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
          {t('settings.title')}
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">{t('settings.subtitle')}</p>
      </div>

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

        {isAdmin && (
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? t('common.saving') : t('common.save')}
          </Button>
        )}
      </Card>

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
    </div>
  )
}
