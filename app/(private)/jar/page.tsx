import { redirect } from 'next/navigation'
import { getActiveFamilyContext } from '@/lib/family/context'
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

  const [{ memories }, quotes] = await Promise.all([
    listFamilyMemories(ctx.family.id),
    listFamilyQuotes(ctx.family.id),
  ])

  return <MemoryJarClient memories={memories} quotes={quotes} />
}
