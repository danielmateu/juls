export type FamilyRole = 'admin' | 'member' | 'viewer'
export type FamilyMemberStatus = 'active' | 'pending_approval' | 'suspended'

export const FAMILY_SECTIONS = [
  'album',
  'jar',
  'capsules',
  'quotes',
  'chat',
  'yearbook',
  'family',
] as const

export type FamilySectionKey = (typeof FAMILY_SECTIONS)[number]
export type MemoryVisibility = 'family' | 'tagged_only'

export const FAMILY_SECTION_ROUTES: Record<FamilySectionKey, string> = {
  album: '/album',
  jar: '/jar',
  capsules: '/capsules',
  quotes: '/quotes',
  chat: '/chat',
  yearbook: '/yearbook',
  family: '/family',
}

export const ADMIN_MAX_PHOTOS_PER_MEMORY = 40
export const DEFAULT_MEMBER_MAX_PHOTOS_PER_MEMORY = 6
export const MIN_MEMBER_MAX_PHOTOS_PER_MEMORY = 1

export function normalizeAllowedSections(
  sections: readonly string[] | null | undefined,
): FamilySectionKey[] | null {
  if (!sections) return null
  const validSet = new Set<string>(FAMILY_SECTIONS)
  const filtered = Array.from(
    new Set(sections.filter((s): s is FamilySectionKey => validSet.has(s))),
  )
  // Always keep at least 'album' if someone tried to uncheck everything
  if (filtered.length === 0) return ['album']
  // If all sections are enabled, normalize to null (= full default access)
  if (filtered.length === FAMILY_SECTIONS.length) return null
  return filtered
}

/**
 * Checks whether a family profile can view a given section of the app.
 * Admins always retain access to all sections.
 */
export function canAccessSection(
  profile: {
    role: FamilyRole
    allowed_sections?: readonly string[] | null
  } | null | undefined,
  section: FamilySectionKey,
): boolean {
  if (!profile) return true
  if (profile.role === 'admin') return true
  if (!profile.allowed_sections) return true
  return profile.allowed_sections.includes(section)
}

export function getFirstAllowedRoute(
  profile: {
    role: FamilyRole
    allowed_sections?: readonly string[] | null
  } | null | undefined,
): string {
  for (const section of FAMILY_SECTIONS) {
    if (canAccessSection(profile, section)) {
      return FAMILY_SECTION_ROUTES[section]
    }
  }
  return '/album'
}

/**
 * Checks whether a member can see a specific memory.
 * - 'family': visible to everyone in the family with album access.
 * - 'tagged_only': visible only to admins, the creator, and tagged family members.
 */
export function canViewMemory(params: {
  visibility: MemoryVisibility
  authorProfileId: string
  taggedProfileIds: readonly string[]
  viewerProfileId: string | null | undefined
  viewerRole: FamilyRole | null | undefined
}): boolean {
  if (params.visibility !== 'tagged_only') return true
  if (!params.viewerProfileId) return false
  if (params.viewerRole === 'admin') return true
  if (params.authorProfileId === params.viewerProfileId) return true
  return params.taggedProfileIds.includes(params.viewerProfileId)
}

export function clampPhotoLimit(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MEMBER_MAX_PHOTOS_PER_MEMORY
  return Math.max(
    MIN_MEMBER_MAX_PHOTOS_PER_MEMORY,
    Math.min(ADMIN_MAX_PHOTOS_PER_MEMORY, Math.round(value)),
  )
}

/**
 * Admins can attach up to 40 photos per memory.
 * Members use their individual override (if set by an admin) or the family default.
 * Read-only viewers cannot attach photos.
 */
export function getMaxPhotosForMember(params: {
  role: FamilyRole | null | undefined
  familyDefaultMaxPhotos?: number | null
  profileMaxPhotos?: number | null
}): number {
  if (params.role === 'admin') return ADMIN_MAX_PHOTOS_PER_MEMORY
  if (params.role === 'member') {
    const raw =
      params.profileMaxPhotos ??
      params.familyDefaultMaxPhotos ??
      DEFAULT_MEMBER_MAX_PHOTOS_PER_MEMORY
    return clampPhotoLimit(raw)
  }
  return 0
}

export function canWriteFamilyContent(role: FamilyRole | null | undefined): boolean {
  return role === 'admin' || role === 'member'
}

export function canManageFamilyMembers(role: FamilyRole | null | undefined): boolean {
  return role === 'admin'
}

export function canChangeMemberRole(params: {
  actorRole: FamilyRole
  actorProfileId: string
  targetProfileId: string
  targetCurrentRole: FamilyRole
  nextRole: FamilyRole
  activeAdminCount: number
}): { ok: true } | { ok: false; reason: 'forbidden' | 'last_admin' } {
  if (params.actorRole !== 'admin') {
    return { ok: false, reason: 'forbidden' }
  }
  const demotingAdmin = params.targetCurrentRole === 'admin' && params.nextRole !== 'admin'
  if (demotingAdmin && params.activeAdminCount <= 1) {
    return { ok: false, reason: 'last_admin' }
  }
  return { ok: true }
}

export function canSuspendOrRemoveMember(params: {
  actorRole: FamilyRole
  actorProfileId: string
  targetProfileId: string
  targetRole: FamilyRole
  activeAdminCount: number
}): { ok: true } | { ok: false; reason: 'forbidden' | 'self' | 'last_admin' } {
  if (params.actorRole !== 'admin') {
    return { ok: false, reason: 'forbidden' }
  }
  if (params.actorProfileId === params.targetProfileId) {
    return { ok: false, reason: 'self' }
  }
  if (params.targetRole === 'admin' && params.activeAdminCount <= 1) {
    return { ok: false, reason: 'last_admin' }
  }
  return { ok: true }
}
