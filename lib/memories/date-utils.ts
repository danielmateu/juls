import type { Locale } from '@/lib/i18n'

export const MEMORY_MOODS = [
  'warm',
  'funny',
  'proud',
  'nostalgic',
  'everyday',
  'celebration',
] as const
export type MemoryMood = (typeof MEMORY_MOODS)[number]

export const MEMORY_MOOD_EMOJI: Record<MemoryMood, string> = {
  warm: '☀️',
  funny: '😄',
  proud: '🌟',
  nostalgic: '🕰️',
  everyday: '☕',
  celebration: '🎉',
}

export const MEMORY_PRECISIONS = ['day', 'month', 'year'] as const
export type MemoryDatePrecision = (typeof MEMORY_PRECISIONS)[number]

export const MEMORY_REACTIONS = ['heart', 'tears', 'laugh', 'sparkle', 'hug'] as const
export type MemoryReactionKind = (typeof MEMORY_REACTIONS)[number]

export const MEMORY_REACTION_EMOJI: Record<MemoryReactionKind, string> = {
  heart: '❤️',
  tears: '🥹',
  laugh: '😂',
  sparkle: '✨',
  hug: '🫂',
}

const INTL_LOCALE: Record<Locale, string> = {
  es: 'es-ES',
  ca: 'ca-ES',
  en: 'en-US',
}

export function parseIsoDateParts(isoDate: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null
  return { year, month, day }
}

export function formatMemoryDate(
  isoDate: string,
  precision: MemoryDatePrecision,
  locale: Locale,
): string {
  const parts = parseIsoDateParts(isoDate)
  if (!parts) return isoDate

  if (precision === 'year') {
    return String(parts.year)
  }

  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0))
  const intl = INTL_LOCALE[locale] ?? 'es-ES'

  if (precision === 'month') {
    const formatted = new Intl.DateTimeFormat(intl, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date)
    return formatted.charAt(0).toUpperCase() + formatted.slice(1)
  }

  return new Intl.DateTimeFormat(intl, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function getMonthGroupKey(isoDate: string): string {
  const parts = parseIsoDateParts(isoDate)
  if (!parts) return '0000-00'
  return `${parts.year}-${String(parts.month).padStart(2, '0')}`
}

export function formatMonthGroupLabel(groupKey: string, locale: Locale): string {
  const match = /^(\d{4})-(\d{2})$/.exec(groupKey)
  if (!match) return groupKey
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 15, 12, 0, 0))
  const intl = INTL_LOCALE[locale] ?? 'es-ES'
  const formatted = new Intl.DateTimeFormat(intl, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

/**
 * Checks whether a past memory happened "On This Day" relative to `referenceDate`.
 * Handles Feb 29 memories gracefully on non-leap years (shown on Feb 28).
 */
export function isOnThisDay(isoDate: string, referenceDate: Date = new Date()): boolean {
  const parts = parseIsoDateParts(isoDate)
  if (!parts) return false

  const refYear = referenceDate.getFullYear()
  const refMonth = referenceDate.getMonth() + 1
  const refDay = referenceDate.getDate()

  if (parts.year >= refYear) return false
  if (parts.month === refMonth && parts.day === refDay) return true

  const isRefLeap = (refYear % 4 === 0 && refYear % 100 !== 0) || refYear % 400 === 0
  if (!isRefLeap && parts.month === 2 && parts.day === 29 && refMonth === 2 && refDay === 28) {
    return true
  }
  return false
}

export function getTodayIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export interface UpcomingBirthday {
  daysUntil: number
  turningAge: number | null
  nextDateIso: string
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/**
 * Returns upcoming birthday info if the person's birthday falls within `windowDays`
 * (default 30 days, inclusive of today = 0). Handles Feb 29 on non-leap years (Feb 28)
 * and year wrap-around (e.g. Dec 21 -> Jan 5).
 */
export function getUpcomingBirthday(
  isoBirthDate: string | null | undefined,
  referenceDate: Date = new Date(),
  windowDays = 30,
): UpcomingBirthday | null {
  if (!isoBirthDate) return null
  const parts = parseIsoDateParts(isoBirthDate)
  if (!parts) return null

  const refYear = referenceDate.getFullYear()
  const refMonth = referenceDate.getMonth() + 1
  const refDay = referenceDate.getDate()
  const refUtcMs = Date.UTC(refYear, refMonth - 1, refDay)

  const resolveDayForYear = (year: number) => {
    if (parts.month === 2 && parts.day === 29 && !isLeapYear(year)) {
      return 28
    }
    return parts.day
  }

  let candidateYear = refYear
  let candidateDay = resolveDayForYear(candidateYear)
  let candidateUtcMs = Date.UTC(candidateYear, parts.month - 1, candidateDay)

  if (candidateUtcMs < refUtcMs) {
    candidateYear = refYear + 1
    candidateDay = resolveDayForYear(candidateYear)
    candidateUtcMs = Date.UTC(candidateYear, parts.month - 1, candidateDay)
  }

  const daysUntil = Math.round((candidateUtcMs - refUtcMs) / 86_400_000)
  if (daysUntil < 0 || daysUntil > windowDays) return null

  const age = candidateYear - parts.year
  const nextDateIso = `${candidateYear}-${String(parts.month).padStart(2, '0')}-${String(candidateDay).padStart(2, '0')}`

  return {
    daysUntil,
    turningAge: age > 0 ? age : null,
    nextDateIso,
  }
}

export function formatShortDayMonth(isoDate: string, locale: Locale): string {
  const parts = parseIsoDateParts(isoDate)
  if (!parts) return isoDate
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0))
  const intl = INTL_LOCALE[locale] ?? 'es-ES'
  return new Intl.DateTimeFormat(intl, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date)
}

/**
 * Computes current age in completed years (or months for infants < 1 year).
 */
export function getCurrentAge(
  isoBirthDate: string | null | undefined,
  referenceDate: Date = new Date(),
): { years: number; months: number } | null {
  if (!isoBirthDate) return null
  const parts = parseIsoDateParts(isoBirthDate)
  if (!parts) return null

  const refYear = referenceDate.getFullYear()
  const refMonth = referenceDate.getMonth() + 1
  const refDay = referenceDate.getDate()

  let years = refYear - parts.year
  let months = refMonth - parts.month
  if (refDay < parts.day) {
    months -= 1
  }
  if (months < 0) {
    years -= 1
    months += 12
  }
  if (years < 0) return null
  return { years, months }
}
