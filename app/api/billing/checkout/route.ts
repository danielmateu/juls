import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import {
  getSiteUrl,
  getStripePriceIdMonthly,
  getStripePriceIdYearly,
  isStripeConfigured,
} from '@/lib/config'
import { createStripeCheckoutSession } from '@/lib/billing/stripe'

const checkoutSchema = z.object({
  interval: z.enum(['monthly', 'yearly']).default('monthly'),
})

export async function POST(request: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: 'Stripe todavía no está configurado en el servidor.' },
      { status: 503 },
    )
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.configured || !ctx.family || !ctx.profile) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (ctx.profile.role !== 'admin') {
    return NextResponse.json(
      { error: 'Solo los administradores de la familia pueden gestionar la suscripción.' },
      { status: 403 },
    )
  }

  let interval: 'monthly' | 'yearly' = 'monthly'
  try {
    const body = await request.json()
    const parsed = checkoutSchema.safeParse(body)
    if (parsed.success) interval = parsed.data.interval
  } catch {
    // Default to monthly if body is omitted
  }

  const priceId =
    interval === 'yearly'
      ? (getStripePriceIdYearly() ?? getStripePriceIdMonthly())
      : (getStripePriceIdMonthly() ?? getStripePriceIdYearly())

  if (!priceId) {
    return NextResponse.json({ error: 'Precio de Stripe no configurado.' }, { status: 503 })
  }

  const [familyRow] = await db
    .select({ stripeCustomerId: schema.families.stripeCustomerId })
    .from(schema.families)
    .where(eq(schema.families.id, ctx.family.id))
    .limit(1)

  const siteUrl = getSiteUrl()

  try {
    const session = await createStripeCheckoutSession({
      familyId: ctx.family.id,
      familyName: ctx.family.name,
      priceId,
      customerId: familyRow?.stripeCustomerId ?? null,
      customerEmail: ctx.userEmail,
      successUrl: `${siteUrl}/settings?billing=success`,
      cancelUrl: `${siteUrl}/settings?billing=cancelled`,
    })

    return NextResponse.json({ url: session.url })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'No se pudo iniciar el pago con Stripe.' },
      { status: 500 },
    )
  }
}
