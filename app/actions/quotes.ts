'use server'

import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canAccessSection, canWriteFamilyContent } from '@/lib/family/permissions'
import { getTodayIsoDate } from '@/lib/memories/date-utils'
import { deleteMediaObject, isFamilyScopedKey } from '@/lib/storage/r2'

const createQuoteSchema = z.object({
  id: z.string().uuid().optional(),
  speakerProfileId: z.string().uuid(),
  quoteText: z.string().trim().min(1).max(600),
  context: z.string().trim().max(240).optional().default(''),
  saidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(getTodayIsoDate()),
  audioKey: z.string().min(5).max(300).nullable().optional(),
  audioDurationSeconds: z.number().int().positive().max(300).nullable().optional(),
})

export async function createQuoteAction(input: z.infer<typeof createQuoteSchema>) {
  const parsed = createQuoteSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Escribe la frase y elige quién la dijo.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }
  if (!canWriteFamilyContent(ctx.profile.role) || !canAccessSection(ctx.profile, 'quotes')) {
    return { ok: false as const, error: 'Sin permisos para guardar frases.' }
  }

  if (parsed.data.audioKey && !isFamilyScopedKey(parsed.data.audioKey, ctx.family.id)) {
    return { ok: false as const, error: 'Clave de audio fuera del círculo familiar.' }
  }

  const [speaker] = await db
    .select({ id: schema.familyProfiles.id })
    .from(schema.familyProfiles)
    .where(
      and(
        eq(schema.familyProfiles.id, parsed.data.speakerProfileId),
        eq(schema.familyProfiles.familyId, ctx.family.id),
      ),
    )
    .limit(1)

  if (!speaker) {
    return { ok: false as const, error: 'Familiar no encontrado.' }
  }

  await db.insert(schema.quotes).values({
    ...(parsed.data.id ? { id: parsed.data.id } : {}),
    familyId: ctx.family.id,
    speakerProfileId: speaker.id,
    authorProfileId: ctx.profile.id,
    quoteText: parsed.data.quoteText,
    context: parsed.data.context,
    saidAt: parsed.data.saidAt,
    audioKey: parsed.data.audioKey ?? null,
    audioDurationSeconds: parsed.data.audioDurationSeconds ?? null,
  })

  revalidatePath('/quotes')
  revalidatePath('/jar')
  return { ok: true as const }
}

export async function deleteQuoteAction(quoteId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [quote] = await db
    .select()
    .from(schema.quotes)
    .where(and(eq(schema.quotes.id, quoteId), eq(schema.quotes.familyId, ctx.family.id)))
    .limit(1)

  if (!quote) {
    return { ok: false as const, error: 'Frase no encontrada.' }
  }

  const canDelete = ctx.profile.role === 'admin' || quote.authorProfileId === ctx.profile.id
  if (!canDelete) {
    return { ok: false as const, error: 'Sin permisos para borrar esta frase.' }
  }

  await db
    .delete(schema.quotes)
    .where(and(eq(schema.quotes.id, quoteId), eq(schema.quotes.familyId, ctx.family.id)))

  if (quote.audioKey) {
    await deleteMediaObject(quote.audioKey).catch(() => {})
  }

  revalidatePath('/quotes')
  revalidatePath('/jar')
  return { ok: true as const }
}
