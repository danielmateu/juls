import { describe, expect, it } from 'vitest'
import {
  FREE_AI_MONTHLY_LIMIT,
  PLUS_AI_MONTHLY_LIMIT,
  resolveEffectiveAiQuota,
} from '@/lib/billing/ai-quota'

describe('family AI quota resolution', () => {
  const now = new Date('2026-12-21T12:00:00Z')

  it('grants free limit and resets usage when month changes', () => {
    const status = resolveEffectiveAiQuota({
      familyId: 'fam-1',
      planTier: 'free',
      planCurrentPeriodEnd: null,
      aiUsageCount: 5,
      aiUsagePeriodStart: new Date('2026-11-15T12:00:00Z'),
      stripeCustomerId: null,
      enforced: true,
      isComplimentaryPlus: false,
      now,
    })

    expect(status.planTier).toBe('free')
    expect(status.used).toBe(0)
    expect(status.limit).toBe(FREE_AI_MONTHLY_LIMIT)
    expect(status.remaining).toBe(FREE_AI_MONTHLY_LIMIT)
  })

  it('grants Plus quota for active subscriptions and complimentary families', () => {
    const activePlus = resolveEffectiveAiQuota({
      familyId: 'fam-2',
      planTier: 'plus',
      planCurrentPeriodEnd: new Date('2027-01-21T12:00:00Z'),
      aiUsageCount: 12,
      aiUsagePeriodStart: new Date('2026-12-01T00:00:00Z'),
      stripeCustomerId: 'cus_123',
      enforced: true,
      isComplimentaryPlus: false,
      now,
    })

    expect(activePlus.planTier).toBe('plus')
    expect(activePlus.limit).toBe(PLUS_AI_MONTHLY_LIMIT)
    expect(activePlus.remaining).toBe(PLUS_AI_MONTHLY_LIMIT - 12)

    const complimentary = resolveEffectiveAiQuota({
      familyId: 'fam-owner',
      planTier: 'free',
      planCurrentPeriodEnd: null,
      aiUsageCount: 3,
      aiUsagePeriodStart: new Date('2026-12-02T00:00:00Z'),
      stripeCustomerId: null,
      enforced: true,
      isComplimentaryPlus: true,
      now,
    })

    expect(complimentary.planTier).toBe('plus')
    expect(complimentary.isComplimentaryPlus).toBe(true)
    expect(complimentary.limit).toBe(PLUS_AI_MONTHLY_LIMIT)
  })

  it('downgrades expired Plus subscriptions back to free', () => {
    const expired = resolveEffectiveAiQuota({
      familyId: 'fam-3',
      planTier: 'plus',
      planCurrentPeriodEnd: new Date('2026-12-01T00:00:00Z'),
      aiUsageCount: 4,
      aiUsagePeriodStart: new Date('2026-12-05T00:00:00Z'),
      stripeCustomerId: 'cus_expired',
      enforced: true,
      isComplimentaryPlus: false,
      now,
    })

    expect(expired.planTier).toBe('free')
    expect(expired.limit).toBe(FREE_AI_MONTHLY_LIMIT)
    expect(expired.remaining).toBe(1)
  })
})
