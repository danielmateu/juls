import { addDays, addHours } from 'date-fns'

const COZY_PREFIXES = [
  'SOL',
  'MAR',
  'LUZ',
  'MIE',
  'PAN',
  'TEJ',
  'OLA',
  'RIO',
  'FLO',
  'NIA',
  'VER',
  'OTO',
  'PAZ',
  'HOG',
] as const

export type InviteExpiryPreset = '24h' | '7d' | '30d'

/**
 * Generates an easy-to-read family invite code like "SOL-4821"
 * so grandparents or relatives can type it effortlessly or scan the QR.
 */
export function generateInviteCode(randomFn: () => number = Math.random): string {
  const prefix = COZY_PREFIXES[Math.floor(randomFn() * COZY_PREFIXES.length)] ?? 'SOL'
  const digits = Math.floor(1000 + randomFn() * 9000)
  return `${prefix}-${digits}`
}

export function normalizeInviteCode(input: string): string {
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/-+/g, '-')

  // If user typed "SOL4821" without hyphen, insert hyphen automatically
  const compactMatch = /^([A-Z]{3})(\d{4})$/.exec(cleaned)
  if (compactMatch) {
    return `${compactMatch[1]}-${compactMatch[2]}`
  }
  return cleaned
}

export function isValidInviteCodeFormat(code: string): boolean {
  const normalized = normalizeInviteCode(code)
  return /^[A-Z0-9]{3,8}-[A-Z0-9]{3,8}$/.test(normalized) || /^[A-Z0-9]{6,20}$/.test(normalized)
}

export function computeInviteExpiry(
  preset: InviteExpiryPreset,
  now: Date = new Date(),
): Date {
  switch (preset) {
    case '24h':
      return addHours(now, 24)
    case '30d':
      return addDays(now, 30)
    case '7d':
    default:
      return addDays(now, 7)
  }
}

export function buildInviteUrl(siteUrl: string, code: string): string {
  const base = siteUrl.replace(/\/+$/, '')
  return `${base}/join/${encodeURIComponent(normalizeInviteCode(code))}`
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

export interface InviteRecordLike {
  revoked_at: string | null
  expires_at: string
  uses_count: number
  max_uses: number
}

export function getInviteStatus(
  invite: InviteRecordLike,
  now: Date = new Date(),
): 'active' | 'revoked' | 'expired' | 'exhausted' {
  if (invite.revoked_at) return 'revoked'
  if (new Date(invite.expires_at).getTime() <= now.getTime()) return 'expired'
  if (invite.uses_count >= invite.max_uses) return 'exhausted'
  return 'active'
}
