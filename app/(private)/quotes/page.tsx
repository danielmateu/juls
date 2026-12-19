import { redirect } from 'next/navigation'
import { isGeminiConfigured } from '@/lib/config'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import { canAccessSection, getFirstAllowedRoute } from '@/lib/family/permissions'
import { listFamilyProfiles } from '@/lib/family/service'
import { listFamilyQuotes } from '@/lib/quotes/service'
import { QuotesBoardClient } from '@/components/quotes/quotes-board-client'

export default async function QuotesPage() {
  const ctx = await getActiveFamilyContext()
  const geminiConfigured = isGeminiConfigured()

  if (!ctx.configured) {
    return (
      <QuotesBoardClient
        quotes={[]}
        profiles={[]}
        viewerProfileId=""
        viewerIsAdmin={true}
        databaseConfigured={false}
        geminiConfigured={geminiConfigured}
      />
    )
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'quotes')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }

  const [quotes, allProfiles] = await Promise.all([
    listFamilyQuotes(ctx.family.id),
    listFamilyProfiles(ctx.family.id),
  ])
  const activeProfiles: FamilyProfileRow[] = allProfiles.filter((p) => p.status === 'active')

  return (
    <QuotesBoardClient
      quotes={quotes}
      profiles={activeProfiles}
      viewerProfileId={ctx.profile.id}
      viewerIsAdmin={ctx.profile.role === 'admin'}
      databaseConfigured={true}
      geminiConfigured={geminiConfigured}
    />
  )
}
