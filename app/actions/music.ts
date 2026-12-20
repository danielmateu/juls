'use server'

import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canWriteFamilyContent } from '@/lib/family/permissions'
import { createPresignedReadUrl, deleteMediaObject, isFamilyScopedKey } from '@/lib/storage/r2'

const createTrackSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(100),
  artist: z.string().trim().max(80).optional().default(''),
  storageKey: z.string().min(5).max(300),
  durationSeconds: z.number().int().positive().max(1800).nullable().optional(),
})

export async function createFamilyTrackAction(input: z.infer<typeof createTrackSchema>) {
  const parsed = createTrackSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Revisa el título y el archivo de audio.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }
  if (!canWriteFamilyContent(ctx.profile.role)) {
    return { ok: false as const, error: 'Tu cuenta es de solo lectura.' }
  }
  if (!isFamilyScopedKey(parsed.data.storageKey, ctx.family.id)) {
    return { ok: false as const, error: 'Archivo fuera del círculo familiar.' }
  }

  const [created] = await db
    .insert(schema.familyTracks)
    .values({
      id: parsed.data.id,
      familyId: ctx.family.id,
      uploadedByProfileId: ctx.profile.id,
      title: parsed.data.title,
      artist: parsed.data.artist,
      storageKey: parsed.data.storageKey,
      durationSeconds: parsed.data.durationSeconds ?? null,
    })
    .returning()

  const url = await createPresignedReadUrl({ key: created.storageKey, expiresInSeconds: 7200 })

  revalidatePath('/', 'layout')
  return {
    ok: true as const,
    track: {
      id: created.id,
      title: created.title,
      artist: created.artist,
      url,
      durationSeconds: created.durationSeconds,
      uploadedByProfileId: created.uploadedByProfileId,
      createdAt: created.createdAt.toISOString(),
    },
  }
}

export async function deleteFamilyTrackAction(trackId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [track] = await db
    .select()
    .from(schema.familyTracks)
    .where(
      and(eq(schema.familyTracks.id, trackId), eq(schema.familyTracks.familyId, ctx.family.id)),
    )
    .limit(1)

  if (!track) {
    return { ok: false as const, error: 'Canción no encontrada.' }
  }

  const canDelete =
    ctx.profile.role === 'admin' || track.uploadedByProfileId === ctx.profile.id
  if (!canDelete) {
    return { ok: false as const, error: 'Solo quien la subió o un admin puede eliminarla.' }
  }

  await db
    .delete(schema.familyTracks)
    .where(and(eq(schema.familyTracks.id, track.id), eq(schema.familyTracks.familyId, ctx.family.id)))

  await deleteMediaObject(track.storageKey).catch(() => {})
  revalidatePath('/', 'layout')
  return { ok: true as const }
}
