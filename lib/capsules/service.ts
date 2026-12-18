import { asc, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { createPresignedReadUrl } from '@/lib/storage/r2'
import {
  getCapsuleState,
  shouldExposeCapsuleContent,
  type CapsuleLifecycleState,
} from '@/lib/capsules/capsule-utils'

export interface HydratedCapsuleItem {
  id: string
  title: string
  sealLabel: string
  sealColor: string
  unlockAt: string
  openedAt: string | null
  state: CapsuleLifecycleState
  authorProfileId: string
  authorName: string
  authorEmoji: string
  openedByName: string | null
  recipientNames: string[]
  // Always null / [] until BOTH unlockAt <= now AND openedAt !== null (server-enforced secrecy)
  message: string | null
  mediaUrls: string[]
  createdAt: string
}

export async function listFamilyCapsules(familyId: string): Promise<HydratedCapsuleItem[]> {
  const db = getDb()
  if (!db) return []

  const [rows, profiles] = await Promise.all([
    db
      .select()
      .from(schema.timeCapsules)
      .where(eq(schema.timeCapsules.familyId, familyId))
      .orderBy(asc(schema.timeCapsules.unlockAt)),
    db.select().from(schema.familyProfiles).where(eq(schema.familyProfiles.familyId, familyId)),
  ])

  const profileMap = new Map(profiles.map((p) => [p.id, p]))
  const now = new Date()

  return Promise.all(
    rows.map(async (row): Promise<HydratedCapsuleItem> => {
      const state = getCapsuleState(row.unlockAt, row.openedAt, now)
      const expose = shouldExposeCapsuleContent(row.unlockAt, row.openedAt, now)

      const mediaUrls = expose
        ? (
            await Promise.all(
              (row.mediaKeys ?? []).map((key) => createPresignedReadUrl({ key })),
            )
          ).filter((u): u is string => Boolean(u))
        : []

      const author = profileMap.get(row.authorProfileId)
      const opener = row.openedByProfileId ? profileMap.get(row.openedByProfileId) : null
      const recipientNames = (row.recipientProfileIds ?? [])
        .map((id) => profileMap.get(id)?.displayName)
        .filter((name): name is string => Boolean(name))

      return {
        id: row.id,
        title: row.title,
        sealLabel: row.sealLabel,
        sealColor: row.sealColor,
        unlockAt: row.unlockAt.toISOString(),
        openedAt: row.openedAt ? row.openedAt.toISOString() : null,
        state,
        authorProfileId: row.authorProfileId,
        authorName: author?.displayName ?? 'Familia',
        authorEmoji: author?.avatarEmoji ?? '🌿',
        openedByName: opener?.displayName ?? null,
        recipientNames,
        message: expose ? row.message : null,
        mediaUrls,
        createdAt: row.createdAt.toISOString(),
      }
    }),
  )
}
