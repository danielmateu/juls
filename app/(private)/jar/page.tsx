import { redirect } from 'next/navigation'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canAccessSection, getFirstAllowedRoute } from '@/lib/family/permissions'
import { listFamilyMemories } from '@/lib/memories/service'
import { listFamilyQuotes } from '@/lib/quotes/service'
import { MemoryJarClient } from '@/components/jar/memory-jar-client'

export default async function JarPage() {
  const ctx = await getActiveFamilyContext()

  if (!ctx.configured) {
    return <MemoryJarClient memories={[]} quotes={[]} />
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'jar')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }

  const [{ memories }, quotes] = await Promise.all([
    canAccessSection(ctx.profile, 'album')
      ? listFamilyMemories(ctx.family.id, {
          viewer: { profileId: ctx.profile.id, role: ctx.profile.role },
        })
      : Promise.resolve({ memories: [] }),
    canAccessSection(ctx.profile, 'quotes') ? listFamilyQuotes(ctx.family.id) : Promise.resolve([]),
  ])

  return <MemoryJarClient memories={memories} quotes={quotes} />
}
