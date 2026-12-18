'use client'

import { useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { MorphIcon } from 'morphicons/react'
import { LampDesk as LampDeskIcon, Sun as SunIcon } from 'lucide'
import { Type } from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { LOCALES, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const emptySubscribe = () => () => {}

interface CozyControlsProps {
  compact?: boolean
  className?: string
}

export function CozyControls({ compact = false, className }: CozyControlsProps) {
  const { locale, setLocale, readingMode, setReadingMode, t } = useJuls()
  const { theme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  const isDark = mounted && theme === 'dark'

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {/* Language switcher ES / CA / EN */}
      <div
        className="inline-flex items-center rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] p-0.5"
        role="group"
        aria-label={t('controls.language')}
      >
        {LOCALES.map((loc: Locale) => (
          <button
            key={loc}
            type="button"
            onClick={() => setLocale(loc)}
            className={cn(
              'cursor-pointer rounded-full px-2.5 py-1 text-xs font-semibold uppercase transition-colors',
              locale === loc
                ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
            )}
          >
            {loc}
          </button>
        ))}
      </div>

      {/* Table Lamp / Day mode */}
      <button
        type="button"
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
        title={isDark ? t('controls.dayMode') : t('controls.lampMode')}
      >
        <MorphIcon
          icon={isDark ? SunIcon : LampDeskIcon}
          size={14}
          spring="smooth"
          reducedMotion="user"
          className={isDark ? 'text-[var(--honey)]' : 'text-[var(--accent)]'}
        />
        {!compact && <span>{isDark ? t('controls.dayMode') : t('controls.lampMode')}</span>}
      </button>

      {/* Easy Reading mode for grandparents */}
      <button
        type="button"
        onClick={() => setReadingMode(readingMode === 'comfortable' ? 'default' : 'comfortable')}
        className={cn(
          'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
          readingMode === 'comfortable'
            ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
            : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
        )}
        title={t('controls.readingModeHint')}
      >
        <Type className="h-3.5 w-3.5" />
        {!compact && <span>{t('controls.readingMode')}</span>}
      </button>
    </div>
  )
}
