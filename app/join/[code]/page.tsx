import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { getServerSession } from '@/lib/auth'
import { isDatabaseConfigured, isGoogleAuthConfigured } from '@/lib/config'
import { normalizeInviteCode } from '@/lib/family/invite-utils'
import { previewFamilyInvite } from '@/lib/family/service'
import { getServerI18n } from '@/lib/i18n/server'
import { CozyControls } from '@/components/controls/cozy-controls'
import {
  JoinFamilyClient,
  type InvitePreviewData,
} from '@/components/family/join-family-client'

export default async function JoinInvitePage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code: rawCode } = await params
  const code = normalizeInviteCode(decodeURIComponent(rawCode))
  const { messages } = await getServerI18n()
  const configured = isDatabaseConfigured()
  const googleEnabled = isGoogleAuthConfigured()

  let isAuthenticated = false
  let preview: InvitePreviewData | null = null

  if (configured) {
    const [session, invitePreview] = await Promise.all([
      getServerSession(),
      previewFamilyInvite(code),
    ])
    isAuthenticated = Boolean(session?.user)
    preview = invitePreview
  }

  return (
    <div className="paper-grain flex min-h-dvh flex-col justify-between px-4 py-6">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="font-editorial text-lg font-semibold text-[var(--ink-primary)]">
            {messages.brand.name}
          </span>
        </Link>
        <CozyControls compact />
      </header>

      <main className="mx-auto my-8 w-full max-w-md">
        <JoinFamilyClient
          code={code}
          preview={preview}
          isAuthenticated={isAuthenticated}
          supabaseConfigured={configured}
          googleEnabled={googleEnabled}
        />
      </main>

      <footer className="pb-2 text-center text-xs text-[var(--ink-muted)]">
        {messages.brand.name} · {messages.brand.tagline}
      </footer>
    </div>
  )
}
