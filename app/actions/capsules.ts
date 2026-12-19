'use server'

import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canAccessSection, canWriteFamilyContent } from '@/lib/family/permissions'
import { deleteMediaObject, isFamilyScopedKey } from '@/lib/storage/r2'
import { richTextToPlainText, sanitizeStoredRichText } from '@/lib/rich-text'
import { isValidHexColor } from '@/lib/theme'

const createCapsuleSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(120),
  sealLabel: z.string().trim().max(120).optional().default(''),
  sealColor: z.string().refine(isValidHexColor, 'Invalid color').default('#B84A39'),
  unlockAt: z.string().min(8),
  message: z.string().trim().max(24000).optional().default(''),
  recipientProfileIds: z.array(z.string().uuid()).max(20).optional().default([]),
  mediaKeys: z.array(z.string().min(5).max(300)).max(4).optional().default([]),
})

export async function createTimeCapsuleAction(input: z.infer<typeof createCapsuleSchema>) {
  const parsed = createCapsuleSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Revisa los campos de la cápsula.' }
  }

  const unlockDate = new Date(parsed.data.unlockAt)
  if (Number.isNaN(unlockDate.getTime())) {
    return { ok: false as const, error: 'Fecha de apertura no válida.' }
  }

  const sanitizedMessage = sanitizeStoredRichText(parsed.data.message)
  if (!richTextToPlainText(sanitizedMessage) && parsed.data.mediaKeys.length === 0) {
    return { ok: false as const, error: 'Escribe una carta o añade al menos una foto.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }
  if (!canWriteFamilyContent(ctx.profile.role) || !canAccessSection(ctx.profile, 'capsules')) {
    return { ok: false as const, error: 'Sin permisos para crear cápsulas.' }
  }

  for (const key of parsed.data.mediaKeys) {
    if (!isFamilyScopedKey(key, ctx.family.id)) {
      return { ok: false as const, error: 'Archivo fuera del círculo familiar.' }
    }
  }

  await db.insert(schema.timeCapsules).values({
    id: parsed.data.id,
    familyId: ctx.family.id,
    authorProfileId: ctx.profile.id,
    title: parsed.data.title,
    sealLabel: parsed.data.sealLabel,
    sealColor: parsed.data.sealColor,
    unlockAt: unlockDate,
    message: sanitizedMessage,
    recipientProfileIds: parsed.data.recipientProfileIds,
    mediaKeys: parsed.data.mediaKeys,
  })

  revalidatePath('/capsules')
  return { ok: true as const, capsuleId: parsed.data.id }
}

export async function openTimeCapsuleAction(capsuleId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [capsule] = await db
    .select()
    .from(schema.timeCapsules)
    .where(
      and(eq(schema.timeCapsules.id, capsuleId), eq(schema.timeCapsules.familyId, ctx.family.id)),
    )
    .limit(1)

  if (!capsule) {
    return { ok: false as const, error: 'Cápsula no encontrada.' }
  }

  if (capsule.unlockAt.getTime() > Date.now()) {
    return { ok: false as const, error: 'Esta cápsula todavía está sellada hasta su fecha de apertura.' }
  }

  if (!capsule.openedAt) {
    await db
      .update(schema.timeCapsules)
      .set({
        openedAt: new Date(),
        openedByProfileId: ctx.profile.id,
      })
      .where(eq(schema.timeCapsules.id, capsule.id))
  }

  revalidatePath('/capsules')
  return { ok: true as const }
}

export async function deleteTimeCapsuleAction(capsuleId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [capsule] = await db
    .select()
    .from(schema.timeCapsules)
    .where(
      and(eq(schema.timeCapsules.id, capsuleId), eq(schema.timeCapsules.familyId, ctx.family.id)),
    )
    .limit(1)

  if (!capsule) {
    return { ok: false as const, error: 'Cápsula no encontrada.' }
  }

  const canDelete = ctx.profile.role === 'admin' || capsule.authorProfileId === ctx.profile.id
  if (!canDelete) {
    return { ok: false as const, error: 'Solo el autor o un administrador puede eliminarla.' }
  }

  await db
    .delete(schema.timeCapsules)
    .where(
      and(eq(schema.timeCapsules.id, capsuleId), eq(schema.timeCapsules.familyId, ctx.family.id)),
    )

  if (capsule.mediaKeys && capsule.mediaKeys.length > 0) {
    await Promise.allSettled(capsule.mediaKeys.map((key) => deleteMediaObject(key)))
  }

  revalidatePath('/capsules')
  return { ok: true as const }
}
