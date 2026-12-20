import { and, asc, desc, eq, gt, inArray } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { createPresignedReadUrl } from '@/lib/storage/r2'

export interface SharedMemorySnippet {
  id: string
  title: string
  happenedAt: string
  thumbUrl: string | null
}

export interface HydratedChatMessage {
  id: string
  content: string
  createdAt: string
  authorProfileId: string
  authorName: string
  authorEmoji: string
  authorAvatarUrl: string | null
  sharedMemory: SharedMemorySnippet | null
}

export async function listFamilyMessages(
  familyId: string,
  options: { limit?: number; afterIso?: string | null } = {},
): Promise<HydratedChatMessage[]> {
  const db = getDb()
  if (!db) return []

  const limit = Math.min(200, Math.max(10, options.limit ?? 100))
  const afterDate =
    options.afterIso && !Number.isNaN(Date.parse(options.afterIso))
      ? new Date(options.afterIso)
      : null

  const rawRows = afterDate
    ? await db
        .select()
        .from(schema.familyMessages)
        .where(
          and(
            eq(schema.familyMessages.familyId, familyId),
            gt(schema.familyMessages.createdAt, afterDate),
          ),
        )
        .orderBy(asc(schema.familyMessages.createdAt))
        .limit(limit)
    : (
        await db
          .select()
          .from(schema.familyMessages)
          .where(eq(schema.familyMessages.familyId, familyId))
          .orderBy(desc(schema.familyMessages.createdAt))
          .limit(limit)
      ).reverse()

  if (rawRows.length === 0) return []

  const authorIds = Array.from(new Set(rawRows.map((r) => r.authorProfileId)))
  const sharedMemoryIds = Array.from(
    new Set(rawRows.map((r) => r.sharedMemoryId).filter((id): id is string => Boolean(id))),
  )

  const [profiles, sharedMemories, sharedMedia] = await Promise.all([
    db
      .select()
      .from(schema.familyProfiles)
      .where(
        and(
          eq(schema.familyProfiles.familyId, familyId),
          inArray(schema.familyProfiles.id, authorIds),
        ),
      ),
    sharedMemoryIds.length > 0
      ? db
          .select({
            id: schema.memories.id,
            title: schema.memories.title,
            happenedAt: schema.memories.happenedAt,
          })
          .from(schema.memories)
          .where(
            and(
              eq(schema.memories.familyId, familyId),
              inArray(schema.memories.id, sharedMemoryIds),
            ),
          )
      : Promise.resolve([]),
    sharedMemoryIds.length > 0
      ? db
          .select({
            memoryId: schema.memoryMedia.memoryId,
            storageKey: schema.memoryMedia.storageKey,
            thumbKey: schema.memoryMedia.thumbKey,
          })
          .from(schema.memoryMedia)
          .where(
            and(
              eq(schema.memoryMedia.familyId, familyId),
              eq(schema.memoryMedia.kind, 'photo'),
              inArray(schema.memoryMedia.memoryId, sharedMemoryIds),
            ),
          )
          .orderBy(asc(schema.memoryMedia.sortOrder))
      : Promise.resolve([]),
  ])

  const profileMap = new Map(profiles.map((p) => [p.id, p]))
  const avatarMap = new Map<string, string | null>(
    await Promise.all(
      profiles.map(async (p): Promise<[string, string | null]> => [
        p.id,
        p.avatarPath ? await createPresignedReadUrl({ key: p.avatarPath }) : null,
      ]),
    ),
  )

  const firstPhotoByMemory = new Map<string, string>()
  for (const m of sharedMedia) {
    if (!firstPhotoByMemory.has(m.memoryId)) {
      firstPhotoByMemory.set(m.memoryId, m.thumbKey ?? m.storageKey)
    }
  }

  const memoryMap = new Map<string, SharedMemorySnippet>(
    await Promise.all(
      sharedMemories.map(async (mem): Promise<[string, SharedMemorySnippet]> => {
        const key = firstPhotoByMemory.get(mem.id)
        const thumbUrl = key ? await createPresignedReadUrl({ key }) : null
        return [
          mem.id,
          {
            id: mem.id,
            title: mem.title,
            happenedAt: mem.happenedAt,
            thumbUrl,
          },
        ]
      }),
    ),
  )

  return rawRows.map((row) => {
    const author = profileMap.get(row.authorProfileId)
    return {
      id: row.id,
      content: row.content,
      createdAt: row.createdAt.toISOString(),
      authorProfileId: row.authorProfileId,
      authorName: author?.displayName ?? 'Familia',
      authorEmoji: author?.avatarEmoji ?? 'avatar:notionists:aurora',
      authorAvatarUrl: avatarMap.get(row.authorProfileId) ?? null,
      sharedMemory: row.sharedMemoryId ? (memoryMap.get(row.sharedMemoryId) ?? null) : null,
    }
  })
}
