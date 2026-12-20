import { redirect } from 'next/navigation'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canWriteFamilyContent } from '@/lib/family/permissions'
import { listFamilyTracks } from '@/lib/music/service'
import { FamilyMusicProvider } from '@/components/music/family-music-context'
import { PrivateShell } from '@/components/layout/private-shell'
import { Card } from '@/components/ui/card'
import { getServerI18n } from '@/lib/i18n/server'
import { interpolate } from '@/lib/i18n'

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getActiveFamilyContext()
  const { messages } = await getServerI18n()

  // Allow exploring the UI shell locally before database is connected
  if (!ctx.configured) {
    return (
      <FamilyMusicProvider
        familyName="Juls"
        initialTracks={[]}
        canWrite={true}
        viewerProfileId={null}
        viewerIsAdmin={true}
        databaseConfigured={false}
      >
        <PrivateShell family={null} profile={null} supabaseConfigured={false}>
          {children}
        </PrivateShell>
      </FamilyMusicProvider>
    )
  }

  if (!ctx.userId) {
    redirect('/login')
  }

  if (ctx.pendingProfile) {
    return (
      <PrivateShell family={null} profile={null} supabaseConfigured={true}>
        <div className="mx-auto max-w-md pt-10">
          <Card className="p-8 text-center">
            <div className="mb-3 text-4xl">🕯️</div>
            <h1 className="font-editorial text-2xl font-semibold">
              {messages.join.pendingTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {interpolate(messages.join.pendingDescription, {
                family: ctx.pendingProfile.family_name,
              })}
            </p>
          </Card>
        </div>
      </PrivateShell>
    )
  }

  if (ctx.suspendedProfile) {
    return (
      <PrivateShell family={null} profile={null} supabaseConfigured={true}>
        <div className="mx-auto max-w-md pt-10">
          <Card className="p-8 text-center">
            <div className="mb-3 text-4xl">🔒</div>
            <h1 className="font-editorial text-2xl font-semibold">
              {messages.family.suspendedTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {interpolate(messages.family.suspendedDescription, {
                family: ctx.suspendedProfile.family_name,
              })}
            </p>
          </Card>
        </div>
      </PrivateShell>
    )
  }

  const initialTracks = ctx.family ? await listFamilyTracks(ctx.family.id) : []

  return (
    <FamilyMusicProvider
      familyName={ctx.family?.name ?? 'Juls'}
      initialTracks={initialTracks}
      canWrite={canWriteFamilyContent(ctx.profile?.role)}
      viewerProfileId={ctx.profile?.id ?? null}
      viewerIsAdmin={ctx.profile?.role === 'admin'}
      databaseConfigured={true}
    >
      <PrivateShell family={ctx.family} profile={ctx.profile} supabaseConfigured={true}>
        {children}
      </PrivateShell>
    </FamilyMusicProvider>
  )
}
