'use server'

import { revalidatePath } from 'next/cache'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { getServerSession } from '@/lib/auth'
import { getSiteUrl } from '@/lib/config'
import { getActiveFamilyContext, mapInviteRow } from '@/lib/family/context'
import {
  buildInviteUrl,
  computeInviteExpiry,
  generateInviteCode,
  getInviteStatus,
  normalizeInviteCode,
  type InviteExpiryPreset,
} from '@/lib/family/invite-utils'
import { sendFamilyInviteEmail } from '@/lib/mail'
import { deleteMediaObject, isFamilyScopedKey } from '@/lib/storage/r2'
import { FAMILY_THEME_PRESETS, SEASON_MODES, isValidHexColor } from '@/lib/theme'

const createFamilySchema = z.object({
  familyName: z.string().trim().min(2).max(80),
  subtitle: z.string().trim().max(140).optional().default(''),
  themePreset: z.enum(FAMILY_THEME_PRESETS).default('polaroid-paper'),
  accentColor: z.string().refine(isValidHexColor, 'Invalid color').default('#C46D4E'),
  creatorDisplayName: z.string().trim().min(1).max(60),
  creatorRelationship: z.string().trim().max(40).optional().default(''),
  creatorEmoji: z.string().trim().max(8).optional().default('🌿'),
})

export async function createFamilyAction(input: z.infer<typeof createFamilySchema>) {
  const parsed = createFamilySchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Revisa los campos del formulario.' }
  }

  const db = getDb()
  const session = await getServerSession()
  if (!db || !session?.user) {
    return { ok: false as const, error: 'Necesitas iniciar sesión primero.' }
  }

  const [createdFamily] = await db
    .insert(schema.families)
    .values({
      name: parsed.data.familyName,
      subtitle: parsed.data.subtitle,
      themePreset: parsed.data.themePreset,
      accentColor: parsed.data.accentColor,
      createdBy: session.user.id,
    })
    .returning()

  if (!createdFamily) {
    return { ok: false as const, error: 'No se pudo crear la familia.' }
  }

  await db.insert(schema.familyProfiles).values({
    familyId: createdFamily.id,
    userId: session.user.id,
    displayName: parsed.data.creatorDisplayName,
    relationshipLabel: parsed.data.creatorRelationship,
    avatarEmoji: parsed.data.creatorEmoji || '🌿',
    role: 'admin',
    status: 'active',
    createdBy: session.user.id,
  })

  revalidatePath('/album')
  revalidatePath('/family')
  return { ok: true as const, familyId: createdFamily.id }
}

const acceptInviteSchema = z.object({
  code: z.string().trim().min(4).max(32),
  displayName: z.string().trim().min(1).max(60),
  relationshipLabel: z.string().trim().max(40).optional().default(''),
  avatarEmoji: z.string().trim().max(8).optional().default('🌼'),
})

export async function acceptFamilyInviteAction(input: z.infer<typeof acceptInviteSchema>) {
  const parsed = acceptInviteSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Introduce tu nombre para unirte.' }
  }

  const db = getDb()
  const session = await getServerSession()
  if (!db || !session?.user) {
    return { ok: false as const, error: 'Necesitas iniciar sesión para unirte.' }
  }

  const code = normalizeInviteCode(parsed.data.code)
  const [invite] = await db
    .select()
    .from(schema.familyInvites)
    .where(sql`upper(${schema.familyInvites.code}) = ${code}`)
    .limit(1)

  if (!invite) {
    return { ok: false as const, error: 'Invitación no encontrada.' }
  }

  const inviteStatus = getInviteStatus({
    revoked_at: invite.revokedAt ? invite.revokedAt.toISOString() : null,
    expires_at: invite.expiresAt.toISOString(),
    uses_count: invite.usesCount,
    max_uses: invite.maxUses,
  })

  if (inviteStatus !== 'active') {
    return { ok: false as const, error: 'Esta invitación ya no es válida o ha caducado.' }
  }

  const [family] = await db
    .select()
    .from(schema.families)
    .where(eq(schema.families.id, invite.familyId))
    .limit(1)

  if (!family) {
    return { ok: false as const, error: 'Familia no encontrada.' }
  }

  // If user is already in this family, return their current status
  const [existing] = await db
    .select()
    .from(schema.familyProfiles)
    .where(
      and(
        eq(schema.familyProfiles.familyId, invite.familyId),
        eq(schema.familyProfiles.userId, session.user.id),
      ),
    )
    .limit(1)

  if (existing) {
    revalidatePath('/album')
    return { ok: true as const, status: existing.status }
  }

  const memberStatus = family.requireInviteApproval ? 'pending_approval' : 'active'

  // Claim an existing non-account profile if targeted
  let claimed = false
  if (invite.targetProfileId) {
    const updated = await db
      .update(schema.familyProfiles)
      .set({
        userId: session.user.id,
        role: invite.role,
        status: memberStatus,
        displayName: parsed.data.displayName,
        relationshipLabel: parsed.data.relationshipLabel || undefined,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.familyProfiles.id, invite.targetProfileId),
          eq(schema.familyProfiles.familyId, invite.familyId),
          isNull(schema.familyProfiles.userId),
        ),
      )
      .returning({ id: schema.familyProfiles.id })

    claimed = updated.length > 0
  }

  if (!claimed) {
    await db.insert(schema.familyProfiles).values({
      familyId: invite.familyId,
      userId: session.user.id,
      displayName: parsed.data.displayName,
      relationshipLabel: parsed.data.relationshipLabel,
      avatarEmoji: parsed.data.avatarEmoji || '🌼',
      role: invite.role,
      status: memberStatus,
      createdBy: session.user.id,
    })
  }

  await db
    .update(schema.familyInvites)
    .set({ usesCount: sql`${schema.familyInvites.usesCount} + 1` })
    .where(eq(schema.familyInvites.id, invite.id))

  revalidatePath('/album')
  revalidatePath('/family')
  return { ok: true as const, status: memberStatus }
}

const addUnlinkedProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  relationshipLabel: z.string().trim().max(40).optional().default(''),
  avatarEmoji: z.string().trim().max(8).optional().default('🌱'),
  birthDate: z.string().optional().nullable(),
  isMemorial: z.boolean().optional().default(false),
})

export async function addUnlinkedProfileAction(input: z.infer<typeof addUnlinkedProfileSchema>) {
  const parsed = addUnlinkedProfileSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Revisa el nombre del perfil.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.userId) {
    return { ok: false as const, error: 'No tienes una familia activa.' }
  }

  await db.insert(schema.familyProfiles).values({
    familyId: ctx.family.id,
    userId: null,
    displayName: parsed.data.displayName,
    relationshipLabel: parsed.data.relationshipLabel,
    avatarEmoji: parsed.data.avatarEmoji || '🌱',
    birthDate: parsed.data.birthDate || null,
    isMemorial: parsed.data.isMemorial,
    role: 'member',
    status: 'active',
    createdBy: ctx.userId,
  })

  revalidatePath('/family')
  return { ok: true as const }
}

const createInviteSchema = z.object({
  label: z.string().trim().max(80).optional().default(''),
  inviteeEmail: z.string().trim().email().optional().or(z.literal('')),
  targetProfileId: z.string().uuid().optional().or(z.literal('')),
  maxUses: z.number().int().min(1).max(50).default(5),
  expiryPreset: z.enum(['24h', '7d', '30d']).default('7d'),
})

export async function createFamilyInviteAction(input: z.infer<typeof createInviteSchema>) {
  const parsed = createInviteSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Revisa los datos de la invitación.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || !ctx.profile || !ctx.userId) {
    return { ok: false as const, error: 'No tienes una familia activa.' }
  }
  if (ctx.profile.role !== 'admin') {
    return { ok: false as const, error: 'Solo los administradores pueden crear invitaciones.' }
  }

  const code = generateInviteCode()
  const expiresAt = computeInviteExpiry(parsed.data.expiryPreset as InviteExpiryPreset)

  const [created] = await db
    .insert(schema.familyInvites)
    .values({
      familyId: ctx.family.id,
      code,
      label: parsed.data.label,
      inviteeEmail: parsed.data.inviteeEmail || null,
      targetProfileId: parsed.data.targetProfileId || null,
      role: 'member',
      maxUses: parsed.data.targetProfileId ? 1 : parsed.data.maxUses,
      expiresAt,
      createdBy: ctx.userId,
    })
    .returning()

  const inviteUrl = buildInviteUrl(getSiteUrl(), code)
  let emailSent = false
  if (parsed.data.inviteeEmail) {
    const mailResult = await sendFamilyInviteEmail({
      to: parsed.data.inviteeEmail,
      familyName: ctx.family.name,
      inviterName: ctx.profile.display_name,
      inviteUrl,
      inviteCode: code,
    })
    emailSent = mailResult.sent
  }

  revalidatePath('/family')
  return { ok: true as const, invite: mapInviteRow(created), inviteUrl, emailSent }
}

export async function revokeInviteAction(inviteId: string) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || ctx.profile?.role !== 'admin') {
    return { ok: false as const, error: 'Sin permisos.' }
  }

  await db
    .update(schema.familyInvites)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.familyInvites.id, inviteId), eq(schema.familyInvites.familyId, ctx.family.id)))

  revalidatePath('/family')
  return { ok: true as const }
}

export async function decidePendingMemberAction(profileId: string, approve: boolean) {
  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || ctx.profile?.role !== 'admin') {
    return { ok: false as const, error: 'Sin permisos.' }
  }

  if (approve) {
    await db
      .update(schema.familyProfiles)
      .set({ status: 'active', updatedAt: new Date() })
      .where(
        and(
          eq(schema.familyProfiles.id, profileId),
          eq(schema.familyProfiles.familyId, ctx.family.id),
        ),
      )
  } else {
    await db
      .delete(schema.familyProfiles)
      .where(
        and(
          eq(schema.familyProfiles.id, profileId),
          eq(schema.familyProfiles.familyId, ctx.family.id),
          eq(schema.familyProfiles.status, 'pending_approval'),
        ),
      )
  }

  revalidatePath('/family')
  return { ok: true as const }
}

const updateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  subtitle: z.string().trim().max(140).optional(),
  logoEmoji: z.string().trim().min(1).max(8).optional(),
  logoKey: z.string().min(5).max(300).nullable().optional(),
  themePreset: z.enum(FAMILY_THEME_PRESETS),
  accentColor: z.string().refine(isValidHexColor, 'Invalid color'),
  seasonMode: z.enum(SEASON_MODES).default('none'),
  requireInviteApproval: z.boolean(),
})

export async function updateFamilySettingsAction(input: z.infer<typeof updateSettingsSchema>) {
  const parsed = updateSettingsSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, error: 'Ajustes inválidos.' }
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.family || ctx.profile?.role !== 'admin') {
    return {
      ok: false as const,
      error: 'Solo los administradores pueden cambiar los ajustes de la familia.',
    }
  }

  if (parsed.data.logoKey && !isFamilyScopedKey(parsed.data.logoKey, ctx.family.id)) {
    return { ok: false as const, error: 'Clave de logo fuera del círculo familiar.' }
  }

  const previousLogoKey = ctx.family.logo_key
  const nextLogoKey =
    parsed.data.logoKey !== undefined ? parsed.data.logoKey : ctx.family.logo_key

  await db
    .update(schema.families)
    .set({
      ...(parsed.data.name ? { name: parsed.data.name } : {}),
      ...(parsed.data.subtitle !== undefined ? { subtitle: parsed.data.subtitle } : {}),
      ...(parsed.data.logoEmoji ? { logoEmoji: parsed.data.logoEmoji } : {}),
      logoKey: nextLogoKey,
      themePreset: parsed.data.themePreset,
      accentColor: parsed.data.accentColor,
      seasonMode: parsed.data.seasonMode,
      requireInviteApproval: parsed.data.requireInviteApproval,
      updatedAt: new Date(),
    })
    .where(eq(schema.families.id, ctx.family.id))

  if (previousLogoKey && previousLogoKey !== nextLogoKey) {
    await deleteMediaObject(previousLogoKey).catch(() => {})
  }

  revalidatePath('/', 'layout')
  revalidatePath('/settings')
  revalidatePath('/album')
  revalidatePath('/yearbook')
  revalidatePath('/family')
  return { ok: true as const }
}
