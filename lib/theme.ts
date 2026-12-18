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
 * Resolves 'auto' into a concrete seasonal or holiday atmosphere based on calendar date.
 * Prepared now so Phase 5 seasonal themes & subtle ambient overlays plug in cleanly.
 */
export function resolveEffectiveSeason(mode: SeasonMode, date: Date = new Date()): Exclude<SeasonMode, 'auto'> {
  if (mode !== 'auto') return mode

  const month = date.getMonth() + 1 // 1..12
  const day = date.getDate()

  // Holiday windows first
  if ((month === 12 && day >= 12) || (month === 1 && day <= 6)) return 'christmas'
  if (month === 10 && day >= 24) return 'halloween'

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
