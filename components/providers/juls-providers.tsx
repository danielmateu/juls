'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { Toaster } from 'sonner'
import { SeasonalAtmosphere } from '@/components/atmosphere/seasonal-atmosphere'
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  getMessages,
  getNestedMessage,
  interpolate,
  type Locale,
  type Messages,
} from '@/lib/i18n'
import {
  DEFAULT_ACCENT_COLOR,
  DEFAULT_FAMILY_THEME,
  DEFAULT_SEASON_MODE,
  isFamilyThemePreset,
  isSeasonMode,
  isValidHexColor,
  resolveEffectiveSeason,
  type FamilyThemePreset,
  type ReadingMode,
  type SeasonMode,
} from '@/lib/theme'

interface JulsContextValue {
  locale: Locale
  setLocale: (next: Locale) => void
  messages: Messages
  t: (path: string, vars?: Record<string, string | number>) => string
  familyTheme: FamilyThemePreset
  setFamilyTheme: (next: FamilyThemePreset) => void
  accentColor: string
  setAccentColor: (hex: string) => void
  readingMode: ReadingMode
  setReadingMode: (next: ReadingMode) => void
  seasonMode: SeasonMode
  setSeasonMode: (next: SeasonMode) => void
  reduceSeasonEffects: boolean
  setReduceSeasonEffects: (next: boolean) => void
}

const JulsContext = createContext<JulsContextValue | null>(null)

const STORAGE_KEYS = {
  familyTheme: 'juls-family-theme',
  accentColor: 'juls-accent-color',
  readingMode: 'juls-reading-mode',
  seasonMode: 'juls-season-mode',
  reduceSeasonEffects: 'juls-reduce-season-effects',
} as const

const PREF_EVENT = 'juls-prefs-change'

function subscribePrefs(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener(PREF_EVENT, callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(PREF_EVENT, callback)
  }
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
    window.dispatchEvent(new Event(PREF_EVENT))
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

interface JulsProvidersProps {
  children: React.ReactNode
  initialLocale: Locale
  initialFamilyTheme?: FamilyThemePreset
  initialAccentColor?: string
  initialSeasonMode?: SeasonMode
}

export function JulsProviders({
  children,
  initialLocale,
  initialFamilyTheme = DEFAULT_FAMILY_THEME,
  initialAccentColor = DEFAULT_ACCENT_COLOR,
  initialSeasonMode = DEFAULT_SEASON_MODE,
}: JulsProvidersProps) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale ?? DEFAULT_LOCALE)

  const familyTheme = useSyncExternalStore<FamilyThemePreset>(
    subscribePrefs,
    () => {
      const stored = readStorage(STORAGE_KEYS.familyTheme)
      return stored && isFamilyThemePreset(stored) ? stored : initialFamilyTheme
    },
    () => initialFamilyTheme,
  )

  const accentColor = useSyncExternalStore<string>(
    subscribePrefs,
    () => {
      const stored = readStorage(STORAGE_KEYS.accentColor)
      return stored && isValidHexColor(stored) ? stored : initialAccentColor
    },
    () => initialAccentColor,
  )

  const readingMode = useSyncExternalStore<ReadingMode>(
    subscribePrefs,
    () => {
      const stored = readStorage(STORAGE_KEYS.readingMode)
      return stored === 'comfortable' ? 'comfortable' : 'default'
    },
    () => 'default',
  )

  const seasonMode = useSyncExternalStore<SeasonMode>(
    subscribePrefs,
    () => {
      const stored = readStorage(STORAGE_KEYS.seasonMode)
      return stored && isSeasonMode(stored) ? stored : initialSeasonMode
    },
    () => initialSeasonMode,
  )

  const reduceSeasonEffects = useSyncExternalStore<boolean>(
    subscribePrefs,
    () => readStorage(STORAGE_KEYS.reduceSeasonEffects) === 'true',
    () => false,
  )

  // Apply data attributes + accent variable to <html>
  useEffect(() => {
    const root = document.documentElement
    root.lang = locale
    root.dataset.familyTheme = familyTheme
    root.dataset.readingMode = readingMode
    root.dataset.seasonMode = resolveEffectiveSeason(seasonMode)
    root.style.setProperty('--accent', accentColor)
  }, [locale, familyTheme, accentColor, readingMode, seasonMode])

  // Register lightweight PWA Service Worker
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Non-fatal in dev or restricted browsers
      })
    }
  }, [])

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`
  }, [])

  const setFamilyTheme = useCallback((next: FamilyThemePreset) => {
    writeStorage(STORAGE_KEYS.familyTheme, next)
  }, [])

  const setAccentColor = useCallback((hex: string) => {
    if (!isValidHexColor(hex)) return
    writeStorage(STORAGE_KEYS.accentColor, hex)
  }, [])

  const setReadingMode = useCallback((next: ReadingMode) => {
    writeStorage(STORAGE_KEYS.readingMode, next)
  }, [])

  const setSeasonMode = useCallback((next: SeasonMode) => {
    writeStorage(STORAGE_KEYS.seasonMode, next)
  }, [])

  const setReduceSeasonEffects = useCallback((next: boolean) => {
    writeStorage(STORAGE_KEYS.reduceSeasonEffects, next ? 'true' : 'false')
  }, [])

  const messages = useMemo(() => getMessages(locale), [locale])

  const t = useCallback(
    (path: string, vars?: Record<string, string | number>) => {
      const raw = getNestedMessage(messages, path)
      return interpolate(raw, vars)
    },
    [messages],
  )

  const value = useMemo<JulsContextValue>(
    () => ({
      locale,
      setLocale,
      messages,
      t,
      familyTheme,
      setFamilyTheme,
      accentColor,
      setAccentColor,
      readingMode,
      setReadingMode,
      seasonMode,
      setSeasonMode,
      reduceSeasonEffects,
      setReduceSeasonEffects,
    }),
    [
      locale,
      setLocale,
      messages,
      t,
      familyTheme,
      setFamilyTheme,
      accentColor,
      setAccentColor,
      readingMode,
      setReadingMode,
      seasonMode,
      setSeasonMode,
      reduceSeasonEffects,
      setReduceSeasonEffects,
    ],
  )

  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <JulsContext.Provider value={value}>
        <SeasonalAtmosphere />
        {children}
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: 'var(--bg-surface)',
              color: 'var(--ink-primary)',
              border: '1px solid var(--border-soft)',
              borderRadius: '1rem',
            },
          }}
        />
      </JulsContext.Provider>
    </NextThemesProvider>
  )
}

export function useJuls() {
  const ctx = useContext(JulsContext)
  if (!ctx) {
    throw new Error('useJuls must be used inside JulsProviders')
  }
  return ctx
}
