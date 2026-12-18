import { redirect } from 'next/navigation'
import { getActiveFamilyContext } from '@/lib/family/context'
import { FamilyOnboarding } from '@/components/family/family-onboarding'

export default async function OnboardingPage() {
  const ctx = await getActiveFamilyContext()
  if (ctx.configured && ctx.family) {
    redirect('/album')
  }
  return <FamilyOnboarding />
}
