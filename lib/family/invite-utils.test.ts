import { describe, expect, it } from 'vitest'
import {
  buildInviteUrl,
  buildWhatsAppShareUrl,
  computeInviteExpiry,
  generateInviteCode,
  getInviteStatus,
  isValidInviteCodeFormat,
  normalizeInviteCode,
} from '@/lib/family/invite-utils'

describe('invite-utils', () => {
  it('generates readable codes matching PREFIX-DDDD', () => {
    const code = generateInviteCode(() => 0.25)
    expect(code).toMatch(/^[A-Z]{3}-\d{4}$/)
    expect(isValidInviteCodeFormat(code)).toBe(true)
  })

  it('normalizes lowercase, spaces, and compact codes without hyphen', () => {
    expect(normalizeInviteCode('  sol 4821 ')).toBe('SOL-4821')
    expect(normalizeInviteCode('mar1234')).toBe('MAR-1234')
    expect(normalizeInviteCode('luz--9999')).toBe('LUZ-9999')
  })

  it('computes expiry presets accurately', () => {
    const base = new Date('2026-12-18T12:00:00Z')
    expect(computeInviteExpiry('24h', base).toISOString()).toBe('2026-12-19T12:00:00.000Z')
    expect(computeInviteExpiry('7d', base).toISOString()).toBe('2026-12-25T12:00:00.000Z')
    expect(computeInviteExpiry('30d', base).toISOString()).toBe('2027-01-17T12:00:00.000Z')
  })

  it('builds join URL and WhatsApp share URL cleanly', () => {
    expect(buildInviteUrl('https://juls.app/', 'sol4821')).toBe('https://juls.app/join/SOL-4821')
    expect(buildWhatsAppShareUrl('Hola familia!')).toBe('https://wa.me/?text=Hola%20familia!')
  })

  it('evaluates invite lifecycle statuses correctly', () => {
    const now = new Date('2026-12-18T12:00:00Z')
    expect(
      getInviteStatus(
        { revoked_at: null, expires_at: '2026-12-25T12:00:00Z', uses_count: 1, max_uses: 5 },
        now,
      ),
    ).toBe('active')

    expect(
      getInviteStatus(
        {
          revoked_at: '2026-12-17T10:00:00Z',
          expires_at: '2026-12-25T12:00:00Z',
          uses_count: 0,
          max_uses: 5,
        },
        now,
      ),
    ).toBe('revoked')

    expect(
      getInviteStatus(
        { revoked_at: null, expires_at: '2026-12-18T11:59:59Z', uses_count: 0, max_uses: 5 },
        now,
      ),
    ).toBe('expired')

    expect(
      getInviteStatus(
        { revoked_at: null, expires_at: '2026-12-25T12:00:00Z', uses_count: 5, max_uses: 5 },
        now,
      ),
    ).toBe('exhausted')
  })
})
