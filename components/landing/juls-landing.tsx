'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import {
  ArrowRight,
  Camera,
  Heart,
  Info,
  Lock,
  Mic,
  Palette,
  Quote,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { CozyControls } from '@/components/controls/cozy-controls'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  ACCENT_OPTIONS,
  FAMILY_THEME_PRESETS,
  SEASON_MODES,
  type FamilyThemePreset,
  type SeasonMode,
} from '@/lib/theme'
import { normalizeInviteCode } from '@/lib/family/invite-utils'
import { cn } from '@/lib/utils'

interface JulsLandingProps {
  supabaseConfigured: boolean
  isLoggedIn: boolean
}

export function JulsLanding({ supabaseConfigured, isLoggedIn }: JulsLandingProps) {
  const {
    t,
    familyTheme,
    setFamilyTheme,
    accentColor,
    setAccentColor,
    seasonMode,
    setSeasonMode,
  } = useJuls()
  const router = useRouter()
  const [joinCode, setJoinCode] = useState('')

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const normalized = normalizeInviteCode(joinCode)
    if (!normalized) return
    router.push(`/join/${encodeURIComponent(normalized)}`)
  }

  return (
    <div className="paper-grain min-h-dvh">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] shadow-sm">
            <Heart className="h-5 w-5 fill-[var(--accent)] text-[var(--accent)]" />
          </span>
          <div className="min-w-0">
            <span className="font-editorial block truncate text-xl font-semibold leading-none text-[var(--ink-primary)]">
              {t('brand.name')}
            </span>
            <span className="hidden text-[11px] text-[var(--ink-muted)] sm:block">
              {t('brand.tagline')}
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <CozyControls compact className="sm:hidden" />
          <CozyControls className="hidden sm:flex" />
          <Link href={isLoggedIn ? '/album' : '/login'}>
            <Button size="sm">
              {isLoggedIn ? t('nav.openAlbum') : t('nav.login')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-16 px-4 pb-20 pt-4 sm:px-6">
        {/* Local Preview Notice when Supabase env vars are not set yet */}
        {!supabaseConfigured && (
          <div className="flex items-start gap-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-warm-tint)]/70 px-4 py-3.5 text-sm">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div>
              <span className="font-semibold text-[var(--ink-primary)]">
                {t('landing.setupBannerTitle')}:{' '}
              </span>
              <span className="text-[var(--ink-secondary)]">{t('landing.setupBannerText')}</span>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <Badge tone="accent">
              <Sparkles className="h-3.5 w-3.5" />
              {t('landing.eyebrow')}
            </Badge>

            <h1 className="font-editorial text-4xl font-semibold leading-[1.12] text-[var(--ink-primary)] sm:text-5xl">
              {t('landing.heroTitle')}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
              {t('landing.heroSubtitle')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href={isLoggedIn ? '/album' : '/login'}>
                <Button size="lg">
                  {t('landing.primaryCta')}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/album">
                <Button variant="outline" size="lg">
                  {t('nav.album')}
                </Button>
              </Link>
            </div>

            {/* Easy-peasy code entry right from landing */}
            <form
              onSubmit={handleJoinSubmit}
              className="cozy-card flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex-1">
                <p className="mb-1 text-xs font-medium text-[var(--ink-secondary)]">
                  {t('landing.secondaryCta')}
                </p>
                <Input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder={t('landing.joinCodePlaceholder')}
                  className="h-10 font-mono uppercase tracking-wider"
                />
              </div>
              <Button type="submit" variant="secondary" className="sm:mt-5">
                {t('landing.joinCodeButton')}
              </Button>
            </form>
          </div>

          {/* Cozy Scrapbook Collage Preview */}
          <div className="relative lg:col-span-6">
            <div className="grid gap-5 sm:grid-cols-2">
              {/* Sample Polaroid Card */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="polaroid-frame"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-gradient-to-br from-[#F2DFCA] via-[#E5C29F] to-[#C46D4E]/70 p-4">
                  <div className="absolute right-4 top-4 h-12 w-12 rounded-full bg-[#F8D89E]/90 blur-[1px]" />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#6D8266]/80 to-transparent" />
                  <div className="relative flex h-full flex-col justify-between">
                    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#2D2620] backdrop-blur-sm">
                      <Camera className="h-3 w-3 text-[var(--accent)]" />
                      Polaroid &apos;94
                    </span>
                    <span className="text-xs font-medium text-white drop-shadow-sm">
                      🏡 Casa de la abuela
                    </span>
                  </div>
                </div>
                <p className="font-handwriting mt-3 text-xl leading-snug text-[var(--ink-primary)]">
                  {t('landing.samplePolaroid1Caption')}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {t('landing.samplePolaroid1Story')}
                </p>
              </motion.div>

              <div className="flex flex-col gap-5">
                {/* Sample Voice Note Card */}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.08 }}
                  className="cozy-card p-4"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                      <Mic className="h-3.5 w-3.5" />
                      {t('landing.samplePolaroid2Caption')}
                    </span>
                    <span className="text-base">👵</span>
                  </div>
                  <div className="mb-2.5 flex h-8 items-center gap-1 rounded-xl bg-[var(--bg-surface-muted)] px-3">
                    {[35, 65, 90, 50, 80, 45, 95, 60, 40, 75, 55, 85, 45, 30, 60, 40].map(
                      (h, idx) => (
                        <span
                          key={idx}
                          style={{ height: `${h}%` }}
                          className="w-1 flex-1 rounded-full bg-[var(--accent)]/75"
                        />
                      ),
                    )}
                  </div>
                  <p className="text-xs italic leading-relaxed text-[var(--ink-secondary)]">
                    {t('landing.samplePolaroid2Story')}
                  </p>
                </motion.div>

                {/* Sample Sealed Time Capsule */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.14 }}
                  className="polaroid-frame polaroid-frame-alt !p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-editorial text-sm font-semibold text-[var(--ink-primary)]">
                        {t('landing.sampleCapsuleTitle')}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        {t('landing.sampleCapsuleStatus')}
                      </p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#B84A39] text-white shadow-inner">
                      <Lock className="h-4 w-4" />
                    </span>
                  </div>
                </motion.div>

                {/* Sample Quote Card */}
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.2 }}
                  className="cozy-card bg-[var(--bg-warm-tint)]/60 p-4"
                >
                  <Quote className="mb-1.5 h-4 w-4 text-[var(--accent)]" />
                  <p className="font-editorial text-sm leading-snug text-[var(--ink-primary)]">
                    {t('landing.sampleQuoteText')}
                  </p>
                  <p className="font-handwriting mt-1.5 text-lg text-[var(--ink-secondary)]">
                    — {t('landing.sampleQuoteSpeaker')}
                  </p>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Theme & Aesthetic Customizer Sandbox */}
        <section className="cozy-card p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                <Palette className="h-3.5 w-3.5" />
                {t('controls.theme')}
              </div>
              <h2 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
                {t('landing.previewTitle')}
              </h2>
              <p className="text-sm text-[var(--ink-secondary)]">{t('landing.previewSubtitle')}</p>
            </div>
            <Badge tone="sage">{t('themes.seasons.badge')}</Badge>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {FAMILY_THEME_PRESETS.map((preset: FamilyThemePreset) => {
              const active = familyTheme === preset
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFamilyTheme(preset)}
                  className={cn(
                    'cursor-pointer rounded-2xl border p-4 text-left transition-all',
                    active
                      ? 'border-[var(--accent)] bg-[var(--bg-warm-tint)]/70 ring-2 ring-[var(--accent)]/20'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]/60',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-editorial text-base font-semibold text-[var(--ink-primary)]">
                      {t(`themes.${preset}.name`)}
                    </span>
                    <span
                      className={cn(
                        'h-3 w-3 rounded-full border',
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)]'
                          : 'border-[var(--border-strong)]',
                      )}
                    />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {t(`themes.${preset}.description`)}
                  </p>
                </button>
              )
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--border-soft)] pt-5">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">
              {t('settings.accentLabel')}:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAccentColor(opt.hex)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-all',
                    accentColor.toLowerCase() === opt.hex.toLowerCase()
                      ? 'border-[var(--ink-primary)] bg-[var(--bg-surface-muted)] font-semibold'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]',
                  )}
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: opt.hex }}
                  />
                  {t(opt.labelKey)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border-soft)] pt-4">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">
              {t('themes.seasons.title')}:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {SEASON_MODES.map((mode: SeasonMode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSeasonMode(mode)}
                  className={cn(
                    'cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors',
                    seasonMode === mode
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 font-semibold text-[var(--accent)]'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]',
                  )}
                >
                  {t(`themes.seasons.${mode}`)}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="space-y-6">
          <h2 className="font-editorial text-center text-3xl font-semibold text-[var(--ink-primary)]">
            {t('landing.featuresTitle')}
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            {[
              { key: 'privacy', icon: ShieldCheck },
              { key: 'studio', icon: Camera },
              { key: 'rituals', icon: Sparkles },
              { key: 'profiles', icon: Users },
            ].map(({ key, icon: Icon }) => (
              <Card key={key} className="flex items-start gap-4 p-6">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-warm-tint)] text-[var(--accent)]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-editorial text-lg font-semibold text-[var(--ink-primary)]">
                    {t(`landing.features.${key}.title`)}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {t(`landing.features.${key}.description`)}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
