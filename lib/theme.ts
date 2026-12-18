export const FAMILY_THEME_PRESETS = ['polaroid-paper', 'japanese-linen', 'cozy-wood'] as const
export type FamilyThemePreset = (typeof FAMILY_THEME_PRESETS)[number]

export const SEASON_MODES = [
  'none',
  'auto',
  'winter',
  'spring',
  'summer',
  'autumn',
  'christmas',
  'halloween',
  'easter',
] as const
export type SeasonMode = (typeof SEASON_MODES)[number]

export type ReadingMode = 'default' | 'comfortable'

export interface AccentOption {
  id: string
  hex: string
  labelKey: string
}

export const ACCENT_OPTIONS: AccentOption[] = [
  { id: 'terracotta', hex: '#C46D4E', labelKey: 'themes.accents.terracotta' },
  { id: 'sage', hex: '#6D8266', labelKey: 'themes.accents.sage' },
  { id: 'honey', hex: '#C89242', labelKey: 'themes.accents.honey' },
  { id: 'plum', hex: '#8E5A6B', labelKey: 'themes.accents.plum' },
  { id: 'slate', hex: '#556C82', labelKey: 'themes.accents.slate' },
  { id: 'cedar', hex: '#9A6B4C', labelKey: 'themes.accents.cedar' },
]

export const DEFAULT_FAMILY_THEME: FamilyThemePreset = 'polaroid-paper'
export const DEFAULT_ACCENT_COLOR = '#C46D4E'
export const DEFAULT_SEASON_MODE: SeasonMode = 'none'

export function isValidHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value)
}

export function isFamilyThemePreset(value: string): value is FamilyThemePreset {
  return (FAMILY_THEME_PRESETS as readonly string[]).includes(value)
}

export function isSeasonMode(value: string): value is SeasonMode {
  return (SEASON_MODES as readonly string[]).includes(value)
}

/**
 * Computes Gregorian Easter Sunday (month 1..12, day 1..31) for any given year.
 */
export function getEasterSunday(year: number): { month: number; day: number } {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return { month, day }
}

/**
 * Resolves 'auto' into a concrete seasonal or holiday atmosphere based on calendar date.
 */
export function resolveEffectiveSeason(
  mode: SeasonMode,
  date: Date = new Date(),
): Exclude<SeasonMode, 'auto'> {
  if (mode !== 'auto') return mode

  const year = date.getFullYear()
  const month = date.getMonth() + 1 // 1..12
  const day = date.getDate()

  // Holiday windows first
  if ((month === 12 && day >= 12) || (month === 1 && day <= 6)) return 'christmas'
  if (month === 10 && day >= 24) return 'halloween'

  // Easter window: Palm Sunday (7 days before) through Easter Monday (1 day after)
  const easter = getEasterSunday(year)
  const easterMs = Date.UTC(year, easter.month - 1, easter.day)
  const todayMs = Date.UTC(year, month - 1, day)
  const diffDays = Math.round((todayMs - easterMs) / (1000 * 60 * 60 * 24))
  if (diffDays >= -7 && diffDays <= 1) return 'easter'

  // Astronomical / meteorological seasons (Northern Hemisphere)
  if ((month === 3 && day >= 20) || month === 4 || month === 5 || (month === 6 && day < 21)) {
    return 'spring'
  }
  if ((month === 6 && day >= 21) || month === 7 || month === 8 || (month === 9 && day < 22)) {
    return 'summer'
  }
  if ((month === 9 && day >= 22) || month === 10 || month === 11 || (month === 12 && day < 21)) {
    return 'autumn'
  }
  return 'winter'
}
