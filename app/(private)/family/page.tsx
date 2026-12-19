import { redirect } from 'next/navigation'
import { getSiteUrl } from '@/lib/config'
import { getActiveFamilyContext, type FamilyProfileRow } from '@/lib/family/context'
import { canAccessSection, getFirstAllowedRoute } from '@/lib/family/permissions'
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
    max_photos_per_memory: null,
    allowed_sections: null,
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
    max_photos_per_memory: null,
    allowed_sections: null,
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
    max_photos_per_memory: null,
    allowed_sections: null,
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
        currentProfileId="demo-1"
        currentRole="admin"
        isAdmin={true}
        familyDefaultMaxPhotos={6}
        supabaseConfigured={false}
        profiles={DEMO_PROFILES}
        invites={[]}
      />
    )
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'family')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }

  const [profiles, invites] = await Promise.all([
    listFamilyProfiles(ctx.family.id),
    listFamilyInvites(ctx.family.id),
  ])

  return (
    <FamilyCircleClient
      familyName={ctx.family.name}
      siteUrl={siteUrl}
      currentProfileId={ctx.profile.id}
      currentRole={ctx.profile.role}
      isAdmin={ctx.profile.role === 'admin'}
      familyDefaultMaxPhotos={ctx.family.member_max_photos_per_memory}
      supabaseConfigured={true}
      profiles={profiles}
      invites={invites}
    />
  )
}
