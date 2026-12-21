'use client'

import { useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { MorphIcon } from 'morphicons/react'
import { LampDesk as LampDeskIcon, Sun as SunIcon } from 'lucide'
import { SlidersHorizontal, Type } from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { LOCALES, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const emptySubscribe = () => () => {}

interface CozyControlsProps {
  compact?: boolean
  menu?: boolean
  className?: string
}

export function CozyControls({ compact = false, menu = false, className }: CozyControlsProps) {
  const { locale, setLocale, readingMode, setReadingMode, t } = useJuls()
  const { theme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  const isDark = mounted && theme === 'dark'

  if (menu) {
    return (
      <div className={cn('inline-flex items-center', className)}>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`${t('controls.language')} · ${t('nav.settings')}`}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold uppercase text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
              <span>{locale}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 space-y-3 p-3.5">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t('controls.language')}
              </p>
              <div
                className="grid grid-cols-3 gap-1 rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/60 p-0.5"
                role="group"
                aria-label={t('controls.language')}
              >
                {LOCALES.map((loc: Locale) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocale(loc)}
                    className={cn(
                      'cursor-pointer rounded-full py-1.5 text-xs font-semibold uppercase transition-colors',
                      locale === loc
                        ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                    )}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-[var(--border-soft)] pt-2.5">
              <button
                type="button"
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
              >
                <span className="inline-flex items-center gap-2">
                  <MorphIcon
                    icon={isDark ? SunIcon : LampDeskIcon}
                    size={15}
                    spring="smooth"
                    reducedMotion="user"
                    className={isDark ? 'text-[var(--honey)]' : 'text-[var(--accent)]'}
                  />
                  <span>{isDark ? t('controls.dayMode') : t('controls.lampMode')}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setReadingMode(readingMode === 'comfortable' ? 'default' : 'comfortable')
                }
                aria-pressed={readingMode === 'comfortable'}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition-colors',
                  readingMode === 'comfortable'
                    ? 'bg-[var(--accent)]/12 font-semibold text-[var(--accent)]'
                    : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <Type className="h-3.5 w-3.5" />
                  <span>{t('controls.readingMode')}</span>
                </span>
                <span
                  className={cn(
                    'h-2 w-2 rounded-full transition-colors',
                    readingMode === 'comfortable'
                      ? 'bg-[var(--accent)]'
                      : 'bg-[var(--border-strong)]',
                  )}
                />
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    )
  }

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
