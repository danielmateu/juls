'use server'

import { revalidatePath } from 'next/cache'
import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canAccessSection } from '@/lib/family/permissions'
import { notifyFamilyMembersPush } from '@/lib/push/notify'
import { createPresignedReadUrl } from '@/lib/storage/r2'
import type { HydratedChatMessage, SharedMemorySnippet } from '@/lib/chat/service'

const sendMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  sharedMemoryId: z.string().uuid().nullable().optional(),
})

export async function sendFamilyMessageAction(input: z.infer<typeof sendMessageSchema>) {
  const parsed = sendMessageSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Escribe un mensaje antes de enviarlo.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }
  if (!canAccessSection(ctx.profile, 'chat')) {
    return { ok: false as const, error: 'No tienes acceso a la charla familiar.' }
  }

  let validSharedMemoryId: string | null = null
  let sharedMemory: SharedMemorySnippet | null = null

  if (parsed.data.sharedMemoryId) {
    const [mem] = await db
      .select({
        id: schema.memories.id,
        title: schema.memories.title,
        happenedAt: schema.memories.happenedAt,
      })
      .from(schema.memories)
      .where(
        and(
          eq(schema.memories.id, parsed.data.sharedMemoryId),
          eq(schema.memories.familyId, ctx.family.id),
        ),
      )
      .limit(1)

    if (mem) {
      validSharedMemoryId = mem.id
      const [firstPhoto] = await db
        .select({
          storageKey: schema.memoryMedia.storageKey,
          thumbKey: schema.memoryMedia.thumbKey,
        })
        .from(schema.memoryMedia)
        .where(
          and(
            eq(schema.memoryMedia.memoryId, mem.id),
            eq(schema.memoryMedia.familyId, ctx.family.id),
            eq(schema.memoryMedia.kind, 'photo'),
          ),
        )
        .orderBy(asc(schema.memoryMedia.sortOrder))
        .limit(1)

      const thumbUrl = firstPhoto
        ? await createPresignedReadUrl({ key: firstPhoto.thumbKey ?? firstPhoto.storageKey })
        : null

      sharedMemory = {
        id: mem.id,
        title: mem.title,
        happenedAt: mem.happenedAt,
        thumbUrl,
      }
    }
  }

  const [created] = await db
    .insert(schema.familyMessages)
    .values({
      familyId: ctx.family.id,
      authorProfileId: ctx.profile.id,
      content: parsed.data.content,
      sharedMemoryId: validSharedMemoryId,
    })
    .returning()

  // Instant Web Push notification to other family members (best-effort)
  const previewBody =
    parsed.data.content.length > 110
      ? `${parsed.data.content.slice(0, 107)}...`
      : parsed.data.content

  await notifyFamilyMembersPush({
    familyId: ctx.family.id,
    excludeProfileId: ctx.profile.id,
    section: 'chat',
    title: `${ctx.profile.display_name} · ${ctx.family.name}`,
    body: previewBody,
    url: '/chat',
  }).catch(() => {})

  revalidatePath('/chat')

  const message: HydratedChatMessage = {
    id: created.id,
    content: created.content,
    createdAt: created.createdAt.toISOString(),
    authorProfileId: ctx.profile.id,
    authorName: ctx.profile.display_name,
    authorEmoji: ctx.profile.avatar_emoji,
    authorAvatarUrl: ctx.profile.avatar_url ?? null,
    sharedMemory,
  }

  return { ok: true as const, message }
}

export async function deleteFamilyMessageAction(messageId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile) {
    return { ok: false as const, error: 'No autorizado.' }
  }

  const [msg] = await db
    .select()
    .from(schema.familyMessages)
    .where(
      and(
        eq(schema.familyMessages.id, messageId),
        eq(schema.familyMessages.familyId, ctx.family.id),
      ),
    )
    .limit(1)

  if (!msg) {
    return { ok: false as const, error: 'Mensaje no encontrado.' }
  }

  const canDelete = ctx.profile.role === 'admin' || msg.authorProfileId === ctx.profile.id
  if (!canDelete) {
    return { ok: false as const, error: 'Sin permisos para eliminar este mensaje.' }
  }

  await db
    .delete(schema.familyMessages)
    .where(
      and(
        eq(schema.familyMessages.id, msg.id),
        eq(schema.familyMessages.familyId, ctx.family.id),
      ),
    )

  revalidatePath('/chat')
  return { ok: true as const }
}
