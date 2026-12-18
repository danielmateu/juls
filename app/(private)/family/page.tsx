import { redirect } from 'next/navigation'
import { getSiteUrl } from '@/lib/config'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import { listFamilyInvites, listFamilyProfiles } from '@/lib/family/service'
import { FamilyCircleClient } from '@/components/family/family-circle-client'

const DEMO_PROFILES: FamilyProfileRow[] = [
  {
    id: 'demo-1',
    family_id: 'demo',
    user_id: 'demo-user',
    display_name: 'Daniel',
    relationship_label: 'Papá',
    avatar_emoji: '🌿',
    avatar_path: null,
    birth_date: null,
    role: 'admin',
    status: 'active',
    is_memorial: false,
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-2',
    family_id: 'demo',
    user_id: null,
    display_name: 'Abuela Carmen',
    relationship_label: 'Abuela',
    avatar_emoji: '👵',
    avatar_path: null,
    birth_date: null,
    role: 'member',
    status: 'active',
    is_memorial: false,
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-3',
    family_id: 'demo',
    user_id: null,
    display_name: 'Leo',
    relationship_label: 'Peque',
    avatar_emoji: '🧸',
    avatar_path: null,
    birth_date: null,
    role: 'member',
    status: 'active',
    is_memorial: false,
    created_at: new Date().toISOString(),
  },
]

export default async function FamilyPage() {
  const ctx = await getActiveFamilyContext()
  const siteUrl = getSiteUrl()

  if (!ctx.configured) {
    return (
      <FamilyCircleClient
        familyName="Familia Mateu"
        siteUrl={siteUrl}
        isAdmin={true}
        supabaseConfigured={false}
        profiles={DEMO_PROFILES}
        invites={[]}
      />
    )
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }

  const [profiles, invites] = await Promise.all([
    listFamilyProfiles(ctx.family.id),
    listFamilyInvites(ctx.family.id),
  ])

  return (
    <FamilyCircleClient
      familyName={ctx.family.name}
      siteUrl={siteUrl}
      isAdmin={ctx.profile.role === 'admin'}
      supabaseConfigured={true}
      profiles={profiles}
      invites={invites}
    />
  )
}
