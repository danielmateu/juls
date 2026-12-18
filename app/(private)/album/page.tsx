import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BookHeart, Palette, Sparkles, Users } from 'lucide-react'
import { getActiveFamilyContext } from '@/lib/family/context'
import { getServerI18n } from '@/lib/i18n/server'
import { interpolate } from '@/lib/i18n'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export default async function AlbumPage() {
  const ctx = await getActiveFamilyContext()
  const { messages } = await getServerI18n()

  if (ctx.configured && !ctx.family) {
    redirect('/onboarding')
  }

  const familyName = ctx.family?.name ?? 'Familia Mateu (Vista previa)'

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <Badge tone="accent">
            <BookHeart className="h-3.5 w-3.5" />
            {messages.brand.name}
          </Badge>
          <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)] sm:text-4xl">
            {interpolate(messages.album.welcome, { family: familyName })}
          </h1>
          {ctx.family?.subtitle && (
            <p className="font-handwriting text-2xl text-[var(--ink-secondary)]">
              {ctx.family.subtitle}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link href="/family">
            <Button>
              <Users className="h-4 w-4" />
              {messages.album.inviteCta}
            </Button>
          </Link>
          <Link href="/settings">
            <Button variant="outline">
              <Palette className="h-4 w-4" />
              {messages.album.customizeCta}
            </Button>
          </Link>
        </div>
      </section>

      <Card className="p-8 text-center sm:p-10">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-warm-tint)] text-[var(--accent)]">
          <Sparkles className="h-7 w-7" />
        </div>
        <h2 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
          {messages.album.emptyTitle}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[var(--ink-secondary)]">
          {messages.album.emptySubtitle}
        </p>

        <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/60 p-5 text-left">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
            {messages.album.roadmapTitle}
          </p>
          <ul className="space-y-2 text-sm text-[var(--ink-primary)]">
            <li>• {messages.album.roadmapItems.phase2}</li>
            <li>• {messages.album.roadmapItems.phase3}</li>
            <li>• {messages.album.roadmapItems.phase4}</li>
            <li>• {messages.album.roadmapItems.phase5}</li>
          </ul>
        </div>
      </Card>
    </div>
  )
}
