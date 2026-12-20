import { createAvatar } from '@dicebear/core'
import { lorelei, micah, notionists, thumbs } from '@dicebear/collection'

export const AVATAR_STYLES = ['notionists', 'micah', 'lorelei', 'thumbs'] as const
export type AvatarStyleId = (typeof AVATAR_STYLES)[number]

export const AVATAR_PRESET_SEEDS = [
  'aurora',
  'cedro',
  'miel',
  'olivo',
  'alba',
  'brisa',
  'sol',
  'nube',
] as const

const WARM_PALETTE = ['F3E5D8', 'E8EFE7', 'F6E7CB', 'EFE4EA', 'E5ECF2', 'F2E6DD']

const STYLE_MAP = {
  notionists,
  micah,
  lorelei,
  thumbs,
} as const

export interface ParsedAvatarToken {
  style: AvatarStyleId
  seed: string
}

const AVATAR_TOKEN_REGEX = /^avatar:(notionists|micah|lorelei|thumbs):([a-zA-Z0-9_-]{1,48})$/

export function isAvatarToken(value: string | null | undefined): boolean {
  if (!value) return false
  return AVATAR_TOKEN_REGEX.test(value.trim())
}

export function buildAvatarToken(style: AvatarStyleId, seed: string): string {
  const safeSeed = seed
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 48)
  return `avatar:${style}:${safeSeed || 'juls'}`
}

export function parseAvatarToken(
  value: string | null | undefined,
  fallbackName?: string | null,
): ParsedAvatarToken {
  const trimmed = value?.trim() ?? ''
  const match = AVATAR_TOKEN_REGEX.exec(trimmed)
  if (match) {
    return {
      style: match[1] as AvatarStyleId,
      seed: match[2],
    }
  }

  // Upgrade legacy emojis seamlessly into deterministic modern Notionists portraits
  const seedBase = (fallbackName?.trim() || trimmed || 'juls').slice(0, 48)
  return {
    style: 'notionists',
    seed: seedBase,
  }
}

export function generateRandomAvatarSeed(): string {
  return `juls-${Math.random().toString(36).slice(2, 9)}`
}

const dataUriCache = new Map<string, string>()

/**
 * Generates a lightweight, deterministic, warm-toned SVG data URI locally
 * (zero external requests, crisp at every size).
 */
export function getIllustratedAvatarDataUri(
  tokenOrLegacyEmoji: string | null | undefined,
  fallbackName?: string | null,
): string {
  const parsed = parseAvatarToken(tokenOrLegacyEmoji, fallbackName)
  const cacheKey = `${parsed.style}:${parsed.seed}`
  const cached = dataUriCache.get(cacheKey)
  if (cached) return cached

  const styleModule = STYLE_MAP[parsed.style]
  // Each DiceBear collection style shares the same createAvatar options contract
  const svgUri = createAvatar(styleModule as Parameters<typeof createAvatar>[0], {
    seed: parsed.seed,
    backgroundColor: WARM_PALETTE,
    radius: 0,
  }).toDataUri()

  if (dataUriCache.size > 200) {
    const firstKey = dataUriCache.keys().next().value
    if (firstKey) dataUriCache.delete(firstKey)
  }
  dataUriCache.set(cacheKey, svgUri)
  return svgUri
}
