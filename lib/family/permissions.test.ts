import { describe, expect, it } from 'vitest'
import {
  ADMIN_MAX_PHOTOS_PER_MEMORY,
  canAccessSection,
  canChangeMemberRole,
  canManageFamilyMembers,
  canSuspendOrRemoveMember,
  canViewMemory,
  canWriteFamilyContent,
  getFirstAllowedRoute,
  getMaxPhotosForMember,
  normalizeAllowedSections,
} from './permissions'

describe('family permissions', () => {
  it('allows admins and members to write content, restricts viewers to read-only', () => {
    expect(canWriteFamilyContent('admin')).toBe(true)
    expect(canWriteFamilyContent('member')).toBe(true)
    expect(canWriteFamilyContent('viewer')).toBe(false)
    expect(canWriteFamilyContent(null)).toBe(false)
  })

  it('restricts member management strictly to admins', () => {
    expect(canManageFamilyMembers('admin')).toBe(true)
    expect(canManageFamilyMembers('member')).toBe(false)
    expect(canManageFamilyMembers('viewer')).toBe(false)
  })

  it('prevents demoting the last active admin', () => {
    expect(
      canChangeMemberRole({
        actorRole: 'admin',
        actorProfileId: 'a1',
        targetProfileId: 'a1',
        targetCurrentRole: 'admin',
        nextRole: 'member',
        activeAdminCount: 1,
      }),
    ).toEqual({ ok: false, reason: 'last_admin' })

    expect(
      canChangeMemberRole({
        actorRole: 'admin',
        actorProfileId: 'a1',
        targetProfileId: 'm1',
        targetCurrentRole: 'member',
        nextRole: 'viewer',
        activeAdminCount: 1,
      }),
    ).toEqual({ ok: true })
  })

  it('prevents admins from removing or suspending themselves', () => {
    expect(
      canSuspendOrRemoveMember({
        actorRole: 'admin',
        actorProfileId: 'a1',
        targetProfileId: 'a1',
        targetRole: 'admin',
        activeAdminCount: 2,
      }),
    ).toEqual({ ok: false, reason: 'self' })

    expect(
      canSuspendOrRemoveMember({
        actorRole: 'admin',
        actorProfileId: 'a1',
        targetProfileId: 'm2',
        targetRole: 'member',
        activeAdminCount: 1,
      }),
    ).toEqual({ ok: true })
  })

  it('gives admins up to 40 photos, respects member overrides/defaults, and 0 for viewers', () => {
    expect(
      getMaxPhotosForMember({
        role: 'admin',
        familyDefaultMaxPhotos: 6,
        profileMaxPhotos: 3,
      }),
    ).toBe(ADMIN_MAX_PHOTOS_PER_MEMORY)

    expect(
      getMaxPhotosForMember({
        role: 'member',
        familyDefaultMaxPhotos: 10,
        profileMaxPhotos: null,
      }),
    ).toBe(10)

    expect(
      getMaxPhotosForMember({
        role: 'member',
        familyDefaultMaxPhotos: 10,
        profileMaxPhotos: 25,
      }),
    ).toBe(25)

    expect(
      getMaxPhotosForMember({
        role: 'member',
        familyDefaultMaxPhotos: 10,
        profileMaxPhotos: 99,
      }),
    ).toBe(40)

    expect(
      getMaxPhotosForMember({
        role: 'viewer',
        familyDefaultMaxPhotos: 10,
        profileMaxPhotos: 20,
      }),
    ).toBe(0)
  })

  it('controls section access per member while always keeping admins unlocked', () => {
    expect(canAccessSection({ role: 'admin', allowed_sections: ['album'] }, 'capsules')).toBe(true)
    expect(canAccessSection({ role: 'member', allowed_sections: null }, 'capsules')).toBe(true)
    expect(
      canAccessSection({ role: 'member', allowed_sections: ['album', 'jar'] }, 'capsules'),
    ).toBe(false)
    expect(canAccessSection({ role: 'viewer', allowed_sections: ['jar'] }, 'jar')).toBe(true)
    expect(getFirstAllowedRoute({ role: 'viewer', allowed_sections: ['jar', 'quotes'] })).toBe(
      '/jar',
    )
    expect(normalizeAllowedSections([])).toEqual(['album'])
    expect(
      normalizeAllowedSections(['album', 'jar', 'capsules', 'quotes', 'chat', 'yearbook', 'family']),
    ).toBeNull()
  })

  it('enforces memory visibility for family vs tagged_only', () => {
    expect(
      canViewMemory({
        visibility: 'family',
        authorProfileId: 'p1',
        taggedProfileIds: [],
        viewerProfileId: 'p9',
        viewerRole: 'viewer',
      }),
    ).toBe(true)

    expect(
      canViewMemory({
        visibility: 'tagged_only',
        authorProfileId: 'p1',
        taggedProfileIds: ['p2'],
        viewerProfileId: 'p9',
        viewerRole: 'member',
      }),
    ).toBe(false)

    expect(
      canViewMemory({
        visibility: 'tagged_only',
        authorProfileId: 'p1',
        taggedProfileIds: ['p2'],
        viewerProfileId: 'p2',
        viewerRole: 'viewer',
      }),
    ).toBe(true)

    expect(
      canViewMemory({
        visibility: 'tagged_only',
        authorProfileId: 'p1',
        taggedProfileIds: ['p2'],
        viewerProfileId: 'admin-1',
        viewerRole: 'admin',
      }),
    ).toBe(true)
  })
})
