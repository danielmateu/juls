'use server'

import { revalidatePath } from 'next/cache'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import {
  canAccessSection,
  canWriteFamilyContent,
  getMaxPhotosForMember,
} from '@/lib/family/permissions'
import { createPresignedReadUrl, deleteMediaObject, isFamilyScopedKey } from '@/lib/storage/r2'
import { transcribeAudioBuffer } from '@/lib/ai/gemini'
import { consumeFamilyAiQuota } from '@/lib/billing/ai-quota'
import {
  MEMORY_MOODS,
  MEMORY_PRECISIONS,
  MEMORY_REACTIONS,
  getTodayIsoDate,
} from '@/lib/memories/date-utils'
import { canEditMemory } from '@/lib/memories/permissions'
import { notifyFamilyMembersPush } from '@/lib/push/notify'
import { richTextToPlainText, sanitizeStoredRichText } from '@/lib/rich-text'

const mediaInputSchema = z.object({
  kind: z.enum(['photo', 'audio', 'video']),
  storageKey: z.string().min(5).max(300),
  thumbKey: z.string().min(5).max(300).nullable().optional(),
  caption: z.string().trim().max(240).optional().default(''),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  durationSeconds: z.number().int().positive().max(600).nullable().optional(),
  filterApplied: z.string().trim().max(40).optional().default('original'),
  sortOrder: z.number().int().min(0).max(80).optional().default(0),
})

const createMemorySchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().max(140).optional().default(''),
  story: z.string().trim().max(24000).optional().default(''),
  happenedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(getTodayIsoDate()),
  happenedPrecision: z.enum(MEMORY_PRECISIONS).default('day'),
  locationName: z.string().trim().max(120).optional().default(''),
  mood: z.enum(MEMORY_MOODS).default('warm'),
  visibility: z.enum(['family', 'tagged_only']).optional().default('family'),
  peopleIds: z.array(z.string().uuid()).max(30).optional().default([]),
  media: z.array(mediaInputSchema).max(50).optional().default([]),
})

export async function createMemoryAction(input: z.infer<typeof createMemorySchema>) {
  const parsed = createMemorySchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Revisa los datos del recuerdo.' }
  }

  const { title, media } = parsed.data
  const sanitizedStory = sanitizeStoredRichText(parsed.data.story)
  if (!title && !richTextToPlainText(sanitizedStory) && media.length === 0) {
    return { ok: false as const, error: 'Añade al menos un título, historia, foto o nota de voz.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'Necesitas pertenecer a una familia activa.' }
  }
  if (!canWriteFamilyContent(ctx.profile.role) || !canAccessSection(ctx.profile, 'album')) {
    return { ok: false as const, error: 'Tu cuenta no tiene permiso para guardar recuerdos.' }
  }

  const maxPhotos = getMaxPhotosForMember({
    role: ctx.profile.role,
    familyDefaultMaxPhotos: ctx.family.member_max_photos_per_memory,
    profileMaxPhotos: ctx.profile.max_photos_per_memory,
  })
  const photoCount = media.filter((item) => item.kind === 'photo').length
  if (photoCount > maxPhotos) {
    return {
      ok: false as const,
      error: `Tu límite actual es de ${maxPhotos} foto(s) por recuerdo.`,
    }
  }

  // Verify every uploaded R2 key strictly belongs to this family prefix
  for (const item of media) {
    if (!isFamilyScopedKey(item.storageKey, ctx.family.id)) {
      return { ok: false as const, error: 'Clave de archivo fuera del círculo familiar.' }
    }
    if (item.thumbKey && !isFamilyScopedKey(item.thumbKey, ctx.family.id)) {
      return { ok: false as const, error: 'Clave de miniatura fuera del círculo familiar.' }
    }
  }

  await db.insert(schema.memories).values({
    id: parsed.data.id,
    familyId: ctx.family.id,
    authorProfileId: ctx.profile.id,
    title: parsed.data.title,
    story: sanitizedStory,
    happenedAt: parsed.data.happenedAt,
    happenedPrecision: parsed.data.happenedPrecision,
    locationName: parsed.data.locationName,
    mood: parsed.data.mood,
    visibility: parsed.data.visibility,
  })

  if (media.length > 0) {
    await db.insert(schema.memoryMedia).values(
      media.map((item, idx) => ({
        memoryId: parsed.data.id,
        familyId: ctx.family!.id,
        kind: item.kind,
        storageKey: item.storageKey,
        thumbKey: item.thumbKey ?? null,
        caption: item.caption,
        width: item.width ?? null,
        height: item.height ?? null,
        durationSeconds: item.durationSeconds ?? null,
        filterApplied: item.filterApplied,
        sortOrder: item.sortOrder ?? idx,
      })),
    )
  }

  // Only allow tagging profiles that belong to this exact family
  let validTaggedIds: string[] = []
  if (parsed.data.peopleIds.length > 0) {
    const validProfiles = await db
      .select({ id: schema.familyProfiles.id })
      .from(schema.familyProfiles)
      .where(
        and(
          eq(schema.familyProfiles.familyId, ctx.family.id),
          inArray(schema.familyProfiles.id, parsed.data.peopleIds),
        ),
      )

    validTaggedIds = validProfiles.map((p) => p.id)
    if (validProfiles.length > 0) {
      await db.insert(schema.memoryPeople).values(
        validProfiles.map((p) => ({
          memoryId: parsed.data.id,
          profileId: p.id,
          familyId: ctx.family!.id,
        })),
      )
    }
  }

  // Instant Web Push to family members who opted in for new-memory alerts
  const pushBody =
    parsed.data.title ||
    richTextToPlainText(sanitizedStory).slice(0, 100) ||
    'Ha guardado un nuevo recuerdo en el álbum.'

  await notifyFamilyMembersPush({
    familyId: ctx.family.id,
    excludeProfileId: ctx.profile.id,
    section: 'album',
    title: `${ctx.profile.display_name} · ${ctx.family.name}`,
    body: pushBody,
    url: `/album/${parsed.data.id}`,
    requireNewMemoryOptIn: true,
    memoryVisibility: {
      visibility: parsed.data.visibility,
      authorProfileId: ctx.profile.id,
      taggedProfileIds: validTaggedIds,
    },
  }).catch(() => {})

  revalidatePath('/album')
  return { ok: true as const, memoryId: parsed.data.id }
}

const existingMediaUpdateSchema = z.object({
  id: z.string().uuid(),
  caption: z.string().trim().max(240).optional().default(''),
  sortOrder: z.number().int().min(0).max(80).optional().default(0),
})

const updateMemorySchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().max(140).optional().default(''),
  story: z.string().trim().max(24000).optional().default(''),
  happenedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  happenedPrecision: z.enum(MEMORY_PRECISIONS).default('day'),
  locationName: z.string().trim().max(120).optional().default(''),
  mood: z.enum(MEMORY_MOODS).default('warm'),
  visibility: z.enum(['family', 'tagged_only']).optional().default('family'),
  peopleIds: z.array(z.string().uuid()).max(30).optional().default([]),
  keptMedia: z.array(existingMediaUpdateSchema).max(50).optional().default([]),
  addedMedia: z.array(mediaInputSchema).max(50).optional().default([]),
})

export async function updateMemoryAction(input: z.infer<typeof updateMemorySchema>) {
  const parsed = updateMemorySchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Revisa los datos del recuerdo.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'Necesitas pertenecer a una familia activa.' }
  }
  if (!canWriteFamilyContent(ctx.profile.role) || !canAccessSection(ctx.profile, 'album')) {
    return { ok: false as const, error: 'Tu cuenta no tiene permiso para guardar recuerdos.' }
  }

  const [mem] = await db
    .select()
    .from(schema.memories)
    .where(and(eq(schema.memories.id, parsed.data.id), eq(schema.memories.familyId, ctx.family.id)))
    .limit(1)

  if (!mem) {
    return { ok: false as const, error: 'Recuerdo no encontrado.' }
  }

  const [existingPeople, existingMedia] = await Promise.all([
    db
      .select({ profileId: schema.memoryPeople.profileId })
      .from(schema.memoryPeople)
      .where(
        and(
          eq(schema.memoryPeople.memoryId, mem.id),
          eq(schema.memoryPeople.familyId, ctx.family.id),
        ),
      ),
    db
      .select()
      .from(schema.memoryMedia)
      .where(
        and(
          eq(schema.memoryMedia.memoryId, mem.id),
          eq(schema.memoryMedia.familyId, ctx.family.id),
        ),
      ),
  ])

  const allowed = canEditMemory({
    authorProfileId: mem.authorProfileId,
    taggedProfileIds: existingPeople.map((p) => p.profileId),
    viewerProfileId: ctx.profile.id,
  })

  if (!allowed) {
    return {
      ok: false as const,
      error: 'Solo el creador o las personas etiquetadas pueden editar este recuerdo.',
    }
  }

  // Verify every newly uploaded R2 key strictly belongs to this family prefix
  for (const item of parsed.data.addedMedia) {
    if (!isFamilyScopedKey(item.storageKey, ctx.family.id)) {
      return { ok: false as const, error: 'Clave de archivo fuera del círculo familiar.' }
    }
    if (item.thumbKey && !isFamilyScopedKey(item.thumbKey, ctx.family.id)) {
      return { ok: false as const, error: 'Clave de miniatura fuera del círculo familiar.' }
    }
  }

  const existingMediaById = new Map(existingMedia.map((row) => [row.id, row]))
  const validKeptMedia = parsed.data.keptMedia.filter((item) => existingMediaById.has(item.id))
  const keptIdSet = new Set(validKeptMedia.map((item) => item.id))
  const sanitizedStory = sanitizeStoredRichText(parsed.data.story)

  const maxPhotos = getMaxPhotosForMember({
    role: ctx.profile.role,
    familyDefaultMaxPhotos: ctx.family.member_max_photos_per_memory,
    profileMaxPhotos: ctx.profile.max_photos_per_memory,
  })
  const keptPhotoCount = validKeptMedia.filter(
    (item) => existingMediaById.get(item.id)?.kind === 'photo',
  ).length
  const addedPhotoCount = parsed.data.addedMedia.filter((item) => item.kind === 'photo').length
  if (addedPhotoCount > 0 && keptPhotoCount + addedPhotoCount > maxPhotos) {
    return {
      ok: false as const,
      error: `Tu límite actual es de ${maxPhotos} foto(s) por recuerdo.`,
    }
  }

  if (
    !parsed.data.title &&
    !richTextToPlainText(sanitizedStory) &&
    validKeptMedia.length === 0 &&
    parsed.data.addedMedia.length === 0
  ) {
    return {
      ok: false as const,
      error: 'Añade al menos un título, historia, foto, vídeo o nota de voz.',
    }
  }

  const removedMedia = existingMedia.filter((row) => !keptIdSet.has(row.id))

  // Update core memory fields
  await db
    .update(schema.memories)
    .set({
      title: parsed.data.title,
      story: sanitizedStory,
      happenedAt: parsed.data.happenedAt,
      happenedPrecision: parsed.data.happenedPrecision,
      locationName: parsed.data.locationName,
      mood: parsed.data.mood,
      visibility: parsed.data.visibility,
      updatedAt: new Date(),
    })
    .where(and(eq(schema.memories.id, mem.id), eq(schema.memories.familyId, ctx.family.id)))

  // Delete removed media rows
  if (removedMedia.length > 0) {
    await db
      .delete(schema.memoryMedia)
      .where(
        and(
          eq(schema.memoryMedia.memoryId, mem.id),
          eq(schema.memoryMedia.familyId, ctx.family.id),
          inArray(
            schema.memoryMedia.id,
            removedMedia.map((r) => r.id),
          ),
        ),
      )
  }

  // Update captions & sortOrder for kept media rows
  if (validKeptMedia.length > 0) {
    await Promise.all(
      validKeptMedia.map((item) =>
        db
          .update(schema.memoryMedia)
          .set({ caption: item.caption, sortOrder: item.sortOrder })
          .where(
            and(
              eq(schema.memoryMedia.id, item.id),
              eq(schema.memoryMedia.memoryId, mem.id),
              eq(schema.memoryMedia.familyId, ctx.family!.id),
            ),
          ),
      ),
    )
  }

  // Insert newly added media rows
  if (parsed.data.addedMedia.length > 0) {
    await db.insert(schema.memoryMedia).values(
      parsed.data.addedMedia.map((item) => ({
        memoryId: mem.id,
        familyId: ctx.family!.id,
        kind: item.kind,
        storageKey: item.storageKey,
        thumbKey: item.thumbKey ?? null,
        caption: item.caption,
        width: item.width ?? null,
        height: item.height ?? null,
        durationSeconds: item.durationSeconds ?? null,
        filterApplied: item.filterApplied,
        sortOrder: item.sortOrder,
      })),
    )
  }

  // Recompute aggregate transcript if any audio was removed
  if (removedMedia.some((r) => r.kind === 'audio')) {
    const remainingAudio = await db
      .select({ transcript: schema.memoryMedia.transcript })
      .from(schema.memoryMedia)
      .where(
        and(
          eq(schema.memoryMedia.memoryId, mem.id),
          eq(schema.memoryMedia.familyId, ctx.family.id),
          eq(schema.memoryMedia.kind, 'audio'),
        ),
      )
    const aggregate = remainingAudio
      .map((a) => a.transcript.trim())
      .filter(Boolean)
      .join(' ')
    await db
      .update(schema.memories)
      .set({ transcriptAggregate: aggregate })
      .where(eq(schema.memories.id, mem.id))
  }

  // Replace tagged people (validated strictly within this family)
  await db
    .delete(schema.memoryPeople)
    .where(
      and(
        eq(schema.memoryPeople.memoryId, mem.id),
        eq(schema.memoryPeople.familyId, ctx.family.id),
      ),
    )

  const uniquePeopleIds = Array.from(new Set(parsed.data.peopleIds))
  if (uniquePeopleIds.length > 0) {
    const validProfiles = await db
      .select({ id: schema.familyProfiles.id })
      .from(schema.familyProfiles)
      .where(
        and(
          eq(schema.familyProfiles.familyId, ctx.family.id),
          inArray(schema.familyProfiles.id, uniquePeopleIds),
        ),
      )

    if (validProfiles.length > 0) {
      await db.insert(schema.memoryPeople).values(
        validProfiles.map((p) => ({
          memoryId: mem.id,
          profileId: p.id,
          familyId: ctx.family!.id,
        })),
      )
    }
  }

  // Clean up removed R2 files best-effort
  const keysToDelete = removedMedia.flatMap((r) =>
    [r.storageKey, r.thumbKey].filter(Boolean) as string[],
  )
  if (keysToDelete.length > 0) {
    await Promise.allSettled(keysToDelete.map((key) => deleteMediaObject(key)))
  }

  revalidatePath('/album')
  revalidatePath(`/album/${mem.id}`)
  revalidatePath('/jar')
  revalidatePath('/yearbook')
  return { ok: true as const, memoryId: mem.id }
}

export async function togglePinMemoryAction(memoryId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }
  if (!canWriteFamilyContent(ctx.profile.role) || !canAccessSection(ctx.profile, 'album')) {
    return { ok: false as const, error: 'Tu cuenta no tiene permiso para guardar recuerdos.' }
  }

  const [mem] = await db
    .select({ id: schema.memories.id, isPinned: schema.memories.isPinned })
    .from(schema.memories)
    .where(and(eq(schema.memories.id, memoryId), eq(schema.memories.familyId, ctx.family.id)))
    .limit(1)

  if (!mem) {
    return { ok: false as const, error: 'Recuerdo no encontrado.' }
  }

  await db
    .update(schema.memories)
    .set({ isPinned: !mem.isPinned, updatedAt: new Date() })
    .where(eq(schema.memories.id, mem.id))

  revalidatePath('/album')
  revalidatePath(`/album/${memoryId}`)
  return { ok: true as const, isPinned: !mem.isPinned }
}

export async function deleteMemoryAction(memoryId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [mem] = await db
    .select()
    .from(schema.memories)
    .where(and(eq(schema.memories.id, memoryId), eq(schema.memories.familyId, ctx.family.id)))
    .limit(1)

  if (!mem) {
    return { ok: false as const, error: 'Recuerdo no encontrado.' }
  }

  const canDelete = ctx.profile.role === 'admin' || mem.authorProfileId === ctx.profile.id
  if (!canDelete) {
    return { ok: false as const, error: 'Solo el autor o un administrador puede eliminar este recuerdo.' }
  }

  const mediaRows = await db
    .select({ storageKey: schema.memoryMedia.storageKey, thumbKey: schema.memoryMedia.thumbKey })
    .from(schema.memoryMedia)
    .where(eq(schema.memoryMedia.memoryId, memoryId))

  await db
    .delete(schema.memories)
    .where(and(eq(schema.memories.id, memoryId), eq(schema.memories.familyId, ctx.family.id)))

  // Clean up R2 files best-effort
  const keysToDelete = mediaRows.flatMap((r) => [r.storageKey, r.thumbKey].filter(Boolean) as string[])
  await Promise.allSettled(keysToDelete.map((key) => deleteMediaObject(key)))

  revalidatePath('/album')
  return { ok: true as const }
}

const addNoteSchema = z.object({
  memoryId: z.string().uuid(),
  content: z.string().trim().min(1).max(1500),
})

export async function addMemoryNoteAction(input: z.infer<typeof addNoteSchema>) {
  const parsed = addNoteSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Escribe tu nota antes de enviarla.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [mem] = await db
    .select({ id: schema.memories.id })
    .from(schema.memories)
    .where(and(eq(schema.memories.id, parsed.data.memoryId), eq(schema.memories.familyId, ctx.family.id)))
    .limit(1)

  if (!mem) {
    return { ok: false as const, error: 'Recuerdo no encontrado.' }
  }

  await db.insert(schema.memoryNotes).values({
    memoryId: mem.id,
    familyId: ctx.family.id,
    authorProfileId: ctx.profile.id,
    content: parsed.data.content,
  })

  revalidatePath('/album')
  revalidatePath(`/album/${mem.id}`)
  return { ok: true as const }
}

export async function deleteMemoryNoteAction(noteId: string, memoryId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [note] = await db
    .select()
    .from(schema.memoryNotes)
    .where(and(eq(schema.memoryNotes.id, noteId), eq(schema.memoryNotes.familyId, ctx.family.id)))
    .limit(1)

  if (!note) return { ok: false as const, error: 'Nota no encontrada.' }
  if (ctx.profile.role !== 'admin' && note.authorProfileId !== ctx.profile.id) {
    return { ok: false as const, error: 'Sin permisos para eliminar esta nota.' }
  }

  await db.delete(schema.memoryNotes).where(eq(schema.memoryNotes.id, noteId))

  revalidatePath('/album')
  revalidatePath(`/album/${memoryId}`)
  return { ok: true as const }
}

const toggleReactionSchema = z.object({
  memoryId: z.string().uuid(),
  reaction: z.enum(MEMORY_REACTIONS),
})

export async function toggleMemoryReactionAction(input: z.infer<typeof toggleReactionSchema>) {
  const parsed = toggleReactionSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Reacción no válida.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [mem] = await db
    .select({ id: schema.memories.id })
    .from(schema.memories)
    .where(and(eq(schema.memories.id, parsed.data.memoryId), eq(schema.memories.familyId, ctx.family.id)))
    .limit(1)

  if (!mem) return { ok: false as const, error: 'Recuerdo no encontrado.' }

  const condition = and(
    eq(schema.memoryReactions.memoryId, mem.id),
    eq(schema.memoryReactions.profileId, ctx.profile.id),
    eq(schema.memoryReactions.reaction, parsed.data.reaction),
  )

  const [existing] = await db.select().from(schema.memoryReactions).where(condition).limit(1)

  if (existing) {
    await db.delete(schema.memoryReactions).where(condition)
  } else {
    await db.insert(schema.memoryReactions).values({
      memoryId: mem.id,
      familyId: ctx.family.id,
      profileId: ctx.profile.id,
      reaction: parsed.data.reaction,
    })
  }

  revalidatePath('/album')
  revalidatePath(`/album/${mem.id}`)
  return { ok: true as const, active: !existing }
}

export async function transcribeMemoryAudioAction(mediaId: string, localeHint?: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, configured: true, error: 'No autorizado.' }
  }

  const [media] = await db
    .select()
    .from(schema.memoryMedia)
    .where(
      and(
        eq(schema.memoryMedia.id, mediaId),
        eq(schema.memoryMedia.familyId, ctx.family.id),
        eq(schema.memoryMedia.kind, 'audio'),
      ),
    )
    .limit(1)

  if (!media) {
    return { ok: false as const, configured: true, error: 'Nota de voz no encontrada.' }
  }

  const quota = await consumeFamilyAiQuota(ctx.family.id)
  if (!quota.ok) {
    return { ok: false as const, configured: true, error: quota.error }
  }

  const signedUrl = await createPresignedReadUrl({ key: media.storageKey, expiresInSeconds: 180 })
  if (!signedUrl) {
    return { ok: false as const, configured: true, error: 'No se pudo leer el audio desde R2.' }
  }

  const audioRes = await fetch(signedUrl)
  if (!audioRes.ok) {
    return { ok: false as const, configured: true, error: 'Error al descargar el audio.' }
  }

  const buffer = Buffer.from(await audioRes.arrayBuffer())
  const mimeType = audioRes.headers.get('content-type') || 'audio/webm'

  const aiResult = await transcribeAudioBuffer({ buffer, mimeType, localeHint })
  if (!aiResult.ok) {
    return aiResult
  }

  await db
    .update(schema.memoryMedia)
    .set({ transcript: aiResult.transcript })
    .where(eq(schema.memoryMedia.id, media.id))

  // Refresh aggregate transcript on parent memory for instant search
  const allAudio = await db
    .select({ transcript: schema.memoryMedia.transcript })
    .from(schema.memoryMedia)
    .where(
      and(
        eq(schema.memoryMedia.memoryId, media.memoryId),
        eq(schema.memoryMedia.kind, 'audio'),
      ),
    )

  const aggregate = allAudio
    .map((a) => a.transcript.trim())
    .filter(Boolean)
    .join(' ')

  await db
    .update(schema.memories)
    .set({ transcriptAggregate: aggregate, updatedAt: new Date() })
    .where(eq(schema.memories.id, media.memoryId))

  revalidatePath('/album')
  revalidatePath(`/album/${media.memoryId}`)
  return { ok: true as const, transcript: aiResult.transcript }
}
