import { notFound, redirect } from 'next/navigation'
import { getActiveFamilyContext } from '@/lib/family/context'
import {
  canAccessSection,
  canWriteFamilyContent,
  getFirstAllowedRoute,
} from '@/lib/family/permissions'
import { getMemoryDetail } from '@/lib/memories/service'
import { MemoryDetailClient } from '@/components/memories/memory-detail-client'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function MemoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!UUID_REGEX.test(id)) {
    notFound()
  }

  const ctx = await getActiveFamilyContext()
  if (!ctx.configured) {
    redirect('/album')
  }
  if (!ctx.family || !ctx.profile) {
    redirect('/onboarding')
  }
  if (!canAccessSection(ctx.profile, 'album')) {
    redirect(getFirstAllowedRoute(ctx.profile))
  }

  const memory = await getMemoryDetail(ctx.family.id, id, ctx.profile.id, ctx.profile.role)
  if (!memory) {
    notFound()
  }

  return (
    <MemoryDetailClient
      memory={memory}
      viewerProfileId={ctx.profile.id}
      viewerIsAdmin={ctx.profile.role === 'admin'}
      viewerCanWrite={canWriteFamilyContent(ctx.profile.role)}
    />
  )
}
