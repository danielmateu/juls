import { describe, expect, it } from 'vitest'
import {
  getCapsuleState,
  getDaysUntilUnlock,
  shouldExposeCapsuleContent,
} from '@/lib/capsules/capsule-utils'

describe('time capsule secrecy & countdown helpers', () => {
  const now = new Date('2026-12-18T12:00:00Z')

  it('classifies sealed, ready, and opened capsules accurately', () => {
    expect(getCapsuleState('2027-01-01T00:00:00Z', null, now)).toBe('sealed')
    expect(getCapsuleState('2026-12-18T00:00:00Z', null, now)).toBe('ready')
    expect(getCapsuleState('2026-12-18T00:00:00Z', '2026-12-18T10:00:00Z', now)).toBe('opened')
  })

  it('strictly redacts capsule content until unlocked AND explicitly opened', () => {
    expect(shouldExposeCapsuleContent('2027-01-01T00:00:00Z', null, now)).toBe(false)
    expect(shouldExposeCapsuleContent('2027-01-01T00:00:00Z', '2026-12-18T10:00:00Z', now)).toBe(
      false,
    )
    expect(shouldExposeCapsuleContent('2026-12-18T00:00:00Z', null, now)).toBe(false)
    expect(shouldExposeCapsuleContent('2026-12-18T00:00:00Z', '2026-12-18T11:00:00Z', now)).toBe(
      true,
    )
  })

  it('computes whole days remaining until unlock', () => {
    expect(getDaysUntilUnlock('2026-12-28T12:00:00Z', now)).toBe(10)
    expect(getDaysUntilUnlock('2026-12-18T18:00:00Z', now)).toBe(0)
    expect(getDaysUntilUnlock('2025-12-18T12:00:00Z', now)).toBe(0)
  })
})
