'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { createFamilyAction } from '@/app/actions/family'
import { useJuls } from '@/components/providers/juls-providers'
import {
  ACCENT_OPTIONS,
  FAMILY_THEME_PRESETS,
  type FamilyThemePreset,
} from '@/lib/theme'
import { normalizeInviteCode } from '@/lib/family/invite-utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export function FamilyOnboarding() {
  const { t, familyTheme, setFamilyTheme, accentColor, setAccentColor } = useJuls()
  const router = useRouter()
  const [familyName, setFamilyName] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [creatorName, setCreatorName] = useState('')
  const [relationship, setRelationship] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [isPending, startTransition] = useTransition()

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const res = await createFamilyAction({
        familyName,
        subtitle,
        themePreset: familyTheme,
        accentColor,
        creatorDisplayName: creatorName,
        creatorRelationship: relationship,
        creatorEmoji: '🌿',
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      router.push('/album')
      router.refresh()
    })
  }

  const handleJoinCode = (e: React.FormEvent) => {
    e.preventDefault()
    const normalized = normalizeInviteCode(inviteCode)
    if (!normalized) return
    router.push(`/join/${encodeURIComponent(normalized)}`)
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="mb-6 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            <Sparkles className="h-3.5 w-3.5" />
            Juls
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
            {t('onboarding.title')}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">{t('onboarding.subtitle')}</p>
        </div>

        <form onSubmit={handleCreate} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="fam-name">{t('onboarding.familyNameLabel')}</Label>
              <Input
                id="fam-name"
                required
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                placeholder={t('onboarding.familyNamePlaceholder')}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="fam-subtitle">
                {t('onboarding.familySubtitleLabel')}{' '}
                <span className="text-xs text-[var(--ink-muted)]">({t('common.optional')})</span>
              </Label>
              <Input
                id="fam-subtitle"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder={t('onboarding.familySubtitlePlaceholder')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="your-name">{t('onboarding.yourNameLabel')}</Label>
              <Input
                id="your-name"
                required
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder={t('onboarding.yourNamePlaceholder')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="your-rel">{t('onboarding.yourRelationshipLabel')}</Label>
              <Input
                id="your-rel"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder={t('onboarding.yourRelationshipPlaceholder')}
              />
            </div>
          </div>

          {/* Starting Family Theme */}
          <div className="space-y-2">
            <Label>{t('controls.theme')}</Label>
            <div className="grid gap-3 sm:grid-cols-3">
              {FAMILY_THEME_PRESETS.map((preset: FamilyThemePreset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFamilyTheme(preset)}
                  className={cn(
                    'cursor-pointer rounded-2xl border p-3 text-left transition-all',
                    familyTheme === preset
                      ? 'border-[var(--accent)] bg-[var(--bg-warm-tint)]/70'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)]',
                  )}
                >
                  <p className="font-editorial text-sm font-semibold">
                    {t(`themes.${preset}.name`)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                    {t(`themes.${preset}.description`)}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAccentColor(opt.hex)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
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

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? t('onboarding.creating') : t('onboarding.createButton')}
          </Button>
        </form>
      </Card>

      <Card className="p-6">
        <form onSubmit={handleJoinCode} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="onboard-join">{t('onboarding.orJoinTitle')}</Label>
            <Input
              id="onboard-join"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder={t('onboarding.orJoinPlaceholder')}
              className="font-mono uppercase tracking-wider"
            />
          </div>
          <Button type="submit" variant="secondary">
            {t('landing.joinCodeButton')}
          </Button>
        </form>
      </Card>
    </div>
  )
}
