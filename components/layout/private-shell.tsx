'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BookHeart,
  BookOpenText,
  Hourglass,
  LogOut,
  Quote,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react'
import { signOutAction } from '@/app/actions/auth'
import { useJuls } from '@/components/providers/juls-providers'
import { CozyControls } from '@/components/controls/cozy-controls'
import { cn } from '@/lib/utils'
import type { FamilyRow, FamilyProfileRow } from '@/lib/family/context'

interface PrivateShellProps {
  children: React.ReactNode
  family: FamilyRow | null
  profile: FamilyProfileRow | null
  supabaseConfigured: boolean
}

export function PrivateShell({
  children,
  family,
  profile,
  supabaseConfigured,
}: PrivateShellProps) {
  const pathname = usePathname()
  const { t, setFamilyTheme, setAccentColor, setSeasonMode } = useJuls()

  // Apply the family's saved theme across the whole circle
  useEffect(() => {
    if (!family) return
    setFamilyTheme(family.theme_preset)
    setAccentColor(family.accent_color)
    setSeasonMode(family.season_mode)
  }, [family, setFamilyTheme, setAccentColor, setSeasonMode])

  const navItems = [
    { href: '/album', label: t('nav.album'), icon: BookHeart },
    { href: '/jar', label: t('nav.jar'), icon: Sparkles },
    { href: '/capsules', label: t('nav.capsules'), icon: Hourglass },
    { href: '/quotes', label: t('nav.quotes'), icon: Quote },
    { href: '/yearbook', label: t('nav.yearbook'), icon: BookOpenText },
    { href: '/family', label: t('nav.family'), icon: Users },
    { href: '/settings', label: t('nav.settings'), icon: Settings },
  ]

  const isNavActive = (href: string) =>
    pathname === href || (href === '/album' && pathname.startsWith('/album/'))

  return (
    <div className="paper-grain flex min-h-dvh flex-col pb-20 md:pb-0">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/album" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-sm font-bold text-[var(--accent-foreground)] shadow-sm">
                {profile?.avatar_emoji || 'J'}
              </span>
              <div>
                <p className="font-editorial text-base font-semibold leading-tight text-[var(--ink-primary)]">
                  {family?.name || t('brand.name')}
                </p>
                {family?.subtitle && (
                  <p className="hidden text-xs text-[var(--ink-muted)] sm:block">
                    {family.subtitle}
                  </p>
                )}
              </div>
            </Link>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = isNavActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            <CozyControls compact />
            <Link
              href="/yearbook"
              title={t('nav.yearbook')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] md:hidden"
            >
              <BookOpenText className="h-4 w-4" />
            </Link>
            <Link
              href="/settings"
              title={t('nav.settings')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] md:hidden"
            >
              <Settings className="h-4 w-4" />
            </Link>
            {supabaseConfigured && profile && (
              <form action={signOutAction}>
                <button
                  type="submit"
                  title={t('nav.logout')}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      {/* Mobile PWA Bottom Nav (5 core cozy tabs) */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-soft)] bg-[var(--bg-surface)]/95 px-1.5 py-1.5 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {[navItems[0], navItems[1], navItems[2], navItems[3], navItems[5]].map((item) => {
            const Icon = item.icon
            const active = isNavActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-medium',
                  active
                    ? 'bg-[var(--accent)]/12 text-[var(--accent)]'
                    : 'text-[var(--ink-secondary)]',
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
