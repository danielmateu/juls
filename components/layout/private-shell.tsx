'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { AnimatePresence, motion } from 'motion/react'
import { MorphIcon } from 'morphicons/react'
import {
  Book as BookIcon,
  BookHeart as BookHeartIcon,
  BookOpen as BookOpenIcon,
  BookOpenText as BookOpenTextIcon,
  HeartHandshake as HeartHandshakeIcon,
  Hourglass as HourglassIcon,
  LampDesk as LampDeskIcon,
  MailOpen as MailOpenIcon,
  Menu as MenuIcon,
  MessageCircle as MessageCircleIcon,
  MessageCircleHeart as MessageCircleHeartIcon,
  Quote as QuoteIcon,
  Settings as SettingsIcon,
  Settings2 as Settings2Icon,
  Sparkle as SparkleIcon,
  Sparkles as SparklesIcon,
  Sun as SunIcon,
  Users as UsersIcon,
  X as XIcon,
} from 'lucide'
import { BookOpenText, LogOut, MessageCircleHeart, Type } from 'lucide-react'
import { signOutAction } from '@/app/actions/auth'
import { useJuls } from '@/components/providers/juls-providers'
import { LOCALES, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { FamilyEmblemIcon } from '@/components/ui/family-emblem'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { HeaderMusicButton } from '@/components/music/header-music-button'
import { ShareAppButton } from '@/components/controls/share-app-button'
import { PwaInstallBanner } from '@/components/controls/pwa-install-banner'
import type { FamilyRow, FamilyProfileRow } from '@/lib/family/context'
import {
  canAccessSection,
  getFirstAllowedRoute,
  type FamilySectionKey,
} from '@/lib/family/permissions'

const emptySubscribe = () => () => {}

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
  const {
    t,
    locale,
    setLocale,
    readingMode,
    setReadingMode,
    setFamilyTheme,
    setAccentColor,
    setSeasonMode,
  } = useJuls()
  const { theme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )
  const isDark = mounted && theme === 'dark'

  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  // Apply the family's saved theme across the whole circle
  useEffect(() => {
    if (!family) return
    setFamilyTheme(family.theme_preset)
    setAccentColor(family.accent_color)
    setSeasonMode(family.season_mode)
  }, [family, setFamilyTheme, setAccentColor, setSeasonMode])

  // Close cozy popover menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const allNavItems: {
    section: FamilySectionKey
    href: string
    label: string
    idleIcon: typeof BookHeartIcon
    activeIcon: typeof BookOpenIcon
  }[] = [
    {
      section: 'album',
      href: '/album',
      label: t('nav.album'),
      idleIcon: BookHeartIcon,
      activeIcon: BookOpenIcon,
    },
    {
      section: 'jar',
      href: '/jar',
      label: t('nav.jar'),
      idleIcon: SparkleIcon,
      activeIcon: SparklesIcon,
    },
    {
      section: 'capsules',
      href: '/capsules',
      label: t('nav.capsules'),
      idleIcon: HourglassIcon,
      activeIcon: MailOpenIcon,
    },
    {
      section: 'quotes',
      href: '/quotes',
      label: t('nav.quotes'),
      idleIcon: QuoteIcon,
      activeIcon: MessageCircleHeartIcon,
    },
    {
      section: 'chat',
      href: '/chat',
      label: t('nav.chat'),
      idleIcon: MessageCircleIcon,
      activeIcon: MessageCircleHeartIcon,
    },
    {
      section: 'yearbook',
      href: '/yearbook',
      label: t('nav.yearbook'),
      idleIcon: BookIcon,
      activeIcon: BookOpenTextIcon,
    },
    {
      section: 'family',
      href: '/family',
      label: t('nav.family'),
      idleIcon: UsersIcon,
      activeIcon: HeartHandshakeIcon,
    },
  ]

  const desktopNavItems = allNavItems.filter((item) => canAccessSection(profile, item.section))
  const mobileBottomItems = desktopNavItems.filter(
    (item) => item.section !== 'yearbook' && item.section !== 'chat',
  )
  const canViewChat = canAccessSection(profile, 'chat')
  const canViewYearbook = canAccessSection(profile, 'yearbook')
  const homeHref = getFirstAllowedRoute(profile)

  const isNavActive = (href: string) =>
    pathname === href || (href === '/album' && pathname.startsWith('/album/'))

  return (
    <div className="paper-grain flex min-h-dvh flex-col pb-20 lg:pb-0">
      {/* Crisp Single-Row Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-15 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Family logo (uploaded photo or emblem) + clean single-line name */}
          <Link href={homeHref} className="flex min-w-0 items-center gap-2.5">
            {family?.logo_url ? (
              <span className="flex h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={family.logo_url}
                  alt={family.name}
                  className="h-full w-full object-cover"
                />
              </span>
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] shadow-xs">
                <FamilyEmblemIcon value={family?.logo_emoji} size={18} />
              </span>
            )}
            <div className="min-w-0">
              <p className="font-editorial truncate text-base font-semibold leading-tight text-[var(--ink-primary)] sm:text-lg">
                {family?.name || t('brand.name')}
              </p>
              {family?.subtitle && (
                <p className="hidden truncate text-[11px] text-[var(--ink-muted)] xl:block">
                  {family.subtitle}
                </p>
              )}
            </div>
          </Link>

          {/* Center: Desktop primary nav with MorphIcon + smooth sliding pill */}
          <nav className="hidden items-center gap-1 lg:flex">
            {desktopNavItems.map((item) => {
              const active = isNavActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? 'text-[var(--accent-foreground)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="juls-desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
                    />
                  )}
                  <MorphIcon
                    icon={active ? item.activeIcon : item.idleIcon}
                    size={16}
                    spring="smooth"
                    reducedMotion="user"
                  />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>

          {/* Right: Persistent Music Player + Minimal quick controls + cozy popover menu */}
          <div className="flex shrink-0 items-center gap-1.5">
            <HeaderMusicButton />
            <div className="relative flex shrink-0 items-center gap-1.5" ref={menuRef}>
              <button
              type="button"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              title={isDark ? t('controls.dayMode') : t('controls.lampMode')}
              aria-label={isDark ? t('controls.dayMode') : t('controls.lampMode')}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
            >
              <MorphIcon
                icon={isDark ? SunIcon : LampDeskIcon}
                size={16}
                spring="smooth"
                reducedMotion="user"
                className={isDark ? 'text-[var(--honey)]' : 'text-[var(--accent)]'}
              />
            </button>

            <Link
              href="/settings"
              title={t('nav.settings')}
              aria-label={t('nav.settings')}
              className={cn(
                'hidden h-9 w-9 items-center justify-center rounded-full border transition-colors lg:inline-flex',
                pathname === '/settings'
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                  : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
              )}
            >
              <MorphIcon
                icon={pathname === '/settings' ? Settings2Icon : SettingsIcon}
                size={16}
                spring="snappy"
                reducedMotion="user"
              />
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Menú"
              className={cn(
                'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors',
                menuOpen
                  ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]'
                  : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
              )}
            >
              <MorphIcon
                icon={menuOpen ? XIcon : MenuIcon}
                size={16}
                spring="snappy"
                reducedMotion="user"
              />
            </button>

            {/* Cozy Dropdown Menu */}
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="cozy-card absolute right-0 top-12 z-50 w-72 space-y-4 p-4"
                >
                  {profile && (
                    <div className="flex items-center gap-2.5 border-b border-[var(--border-soft)] pb-3">
                      <MemberAvatar
                        avatarUrl={profile.avatar_url}
                        emoji={profile.avatar_emoji}
                        name={profile.display_name}
                        size="md"
                        className="h-9 w-9"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                          {profile.display_name}
                        </p>
                        {profile.relationship_label && (
                          <p className="truncate text-xs text-[var(--ink-muted)]">
                            {profile.relationship_label}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    {canViewChat && (
                      <Link
                        href="/chat"
                        onClick={() => setMenuOpen(false)}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                          pathname === '/chat'
                            ? 'bg-[var(--accent)]/12 text-[var(--accent)]'
                            : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
                        )}
                      >
                        <MessageCircleHeart className="h-4 w-4 text-[var(--accent)]" />
                        {t('nav.chat')}
                      </Link>
                    )}
                    {canViewYearbook && (
                      <Link
                        href="/yearbook"
                        onClick={() => setMenuOpen(false)}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                          pathname === '/yearbook'
                            ? 'bg-[var(--accent)]/12 text-[var(--accent)]'
                            : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
                        )}
                      >
                        <BookOpenText className="h-4 w-4 text-[var(--accent)]" />
                        {t('nav.yearbook')}
                      </Link>
                    )}
                    <Link
                      href="/settings"
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                        pathname === '/settings'
                          ? 'bg-[var(--accent)]/12 text-[var(--accent)]'
                          : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
                      )}
                    >
                      <MorphIcon
                        icon={pathname === '/settings' ? Settings2Icon : SettingsIcon}
                        size={16}
                        spring="snappy"
                        reducedMotion="user"
                        className="text-[var(--accent)]"
                      />
                      {t('nav.settings')}
                    </Link>
                    <ShareAppButton mode="menu-item" align="end" />
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--border-soft)] pt-3">
                    <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      {t('controls.language')}
                    </p>
                    <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/60 p-1">
                      {LOCALES.map((loc: Locale) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setLocale(loc)}
                          className={cn(
                            'cursor-pointer rounded-lg py-1.5 text-xs font-semibold uppercase transition-colors',
                            locale === loc
                              ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                          )}
                        >
                          {loc}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setReadingMode(readingMode === 'comfortable' ? 'default' : 'comfortable')
                    }
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors',
                      readingMode === 'comfortable'
                        ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Type className="h-4 w-4" />
                      {t('controls.readingMode')}
                    </span>
                    <span className="text-[11px] font-semibold">
                      {readingMode === 'comfortable' ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  {supabaseConfigured && profile && (
                    <form action={signOutAction} className="border-t border-[var(--border-soft)] pt-2">
                      <button
                        type="submit"
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#B84A39] transition-colors hover:bg-[#B84A39]/10"
                      >
                        <LogOut className="h-4 w-4" />
                        {t('nav.logout')}
                      </button>
                    </form>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <PwaInstallBanner />
        {children}
      </main>

      {/* Mobile & Tablet PWA Bottom Tab Bar with MorphIcon + Sliding Active Pill */}
      {mobileBottomItems.length > 0 && (
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-soft)] bg-[var(--bg-surface)]/95 px-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-around gap-1">
            {mobileBottomItems.map((item) => {
              const active = isNavActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition-colors',
                    active ? 'text-[var(--accent)]' : 'text-[var(--ink-secondary)]',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="juls-mobile-tab-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 -z-10 rounded-2xl bg-[var(--accent)]/12"
                    />
                  )}
                  <MorphIcon
                    icon={active ? item.activeIcon : item.idleIcon}
                    size={18}
                    spring="bouncy"
                    reducedMotion="user"
                    strokeWidth={active ? 2.2 : 1.8}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </div>
        </nav>
      )}
    </div>
  )
}
