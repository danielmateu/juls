import { describe, expect, it } from 'vitest'
import {
  formatMemoryDate,
  formatShortDayMonth,
  getCurrentAge,
  getMonthGroupKey,
  getUpcomingBirthday,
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

  it('computes upcoming birthdays across month/year boundaries and leap years', () => {
    const dec21 = new Date(2026, 11, 21, 12, 0, 0)

    expect(getUpcomingBirthday('2023-12-21', dec21)).toEqual({
      daysUntil: 0,
      turningAge: 3,
      nextDateIso: '2026-12-21',
    })

    expect(getUpcomingBirthday('1990-12-22', dec21)).toEqual({
      daysUntil: 1,
      turningAge: 36,
      nextDateIso: '2026-12-22',
    })

    // Year wrap-around: Dec 21 -> Jan 5 (15 days later, turning age in 2027)
    expect(getUpcomingBirthday('2020-01-05', dec21)).toEqual({
      daysUntil: 15,
      turningAge: 7,
      nextDateIso: '2027-01-05',
    })

    // Outside 30-day window
    expect(getUpcomingBirthday('1995-06-10', dec21)).toBeNull()
    expect(getUpcomingBirthday(null, dec21)).toBeNull()

    // Feb 29 on non-leap year -> celebrated Feb 28
    const feb20NonLeap = new Date(2026, 1, 20, 12, 0, 0)
    expect(getUpcomingBirthday('2024-02-29', feb20NonLeap)).toEqual({
      daysUntil: 8,
      turningAge: 2,
      nextDateIso: '2026-02-28',
    })

    expect(formatShortDayMonth('2027-01-05', 'en')).toContain('5')
  })

  it('computes completed age in years and months', () => {
    const dec21 = new Date(2026, 11, 21, 12, 0, 0)
    expect(getCurrentAge('2023-12-21', dec21)).toEqual({ years: 3, months: 0 })
    expect(getCurrentAge('2023-12-22', dec21)).toEqual({ years: 2, months: 11 })
    expect(getCurrentAge('2026-04-10', dec21)).toEqual({ years: 0, months: 8 })
    expect(getCurrentAge('2028-01-01', dec21)).toBeNull()
  })
})
