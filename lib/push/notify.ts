import { and, eq, inArray } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import {
  canAccessSection,
  canViewMemory,
  type FamilySectionKey,
  type MemoryVisibility,
} from '@/lib/family/permissions'
import { isWebPushConfigured, sendWebPushNotification } from '@/lib/push/web-push'

interface NotifyFamilyPushParams {
  familyId: string
  excludeProfileId: string
  section: FamilySectionKey
  title: string
  body: string
  url: string
  /** If true, only send to subscriptions with `newMemoryEnabled = true`. */
  requireNewMemoryOptIn?: boolean
  /** Optional memory visibility guard so tagged-only memories never leak via push. */
  memoryVisibility?: {
    visibility: MemoryVisibility
    authorProfileId: string
    taggedProfileIds: readonly string[]
  }
}

/**
 * Fires immediate best-effort Web Push notifications to eligible members of a family
 * and cleans up expired (404/410) push subscriptions automatically.
 */
export async function notifyFamilyMembersPush(params: NotifyFamilyPushParams): Promise<void> {
  if (!isWebPushConfigured()) return
  const db = getDb()
  if (!db) return

  const profiles = await db
    .select()
    .from(schema.familyProfiles)
    .where(
      and(
        eq(schema.familyProfiles.familyId, params.familyId),
        eq(schema.familyProfiles.status, 'active'),
      ),
    )

  const eligibleUserIds = profiles
    .filter((p) => {
      if (!p.userId) return false
      if (p.id === params.excludeProfileId) return false
      if (!canAccessSection({ role: p.role, allowed_sections: p.allowedSections }, params.section)) {
        return false
      }
      if (
        params.memoryVisibility &&
        !canViewMemory({
          visibility: params.memoryVisibility.visibility,
          authorProfileId: params.memoryVisibility.authorProfileId,
          taggedProfileIds: params.memoryVisibility.taggedProfileIds,
          viewerProfileId: p.id,
          viewerRole: p.role,
        })
      ) {
        return false
      }
      return true
    })
    .map((p) => p.userId!)

  if (eligibleUserIds.length === 0) return

  const subs = await db
    .select()
    .from(schema.pushSubscriptions)
    .where(inArray(schema.pushSubscriptions.userId, eligibleUserIds))

  const targetSubs = params.requireNewMemoryOptIn
    ? subs.filter((s) => s.newMemoryEnabled)
    : subs

  if (targetSubs.length === 0) return

  await Promise.allSettled(
    targetSubs.map(async (sub) => {
      const res = await sendWebPushNotification(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        { title: params.title, body: params.body, url: params.url },
      )
      if (!res.ok && res.gone) {
        await db
          .delete(schema.pushSubscriptions)
          .where(eq(schema.pushSubscriptions.id, sub.id))
          .catch(() => {})
      }
    }),
  )
}
