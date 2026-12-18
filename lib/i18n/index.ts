import es from '@/messages/es.json'
import ca from '@/messages/ca.json'
import en from '@/messages/en.json'

export const LOCALES = ['es', 'ca', 'en'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'es'
export const LOCALE_COOKIE = 'juls-locale'

export type Messages = typeof es

const DICTIONARIES: Record<Locale, Messages> = { es, ca, en }

export function isLocale(value: string | undefined | null): value is Locale {
  return Boolean(value && (LOCALES as readonly string[]).includes(value))
}

export function getMessages(locale: Locale): Messages {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE]
}

export function detectLocaleFromHeader(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE
  const lower = acceptLanguage.toLowerCase()
  const candidates = lower.split(',').map((part) => part.split(';')[0]?.trim().slice(0, 2))
  for (const c of candidates) {
    if (isLocale(c)) return c
  }
  return DEFAULT_LOCALE
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`,
  )
}

export function getNestedMessage(messages: Messages, path: string): string {
  const segments = path.split('.')
  let current: unknown = messages
  for (const segment of segments) {
    if (current && typeof current === 'object' && segment in current) {
      current = (current as Record<string, unknown>)[segment]
    } else {
      return path
    }
  }
  return typeof current === 'string' ? current : path
}
