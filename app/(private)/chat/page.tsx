import { redirect } from 'next/navigation'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canAccessSection, getFirstAllowedRoute } from '@/lib/family/permissions'
import { listFamilyMessages } from '@/lib/chat/service'
import { listFamilyMemories } from '@/lib/memories/service'
import { FamilyChatClient } from '@/components/chat/family-chat-client'

export default async function ChatPage() {
  const ctx = await getActiveFamilyContext()

  if (!ctx.configured) {
    return (
      <FamilyChatClient
        familyName="Familia Mateu"
        initialMessages={[]}
        recentMemories={[]}
        viewerProfileId=""
        viewerIsAdmin={true}
        databaseConfigured={false}
      />
    )
  }

  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'chat')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }

  const [messages, memoryResult] = await Promise.all([
    listFamilyMessages(ctx.family.id, { limit: 100 }),
    canAccessSection(ctx.profile, 'album')
      ? listFamilyMemories(ctx.family.id, {
          viewer: { profileId: ctx.profile.id, role: ctx.profile.role },
        })
      : Promise.resolve({ memories: [] }),
  ])

  const recentMemories = memoryResult.memories.slice(0, 15).map((m) => ({
    id: m.id,
    title: m.title,
    happenedAt: m.happenedAt,
    coverPhoto: m.coverPhoto,
  }))

  return (
    <FamilyChatClient
      familyName={ctx.family.name}
      initialMessages={messages}
      recentMemories={recentMemories}
      viewerProfileId={ctx.profile.id}
      viewerIsAdmin={ctx.profile.role === 'admin'}
      databaseConfigured={true}
    />
  )
}
