import { asc, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { isDatabaseConfigured } from '@/lib/config'
import { createPresignedReadUrl } from '@/lib/storage/r2'
import type { FamilyThemePreset, SeasonMode } from '@/lib/theme'

export interface FamilyRow {
  id: string
  name: string
  subtitle: string
  logo_emoji: string
  logo_key: string | null
  logo_url: string | null
  theme_preset: FamilyThemePreset
  accent_color: string
  season_mode: SeasonMode
  require_invite_approval: boolean
  member_max_photos_per_memory: number
  created_by: string
  created_at: string
}

export interface FamilyProfileRow {
  id: string
  family_id: string
  user_id: string | null
  display_name: string
  relationship_label: string
  avatar_emoji: string
  avatar_path: string | null
  avatar_url?: string | null
  birth_date: string | null
  role: 'admin' | 'member' | 'viewer'
  status: 'active' | 'pending_approval' | 'suspended'
  max_photos_per_memory: number | null
  allowed_sections: string[] | null
  is_memorial: boolean
  created_at: string
}

export interface FamilyInviteRow {
  id: string
  family_id: string
  code: string
  label: string
  invitee_email: string | null
  target_profile_id: string | null
  role: 'admin' | 'member' | 'viewer'
  max_uses: number
  uses_count: number
  expires_at: string
  revoked_at: string | null
  created_at: string
}

export interface ActiveFamilyContext {
  configured: boolean
  userId: string | null
  userEmail: string | null
  family: FamilyRow | null
  profile: FamilyProfileRow | null
  pendingProfile: (FamilyProfileRow & { family_name: string }) | null
  suspendedProfile: (FamilyProfileRow & { family_name: string }) | null
}

export function mapFamilyRow(
  row: typeof schema.families.$inferSelect,
  logoUrl: string | null = null,
): FamilyRow {
  return {
    id: row.id,
    name: row.name,
    subtitle: row.subtitle,
    logo_emoji: row.logoEmoji,
    logo_key: row.logoKey,
    logo_url: logoUrl,
    theme_preset: row.themePreset,
    accent_color: row.accentColor,
    season_mode: row.seasonMode,
    require_invite_approval: row.requireInviteApproval,
    member_max_photos_per_memory: row.memberMaxPhotosPerMemory,
    created_by: row.createdBy,
    created_at: row.createdAt.toISOString(),
  }
}

export function mapProfileRow(
  row: typeof schema.familyProfiles.$inferSelect,
  avatarUrl: string | null = null,
): FamilyProfileRow {
  return {
    id: row.id,
    family_id: row.familyId,
    user_id: row.userId,
    display_name: row.displayName,
    relationship_label: row.relationshipLabel,
    avatar_emoji: row.avatarEmoji,
    avatar_path: row.avatarPath,
    avatar_url: avatarUrl,
    birth_date: row.birthDate,
    role: row.role,
    status: row.status,
    max_photos_per_memory: row.maxPhotosPerMemory,
    allowed_sections: row.allowedSections ?? null,
    is_memorial: row.isMemorial,
    created_at: row.createdAt.toISOString(),
  }
}

export function mapInviteRow(row: typeof schema.familyInvites.$inferSelect): FamilyInviteRow {
  return {
    id: row.id,
    family_id: row.familyId,
    code: row.code,
    label: row.label,
    invitee_email: row.inviteeEmail,
    target_profile_id: row.targetProfileId,
    role: row.role,
    max_uses: row.maxUses,
    uses_count: row.usesCount,
    expires_at: row.expiresAt.toISOString(),
    revoked_at: row.revokedAt ? row.revokedAt.toISOString() : null,
    created_at: row.createdAt.toISOString(),
  }
}

export async function getActiveFamilyContext(): Promise<ActiveFamilyContext> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      userId: null,
      userEmail: null,
      family: null,
      profile: null,
      pendingProfile: null,
      suspendedProfile: null,
    }
  }

  const db = getDb()
  const session = await getServerSession()
  if (!db || !session?.user) {
    return {
      configured: true,
      userId: null,
      userEmail: null,
      family: null,
      profile: null,
      pendingProfile: null,
      suspendedProfile: null,
    }
  }

  const userProfiles = await db
    .select()
    .from(schema.familyProfiles)
    .where(eq(schema.familyProfiles.userId, session.user.id))
    .orderBy(asc(schema.familyProfiles.createdAt))

  const active = userProfiles.find((p) => p.status === 'active') ?? null

  if (active) {
    const [fam] = await db
      .select()
      .from(schema.families)
      .where(eq(schema.families.id, active.familyId))
      .limit(1)

    const [logoUrl, avatarUrl] = await Promise.all([
      fam?.logoKey ? createPresignedReadUrl({ key: fam.logoKey }) : Promise.resolve(null),
      active.avatarPath ? createPresignedReadUrl({ key: active.avatarPath }) : Promise.resolve(null),
    ])

    return {
      configured: true,
      userId: session.user.id,
      userEmail: session.user.email,
      family: fam ? mapFamilyRow(fam, logoUrl) : null,
      profile: mapProfileRow(active, avatarUrl),
      pendingProfile: null,
      suspendedProfile: null,
    }
  }

  const pending = userProfiles.find((p) => p.status === 'pending_approval') ?? null
  if (pending) {
    const [fam] = await db
      .select({ name: schema.families.name })
      .from(schema.families)
      .where(eq(schema.families.id, pending.familyId))
      .limit(1)

    return {
      configured: true,
      userId: session.user.id,
      userEmail: session.user.email,
      family: null,
      profile: null,
      pendingProfile: {
        ...mapProfileRow(pending),
        family_name: fam?.name ?? 'Juls',
      },
      suspendedProfile: null,
    }
  }

  const suspended = userProfiles.find((p) => p.status === 'suspended') ?? null
  if (suspended) {
    const [fam] = await db
      .select({ name: schema.families.name })
      .from(schema.families)
      .where(eq(schema.families.id, suspended.familyId))
      .limit(1)

    return {
      configured: true,
      userId: session.user.id,
      userEmail: session.user.email,
      family: null,
      profile: null,
      pendingProfile: null,
      suspendedProfile: {
        ...mapProfileRow(suspended),
        family_name: fam?.name ?? 'Juls',
      },
    }
  }

  return {
    configured: true,
    userId: session.user.id,
    userEmail: session.user.email,
    family: null,
    profile: null,
    pendingProfile: null,
    suspendedProfile: null,
  }
}
