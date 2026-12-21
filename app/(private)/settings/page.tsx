import { redirect } from 'next/navigation'
import { getActiveFamilyContext } from '@/lib/family/context'
import { getFamilyAiQuotaStatus } from '@/lib/billing/ai-quota'
import { getStripePriceIdYearly, isStripeConfigured } from '@/lib/config'
import { getVapidPublicKey } from '@/lib/push/web-push'
import { FamilySettingsClient } from '@/components/settings/family-settings-client'

export default async function SettingsPage() {
  const ctx = await getActiveFamilyContext()

  if (ctx.configured && (!ctx.family || !ctx.profile)) {
    redirect('/onboarding')
  }

  const aiQuota = ctx.configured && ctx.family ? await getFamilyAiQuotaStatus(ctx.family.id) : null

  return (
    <FamilySettingsClient
      familyId={ctx.family?.id ?? null}
      isAdmin={!ctx.configured || ctx.profile?.role === 'admin'}
      supabaseConfigured={ctx.configured}
      initialName={ctx.family?.name ?? 'Familia Mateu'}
      initialSubtitle={ctx.family?.subtitle ?? ''}
      initialLogoEmoji={ctx.family?.logo_emoji ?? '🏡'}
      initialLogoUrl={ctx.family?.logo_url ?? null}
      initialLogoKey={ctx.family?.logo_key ?? null}
      initialRequireApproval={ctx.family?.require_invite_approval ?? false}
      initialMemberMaxPhotos={ctx.family?.member_max_photos_per_memory ?? 6}
      vapidPublicKey={getVapidPublicKey()}
      aiQuota={aiQuota}
      stripeConfigured={isStripeConfigured()}
      hasYearlyPrice={Boolean(getStripePriceIdYearly())}
    />
  )
}
