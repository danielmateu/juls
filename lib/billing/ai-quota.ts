import { eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { isFreePlusFamily, isStripeConfigured } from '@/lib/config'

export const FREE_AI_MONTHLY_LIMIT = 5
export const PLUS_AI_MONTHLY_LIMIT = 200

export type FamilyPlanTier = 'free' | 'plus'

export interface FamilyAiQuotaStatus {
  planTier: FamilyPlanTier
  isComplimentaryPlus: boolean
  used: number
  limit: number
  remaining: number
  periodEnd: string | null
  hasStripeCustomer: boolean
  enforced: boolean
}

export function isSameUtcMonth(a: Date, b: Date): boolean {
  return a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth()
}

export function resolveEffectiveAiQuota(input: {
  familyId: string
  planTier: string
  planCurrentPeriodEnd: Date | null
  aiUsageCount: number
  aiUsagePeriodStart: Date
  stripeCustomerId: string | null
  enforced: boolean
  isComplimentaryPlus: boolean
  now?: Date
}): FamilyAiQuotaStatus {
  const now = input.now ?? new Date()
  const isPeriodActive =
    input.planTier === 'plus' &&
    (!input.planCurrentPeriodEnd || input.planCurrentPeriodEnd.getTime() > now.getTime())

  const effectiveTier: FamilyPlanTier =
    input.isComplimentaryPlus || isPeriodActive ? 'plus' : 'free'

  const used = isSameUtcMonth(input.aiUsagePeriodStart, now) ? Math.max(0, input.aiUsageCount) : 0
  const limit = effectiveTier === 'plus' ? PLUS_AI_MONTHLY_LIMIT : FREE_AI_MONTHLY_LIMIT
  const remaining = Math.max(0, limit - used)

  return {
    planTier: effectiveTier,
    isComplimentaryPlus: input.isComplimentaryPlus,
    used,
    limit,
    remaining,
    periodEnd: input.planCurrentPeriodEnd ? input.planCurrentPeriodEnd.toISOString() : null,
    hasStripeCustomer: Boolean(input.stripeCustomerId),
    enforced: input.enforced,
  }
}

export async function getFamilyAiQuotaStatus(
  familyId: string,
): Promise<FamilyAiQuotaStatus | null> {
  const db = getDb()
  if (!db) return null

  const [family] = await db
    .select({
      planTier: schema.families.planTier,
      planCurrentPeriodEnd: schema.families.planCurrentPeriodEnd,
      aiUsageCount: schema.families.aiUsageCount,
      aiUsagePeriodStart: schema.families.aiUsagePeriodStart,
      stripeCustomerId: schema.families.stripeCustomerId,
    })
    .from(schema.families)
    .where(eq(schema.families.id, familyId))
    .limit(1)

  if (!family) return null

  return resolveEffectiveAiQuota({
    familyId,
    planTier: family.planTier,
    planCurrentPeriodEnd: family.planCurrentPeriodEnd,
    aiUsageCount: family.aiUsageCount,
    aiUsagePeriodStart: family.aiUsagePeriodStart,
    stripeCustomerId: family.stripeCustomerId,
    enforced: isStripeConfigured(),
    isComplimentaryPlus: isFreePlusFamily(familyId),
  })
}

export type ConsumeAiQuotaResult =
  | { ok: true; status: FamilyAiQuotaStatus }
  | { ok: false; error: string; status: FamilyAiQuotaStatus }

/**
 * Checks whether the family still has AI quota for the current calendar month and
 * increments its usage counter. When Stripe is not yet configured in the environment,
 * usage is still tracked gently but never blocks the family.
 */
export async function consumeFamilyAiQuota(familyId: string): Promise<ConsumeAiQuotaResult> {
  const db = getDb()
  const now = new Date()

  if (!db) {
    return {
      ok: true,
      status: {
        planTier: 'free',
        isComplimentaryPlus: false,
        used: 0,
        limit: FREE_AI_MONTHLY_LIMIT,
        remaining: FREE_AI_MONTHLY_LIMIT,
        periodEnd: null,
        hasStripeCustomer: false,
        enforced: false,
      },
    }
  }

  const [family] = await db
    .select({
      planTier: schema.families.planTier,
      planCurrentPeriodEnd: schema.families.planCurrentPeriodEnd,
      aiUsageCount: schema.families.aiUsageCount,
      aiUsagePeriodStart: schema.families.aiUsagePeriodStart,
      stripeCustomerId: schema.families.stripeCustomerId,
    })
    .from(schema.families)
    .where(eq(schema.families.id, familyId))
    .limit(1)

  if (!family) {
    return {
      ok: false,
      error: 'Familia no encontrada.',
      status: {
        planTier: 'free',
        isComplimentaryPlus: false,
        used: FREE_AI_MONTHLY_LIMIT,
        limit: FREE_AI_MONTHLY_LIMIT,
        remaining: 0,
        periodEnd: null,
        hasStripeCustomer: false,
        enforced: true,
      },
    }
  }

  const enforced = isStripeConfigured()
  const isComplimentaryPlus = isFreePlusFamily(familyId)
  const currentStatus = resolveEffectiveAiQuota({
    familyId,
    planTier: family.planTier,
    planCurrentPeriodEnd: family.planCurrentPeriodEnd,
    aiUsageCount: family.aiUsageCount,
    aiUsagePeriodStart: family.aiUsagePeriodStart,
    stripeCustomerId: family.stripeCustomerId,
    enforced,
    isComplimentaryPlus,
    now,
  })

  if (enforced && currentStatus.remaining <= 0) {
    return {
      ok: false,
      error:
        currentStatus.planTier === 'plus'
          ? 'Habéis alcanzado el límite mensual de IA de Juls Plus. Se reinicia el día 1.'
          : 'Habéis usado los 5 créditos de IA gratis de este mes. Activa Juls Plus en Ajustes para seguir usando la IA.',
      status: currentStatus,
    }
  }

  const sameMonth = isSameUtcMonth(family.aiUsagePeriodStart, now)
  const nextCount = sameMonth ? family.aiUsageCount + 1 : 1
  const nextPeriodStart = sameMonth ? family.aiUsagePeriodStart : now

  await db
    .update(schema.families)
    .set({
      aiUsageCount: nextCount,
      aiUsagePeriodStart: nextPeriodStart,
      updatedAt: now,
    })
    .where(eq(schema.families.id, familyId))

  return {
    ok: true,
    status: {
      ...currentStatus,
      used: nextCount,
      remaining: Math.max(0, currentStatus.limit - nextCount),
    },
  }
}
