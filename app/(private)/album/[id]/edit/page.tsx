import { notFound, redirect } from 'next/navigation'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import {
  canAccessSection,
  canWriteFamilyContent,
  getFirstAllowedRoute,
  getMaxPhotosForMember,
} from '@/lib/family/permissions'
import { listFamilyProfiles } from '@/lib/family/service'
import { canEditMemory } from '@/lib/memories/permissions'
import { getMemoryDetail } from '@/lib/memories/service'
import { MemoryComposer } from '@/components/memories/memory-composer'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditMemoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!UUID_REGEX.test(id)) {
    notFound()
  }

  const ctx = await getActiveFamilyContext()
  if (!ctx.configured) {
    redirect('/album')
  }
  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'album')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }
  if (!canWriteFamilyContent(ctx.profile.role)) {
    redirect(`/album/${id}`)
  }

  const [memory, allProfiles] = await Promise.all([
    getMemoryDetail(ctx.family.id, id, ctx.profile.id, ctx.profile.role),
    listFamilyProfiles(ctx.family.id),
  ])

  if (!memory) {
    notFound()
  }

  const allowed = canEditMemory({
    authorProfileId: memory.authorProfileId,
    taggedProfileIds: memory.people.map((p) => p.id),
    viewerProfileId: ctx.profile.id,
  })

  if (!allowed) {
    redirect(`/album/${id}`)
  }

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
      initialMemory={memory}
      maxPhotos={maxPhotos}
      canUseAiStudio={ctx.profile.role === 'admin'}
    />
  )
}
