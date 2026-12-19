import { redirect } from 'next/navigation'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import { canAccessSection, getFirstAllowedRoute } from '@/lib/family/permissions'
import { listFamilyProfiles } from '@/lib/family/service'
import { listFamilyCapsules } from '@/lib/capsules/service'
import { CapsulesClient } from '@/components/capsules/capsules-client'

export default async function CapsulesPage() {
  const ctx = await getActiveFamilyContext()

  if (!ctx.configured) {
    return (
      <CapsulesClient
        capsules={[]}
        profiles={[]}
        viewerProfileId=""
        viewerIsAdmin={true}
        databaseConfigured={false}
      />
    )
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'capsules')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }

  const [capsules, allProfiles] = await Promise.all([
    listFamilyCapsules(ctx.family.id),
    listFamilyProfiles(ctx.family.id),
  ])
  const activeProfiles: FamilyProfileRow[] = allProfiles.filter((p) => p.status === 'active')

  return (
    <CapsulesClient
      capsules={capsules}
      profiles={activeProfiles}
      viewerProfileId={ctx.profile.id}
      viewerIsAdmin={ctx.profile.role === 'admin'}
      databaseConfigured={true}
    />
  )
}
