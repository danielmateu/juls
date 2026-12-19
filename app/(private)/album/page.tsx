import { redirect } from 'next/navigation'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import {
  canAccessSection,
  canWriteFamilyContent,
  getFirstAllowedRoute,
} from '@/lib/family/permissions'
import { listFamilyProfiles } from '@/lib/family/service'
import { listFamilyMemories } from '@/lib/memories/service'
import { AlbumTimelineClient } from '@/components/memories/album-timeline-client'

export default async function AlbumPage() {
  const ctx = await getActiveFamilyContext()

  if (!ctx.configured) {
    return (
      <AlbumTimelineClient
        familyName="Familia Mateu (Vista previa)"
        familySubtitle="Pequeños momentos que no queremos olvidar"
        memories={[]}
        profiles={[]}
        availableYears={[]}
      />
    )
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'album')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }

  const [{ memories, availableYears }, allProfiles] = await Promise.all([
    listFamilyMemories(ctx.family.id, {
      viewer: { profileId: ctx.profile.id, role: ctx.profile.role },
    }),
    listFamilyProfiles(ctx.family.id),
  ])

  const activeProfiles: FamilyProfileRow[] = allProfiles.filter((p) => p.status === 'active')

  return (
    <AlbumTimelineClient
      familyName={ctx.family.name}
      familySubtitle={ctx.family.subtitle}
      memories={memories}
      profiles={activeProfiles}
      availableYears={availableYears}
      canCreate={canWriteFamilyContent(ctx.profile.role)}
    />
  )
}
