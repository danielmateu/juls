import { NextResponse } from 'next/server'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canAccessSection } from '@/lib/family/permissions'
import { listFamilyMessages } from '@/lib/chat/service'

export async function GET(request: Request) {
  const ctx = await getActiveFamilyContext()
  if (!ctx.configured || !ctx.family || !ctx.profile) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!canAccessSection(ctx.profile, 'chat')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const after = searchParams.get('after')
  const messages = await listFamilyMessages(ctx.family.id, {
    limit: 80,
    afterIso: after,
  })

  return NextResponse.json({ messages })
}
