import { asc, desc, eq, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import {
  mapInviteRow,
  mapProfileRow,
  type FamilyInviteRow,
  type FamilyProfileRow,
} from '@/lib/family/context'
import { getInviteStatus, normalizeInviteCode } from '@/lib/family/invite-utils'
import { createPresignedReadUrl } from '@/lib/storage/r2'
import type { InvitePreviewData } from '@/components/family/join-family-client'

/**
 * Public-safe preview of a family invite code.
 * Never leaks photos, stories, or member lists — only the family name and validity.
 */
export async function previewFamilyInvite(rawCode: string): Promise<InvitePreviewData | null> {
  const db = getDb()
  if (!db) return null

  const code = normalizeInviteCode(rawCode)
  const [invite] = await db
    .select()
    .from(schema.familyInvites)
    .where(sql`upper(${schema.familyInvites.code}) = ${code}`)
    .limit(1)

  if (!invite) {
    return {
      family_name: null,
      family_subtitle: null,
      target_profile_name: null,
      require_approval: false,
      is_valid: false,
      reason: 'not_found',
    }
  }

  const [family] = await db
    .select()
    .from(schema.families)
    .where(eq(schema.families.id, invite.familyId))
    .limit(1)

  if (!family) {
    return {
      family_name: null,
      family_subtitle: null,
      target_profile_name: null,
      require_approval: false,
      is_valid: false,
      reason: 'not_found',
    }
  }

  const status = getInviteStatus({
    revoked_at: invite.revokedAt ? invite.revokedAt.toISOString() : null,
    expires_at: invite.expiresAt.toISOString(),
    uses_count: invite.usesCount,
    max_uses: invite.maxUses,
  })

  if (status !== 'active') {
    return {
      family_name: family.name,
      family_subtitle: family.subtitle,
      target_profile_name: null,
      require_approval: family.requireInviteApproval,
      is_valid: false,
      reason: status,
    }
  }

  let targetName: string | null = null
  if (invite.targetProfileId) {
    const [target] = await db
      .select({ displayName: schema.familyProfiles.displayName, userId: schema.familyProfiles.userId })
      .from(schema.familyProfiles)
      .where(eq(schema.familyProfiles.id, invite.targetProfileId))
      .limit(1)
    if (target && !target.userId) {
      targetName = target.displayName
    }
  }

  return {
    family_name: family.name,
    family_subtitle: family.subtitle,
    target_profile_name: targetName,
    require_approval: family.requireInviteApproval,
    is_valid: true,
    reason: 'ok',
  }
}

export async function listFamilyProfiles(familyId: string): Promise<FamilyProfileRow[]> {
  const db = getDb()
  if (!db) return []
  const rows = await db
    .select()
    .from(schema.familyProfiles)
    .where(eq(schema.familyProfiles.familyId, familyId))
    .orderBy(asc(schema.familyProfiles.createdAt))
  return Promise.all(
    rows.map(async (row) => {
      const avatarUrl = row.avatarPath
        ? await createPresignedReadUrl({ key: row.avatarPath })
        : null
      return mapProfileRow(row, avatarUrl)
    }),
  )
}

export async function listFamilyInvites(familyId: string): Promise<FamilyInviteRow[]> {
  const db = getDb()
  if (!db) return []
  const rows = await db
    .select()
    .from(schema.familyInvites)
    .where(eq(schema.familyInvites.familyId, familyId))
    .orderBy(desc(schema.familyInvites.createdAt))
  return rows.map(mapInviteRow)
}
