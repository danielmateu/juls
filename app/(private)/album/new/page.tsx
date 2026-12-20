import { redirect } from 'next/navigation'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import {
  ADMIN_MAX_PHOTOS_PER_MEMORY,
  canAccessSection,
  canWriteFamilyContent,
  getFirstAllowedRoute,
  getMaxPhotosForMember,
} from '@/lib/family/permissions'
import { listFamilyProfiles } from '@/lib/family/service'
import { MemoryComposer } from '@/components/memories/memory-composer'

export default async function NewMemoryPage() {
  const ctx = await getActiveFamilyContext()

  if (!ctx.configured) {
    return (
      <MemoryComposer
        profiles={[]}
        databaseConfigured={false}
        maxPhotos={ADMIN_MAX_PHOTOS_PER_MEMORY}
        canUseAiStudio={true}
      />
    )
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'album')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }
  if (!canWriteFamilyContent(ctx.profile.role)) {
    redirect('/album')
  }

  const allProfiles = await listFamilyProfiles(ctx.family.id)
  const activeProfiles: FamilyProfileRow[] = allProfiles.filter((p) => p.status === 'active')

  const maxPhotos = getMaxPhotosForMember({
    role: ctx.profile.role,
    familyDefaultMaxPhotos: ctx.family.member_max_photos_per_memory,
    profileMaxPhotos: ctx.profile.max_photos_per_memory,
  })

  return (
    <MemoryComposer
      profiles={activeProfiles}
      databaseConfigured={true}
      maxPhotos={maxPhotos}
      canUseAiStudio={ctx.profile.role === 'admin'}
    />
  )
}
