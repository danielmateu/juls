import Link from 'next/link'
import { ArrowLeft, HeartHandshake } from 'lucide-react'
import { isDatabaseConfigured, isGoogleAuthConfigured } from '@/lib/config'
import { getServerI18n } from '@/lib/i18n/server'
import { CozyControls } from '@/components/controls/cozy-controls'
import { PasswordlessAuthForm } from '@/components/auth/passwordless-auth-form'
import { Card } from '@/components/ui/card'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { messages } = await getServerI18n()
  const params = await searchParams
  const nextPath = params.next || '/album'
  const configured = isDatabaseConfigured()
  const googleEnabled = isGoogleAuthConfigured()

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
        <Card className="p-7 sm:p-8">
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-warm-tint)] text-[var(--accent)]">
              <HeartHandshake className="h-6 w-6" />
            </div>
            <h1 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
              {messages.auth.title}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              {messages.auth.subtitle}
            </p>
          </div>

          <PasswordlessAuthForm
            nextPath={nextPath}
            databaseConfigured={configured}
            googleEnabled={googleEnabled}
          />
        </Card>
      </main>

      <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pb-2 text-center text-xs text-[var(--ink-muted)]">
        <span>
          {messages.brand.name} · {messages.brand.tagline}
        </span>
        <span aria-hidden="true">·</span>
        <Link
          href="/privacy"
          className="font-medium text-[var(--ink-secondary)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
        >
          {messages.privacy.linkLabel}
        </Link>
      </footer>
    </div>
  )
}
