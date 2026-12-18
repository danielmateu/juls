import { redirect } from 'next/navigation'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import { listFamilyProfiles } from '@/lib/family/service'
import { MemoryComposer } from '@/components/memories/memory-composer'

export default async function NewMemoryPage() {
  const ctx = await getActiveFamilyContext()

  if (!ctx.configured) {
    return <MemoryComposer profiles={[]} databaseConfigured={false} />
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }

  const allProfiles = await listFamilyProfiles(ctx.family.id)
  const activeProfiles: FamilyProfileRow[] = allProfiles.filter((p) => p.status === 'active')

  return <MemoryComposer profiles={activeProfiles} databaseConfigured={true} />
}
