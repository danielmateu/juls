import { describe, expect, it } from 'vitest'
import {
  formatMemoryDate,
  getMonthGroupKey,
  isOnThisDay,
} from '@/lib/memories/date-utils'

describe('memories date-utils', () => {
  it('formats dates cleanly according to precision (day, month, year)', () => {
    expect(formatMemoryDate('1998-07-14', 'year', 'es')).toBe('1998')
    expect(formatMemoryDate('2024-05-03', 'month', 'en')).toBe('May 2024')
    expect(formatMemoryDate('2026-12-18', 'day', 'es').toLowerCase()).toContain('diciembre')
    expect(formatMemoryDate('2026-12-18', 'day', 'ca').toLowerCase()).toContain('desembre')
  })

  it('extracts YYYY-MM month group keys', () => {
    expect(getMonthGroupKey('2026-09-21')).toBe('2026-09')
  })

  it('detects On This Day memories including Feb 29 on non-leap years', () => {
    const dec18 = new Date('2026-12-18T12:00:00Z')
    expect(isOnThisDay('2024-12-18', dec18)).toBe(true)
    expect(isOnThisDay('2026-12-18', dec18)).toBe(false) // same year
    expect(isOnThisDay('2024-12-17', dec18)).toBe(false)

    const feb28NonLeap = new Date('2026-02-28T12:00:00Z')
    expect(isOnThisDay('2024-02-29', feb28NonLeap)).toBe(true)
  })
})
