import { describe, expect, it } from 'vitest'
import { isValidHexColor, resolveEffectiveSeason } from '@/lib/theme'

describe('theme & seasonal atmosphere', () => {
  it('validates 6-digit hex colors', () => {
    expect(isValidHexColor('#C46D4E')).toBe(true)
    expect(isValidHexColor('#6d8266')).toBe(true)
    expect(isValidHexColor('red')).toBe(false)
    expect(isValidHexColor('#123')).toBe(false)
  })

  it('resolves explicit seasonal modes directly', () => {
    expect(resolveEffectiveSeason('none')).toBe('none')
    expect(resolveEffectiveSeason('easter')).toBe('easter')
    expect(resolveEffectiveSeason('christmas')).toBe('christmas')
  })

  it('resolves auto mode by calendar date including holidays', () => {
    expect(resolveEffectiveSeason('auto', new Date('2026-12-20T12:00:00Z'))).toBe('christmas')
    expect(resolveEffectiveSeason('auto', new Date('2026-10-30T12:00:00Z'))).toBe('halloween')
    // Easter Sunday in 2026 is April 5
    expect(resolveEffectiveSeason('auto', new Date('2026-04-05T12:00:00Z'))).toBe('easter')
    expect(resolveEffectiveSeason('auto', new Date('2026-04-15T12:00:00Z'))).toBe('spring')
    expect(resolveEffectiveSeason('auto', new Date('2026-07-15T12:00:00Z'))).toBe('summer')
    expect(resolveEffectiveSeason('auto', new Date('2026-10-05T12:00:00Z'))).toBe('autumn')
    expect(resolveEffectiveSeason('auto', new Date('2026-02-10T12:00:00Z'))).toBe('winter')
  })
})
