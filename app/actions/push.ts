'use server'

import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { getServerSession } from '@/lib/auth'

const saveSubscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
  p256dh: z.string().min(10).max(500),
  auth: z.string().min(6).max(500),
  onThisDayEnabled: z.boolean().default(true),
  capsuleUnlockEnabled: z.boolean().default(true),
  newMemoryEnabled: z.boolean().default(false),
})

export async function savePushSubscriptionAction(input: z.infer<typeof saveSubscriptionSchema>) {
  const parsed = saveSubscriptionSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Suscripción push inválida.' }
  }

  const db = getDb()
  const session = await getServerSession()
  if (!db || !session?.user) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  await db
    .insert(schema.pushSubscriptions)
    .values({
      userId: session.user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.p256dh,
      auth: parsed.data.auth,
      onThisDayEnabled: parsed.data.onThisDayEnabled,
      capsuleUnlockEnabled: parsed.data.capsuleUnlockEnabled,
      newMemoryEnabled: parsed.data.newMemoryEnabled,
    })
    .onConflictDoUpdate({
      target: schema.pushSubscriptions.endpoint,
      set: {
        userId: session.user.id,
        p256dh: parsed.data.p256dh,
        auth: parsed.data.auth,
        onThisDayEnabled: parsed.data.onThisDayEnabled,
        capsuleUnlockEnabled: parsed.data.capsuleUnlockEnabled,
        newMemoryEnabled: parsed.data.newMemoryEnabled,
      },
    })

  revalidatePath('/settings')
  return { ok: true as const }
}

const updatePrefsSchema = z.object({
  endpoint: z.string().url().max(1000),
  onThisDayEnabled: z.boolean(),
  capsuleUnlockEnabled: z.boolean(),
  newMemoryEnabled: z.boolean(),
})

export async function updatePushPreferencesAction(input: z.infer<typeof updatePrefsSchema>) {
  const parsed = updatePrefsSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Preferencias inválidas.' }
  }

  const db = getDb()
  const session = await getServerSession()
  if (!db || !session?.user) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  await db
    .update(schema.pushSubscriptions)
    .set({
      onThisDayEnabled: parsed.data.onThisDayEnabled,
      capsuleUnlockEnabled: parsed.data.capsuleUnlockEnabled,
      newMemoryEnabled: parsed.data.newMemoryEnabled,
    })
    .where(
      and(
        eq(schema.pushSubscriptions.endpoint, parsed.data.endpoint),
        eq(schema.pushSubscriptions.userId, session.user.id),
      ),
    )

  revalidatePath('/settings')
  return { ok: true as const }
}

export async function removePushSubscriptionAction(endpoint: string) {
  const db = getDb()
  const session = await getServerSession()
  if (!db || !session?.user) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  await db
    .delete(schema.pushSubscriptions)
    .where(
      and(
        eq(schema.pushSubscriptions.endpoint, endpoint),
        eq(schema.pushSubscriptions.userId, session.user.id),
      ),
    )

  revalidatePath('/settings')
  return { ok: true as const }
}
