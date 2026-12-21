import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { getStripeWebhookSecret } from '@/lib/config'
import {
  retrieveStripeSubscription,
  verifyStripeWebhookSignature,
} from '@/lib/billing/stripe'

interface StripeWebhookEvent {
  type: string
  data?: {
    object?: Record<string, unknown>
  }
}

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['active', 'trialing'])

export async function POST(request: Request) {
  const webhookSecret = getStripeWebhookSecret()
  if (!webhookSecret) {
    return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 503 })
  }

  const rawBody = await request.text()
  const signature = request.headers.get('stripe-signature')

  if (!verifyStripeWebhookSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: 'Invalid Stripe signature' }, { status: 400 })
  }

  const db = getDb()
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 })
  }

  let event: StripeWebhookEvent
  try {
    event = JSON.parse(rawBody) as StripeWebhookEvent
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
  }

  const obj = event.data?.object ?? {}

  if (event.type === 'checkout.session.completed') {
    const metadata = (obj.metadata as Record<string, string> | undefined) ?? {}
    const familyId =
      metadata.familyId ||
      (typeof obj.client_reference_id === 'string' ? obj.client_reference_id : null)
    const customerId = typeof obj.customer === 'string' ? obj.customer : null
    const subscriptionId = typeof obj.subscription === 'string' ? obj.subscription : null

    if (familyId) {
      let periodEnd: Date | null = null
      let planTier: 'free' | 'plus' = 'plus'

      if (subscriptionId) {
        try {
          const sub = await retrieveStripeSubscription(subscriptionId)
          planTier = ACTIVE_SUBSCRIPTION_STATUSES.has(sub.status) ? 'plus' : 'free'
          if (sub.current_period_end) {
            periodEnd = new Date(sub.current_period_end * 1000)
          }
        } catch {
          // Keep default 'plus' from completed checkout session
        }
      }

      await db
        .update(schema.families)
        .set({
          planTier,
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId,
          planCurrentPeriodEnd: periodEnd,
          updatedAt: new Date(),
        })
        .where(eq(schema.families.id, familyId))
    }
  } else if (
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    const subscriptionId = typeof obj.id === 'string' ? obj.id : null
    const customerId = typeof obj.customer === 'string' ? obj.customer : null
    const status = typeof obj.status === 'string' ? obj.status : 'canceled'
    const currentPeriodEnd =
      typeof obj.current_period_end === 'number'
        ? new Date(obj.current_period_end * 1000)
        : null
    const metadata = (obj.metadata as Record<string, string> | undefined) ?? {}
    const familyId = metadata.familyId ?? null

    const isActive =
      event.type !== 'customer.subscription.deleted' &&
      ACTIVE_SUBSCRIPTION_STATUSES.has(status)

    const updateValues = {
      planTier: isActive ? 'plus' : 'free',
      stripeCustomerId: customerId,
      stripeSubscriptionId: isActive ? subscriptionId : null,
      planCurrentPeriodEnd: isActive ? currentPeriodEnd : null,
      updatedAt: new Date(),
    }

    if (familyId) {
      await db
        .update(schema.families)
        .set(updateValues)
        .where(eq(schema.families.id, familyId))
    } else if (customerId) {
      await db
        .update(schema.families)
        .set(updateValues)
        .where(eq(schema.families.stripeCustomerId, customerId))
    }
  }

  return NextResponse.json({ received: true })
}
