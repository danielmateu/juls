import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import { getSiteUrl, isStripeConfigured } from '@/lib/config'
import { createStripeBillingPortalSession } from '@/lib/billing/stripe'

export async function POST() {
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
      { error: 'Solo los administradores de la familia pueden gestionar la facturación.' },
      { status: 403 },
    )
  }

  const [familyRow] = await db
    .select({ stripeCustomerId: schema.families.stripeCustomerId })
    .from(schema.families)
    .where(eq(schema.families.id, ctx.family.id))
    .limit(1)

  if (!familyRow?.stripeCustomerId) {
    return NextResponse.json(
      { error: 'Esta familia todavía no tiene una suscripción en Stripe.' },
      { status: 400 },
    )
  }

  try {
    const portal = await createStripeBillingPortalSession({
      customerId: familyRow.stripeCustomerId,
      returnUrl: `${getSiteUrl()}/settings`,
    })
    return NextResponse.json({ url: portal.url })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'No se pudo abrir el portal de Stripe.' },
      { status: 500 },
    )
  }
}
