import Link from 'next/link'
import { ArrowLeft, Download, Lock, ShieldCheck, Users } from 'lucide-react'
import { getServerI18n } from '@/lib/i18n/server'
import { CozyControls } from '@/components/controls/cozy-controls'
import { Card } from '@/components/ui/card'

export const metadata = {
  title: 'Privacidad y Términos',
}

export default async function PrivacyPage() {
  const { messages } = await getServerI18n()
  const p = messages.privacy

  const sections = [
    {
      icon: Lock,
      title: p.sections.privateTitle,
      body: p.sections.privateBody,
    },
    {
      icon: Users,
      title: p.sections.dataTitle,
      body: p.sections.dataBody,
    },
    {
      icon: Download,
      title: p.sections.ownershipTitle,
      body: p.sections.ownershipBody,
    },
    {
      icon: ShieldCheck,
      title: p.sections.termsTitle,
      body: p.sections.termsBody,
    },
  ]

  return (
    <div className="paper-grain min-h-dvh px-4 py-6 sm:px-6">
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
        <CozyControls menu className="sm:hidden" />
        <CozyControls compact className="hidden sm:flex" />
      </header>

      <main className="mx-auto my-8 w-full max-w-3xl space-y-6 pb-12">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            {p.eyebrow}
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
            {p.title}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            {p.subtitle}
          </p>
        </div>

        <div className="space-y-4">
          {sections.map(({ icon: Icon, title, body }) => (
            <Card key={title} className="flex items-start gap-4 p-5 sm:p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-warm-tint)] text-[var(--accent)]">
                <Icon className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-editorial text-lg font-semibold text-[var(--ink-primary)]">
                  {title}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{body}</p>
              </div>
            </Card>
          ))}
        </div>

        <p className="text-center text-xs text-[var(--ink-muted)]">
          {messages.brand.name} · {messages.brand.tagline}
        </p>
      </main>
    </div>
  )
}
