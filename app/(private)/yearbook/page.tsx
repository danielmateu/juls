import { redirect } from 'next/navigation'
import { isGeminiConfigured } from '@/lib/config'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import { canAccessSection, getFirstAllowedRoute } from '@/lib/family/permissions'
import { listFamilyProfiles } from '@/lib/family/service'
import { listFamilyMemories } from '@/lib/memories/service'
import { listFamilyQuotes } from '@/lib/quotes/service'
import { YearbookClient } from '@/components/yearbook/yearbook-client'

export default async function YearbookPage() {
  const ctx = await getActiveFamilyContext()
  const geminiConfigured = isGeminiConfigured()

  if (!ctx.configured) {
    return (
      <YearbookClient
        familyName="Familia Mateu"
        familySubtitle="Pequeños momentos que no queremos olvidar"
        memories={[]}
        quotes={[]}
        profiles={[]}
        availableYears={[new Date().getFullYear()]}
        geminiConfigured={geminiConfigured}
      />
    )
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'yearbook')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }

  const [{ memories, availableYears }, quotes, allProfiles] = await Promise.all([
    canAccessSection(ctx.profile, 'album')
      ? listFamilyMemories(ctx.family.id, {
          viewer: { profileId: ctx.profile.id, role: ctx.profile.role },
        })
      : Promise.resolve({ memories: [], availableYears: [] }),
    canAccessSection(ctx.profile, 'quotes') ? listFamilyQuotes(ctx.family.id) : Promise.resolve([]),
    listFamilyProfiles(ctx.family.id),
  ])
  const activeProfiles: FamilyProfileRow[] = allProfiles.filter((p) => p.status === 'active')

  const quoteYears = quotes.map((q) => Number(q.saidAt.slice(0, 4))).filter(Boolean)
  const mergedYears = Array.from(new Set([...availableYears, ...quoteYears])).sort((a, b) => b - a)

  return (
    <YearbookClient
      familyName={ctx.family.name}
      familySubtitle={ctx.family.subtitle}
      familyLogoUrl={ctx.family.logo_url}
      familyLogoEmoji={ctx.family.logo_emoji}
      memories={memories}
      quotes={quotes}
      profiles={activeProfiles}
      availableYears={mergedYears}
      geminiConfigured={geminiConfigured}
    />
  )
}
