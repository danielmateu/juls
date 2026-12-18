import { redirect } from 'next/navigation'
import { getActiveFamilyContext } from '@/lib/family/context'
import { getVapidPublicKey } from '@/lib/push/web-push'
import { FamilySettingsClient } from '@/components/settings/family-settings-client'

export default async function SettingsPage() {
  const ctx = await getActiveFamilyContext()

  if (ctx.configured && (!ctx.family || !ctx.profile)) {
    redirect('/onboarding')
  }

  return (
    <FamilySettingsClient
      isAdmin={!ctx.configured || ctx.profile?.role === 'admin'}
      supabaseConfigured={ctx.configured}
      initialRequireApproval={ctx.family?.require_invite_approval ?? false}
      vapidPublicKey={getVapidPublicKey()}
    />
  )
}
