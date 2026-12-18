'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Heart, ShieldCheck, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { acceptFamilyInviteAction } from '@/app/actions/family'
import { useJuls } from '@/components/providers/juls-providers'
import { PasswordlessAuthForm } from '@/components/auth/passwordless-auth-form'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

const COZY_EMOJIS = ['🌼', '🌿', '🌻', '☕', '🏡', '🧸', '🌙', '🍊']

export interface InvitePreviewData {
  family_name: string | null
  family_subtitle: string | null
  target_profile_name: string | null
  require_approval: boolean
  is_valid: boolean
  reason: string
}

interface JoinFamilyClientProps {
  code: string
  preview: InvitePreviewData | null
  isAuthenticated: boolean
  supabaseConfigured: boolean
}

export function JoinFamilyClient({
  code,
  preview,
  isAuthenticated,
  supabaseConfigured,
}: JoinFamilyClientProps) {
  const { t } = useJuls()
  const router = useRouter()
  const [displayName, setDisplayName] = useState(preview?.target_profile_name ?? '')
  const [relationship, setRelationship] = useState('')
  const [emoji, setEmoji] = useState('🌼')
  const [pendingApproval, setPendingApproval] = useState(false)
  const [isPending, startTransition] = useTransition()

  if (!supabaseConfigured) {
    return (
      <Card className="p-7 text-center">
        <Sparkles className="mx-auto mb-3 h-8 w-8 text-[var(--accent)]" />
        <h1 className="font-editorial text-2xl font-semibold">{t('join.title')}</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          {t('auth.supabaseMissingDesc')}
        </p>
        <div className="mt-4 inline-block rounded-xl bg-[var(--bg-surface-muted)] px-4 py-2 font-mono text-sm font-semibold tracking-widest">
          {code}
        </div>
      </Card>
    )
  }

  if (!preview || !preview.is_valid) {
    const reasonKey = preview?.reason ?? 'not_found'
    const reasonText =
      t(`join.invalidReasons.${reasonKey}`) !== `join.invalidReasons.${reasonKey}`
        ? t(`join.invalidReasons.${reasonKey}`)
        : t('join.invalidReasons.not_found')

    return (
      <Card className="p-7 text-center">
        <h1 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
          {t('join.invalidTitle')}
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">{reasonText}</p>
      </Card>
    )
  }

  if (pendingApproval) {
    return (
      <Card className="p-7 text-center">
        <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-[var(--sage)]" />
        <h1 className="font-editorial text-2xl font-semibold">{t('join.pendingTitle')}</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          {t('join.pendingDescription', { family: preview.family_name ?? 'Juls' })}
        </p>
      </Card>
    )
  }

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const res = await acceptFamilyInviteAction({
        code,
        displayName,
        relationshipLabel: relationship,
        avatarEmoji: emoji,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      if (res.status === 'pending_approval') {
        setPendingApproval(true)
        return
      }
      router.push('/album')
      router.refresh()
    })
  }

  return (
    <Card className="p-7 sm:p-8">
      <div className="mb-6 text-center">
        <Badge tone="accent" className="mb-3">
          <Heart className="h-3 w-3" />
          {t('join.invitedTo')}
        </Badge>
        <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
          {preview.family_name}
        </h1>
        {preview.family_subtitle && (
          <p className="mt-1 font-handwriting text-xl text-[var(--ink-secondary)]">
            {preview.family_subtitle}
          </p>
        )}
      </div>

      {preview.target_profile_name && (
        <div className="mb-5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/70 p-3.5 text-sm text-[var(--ink-primary)]">
          {t('join.claimingNotice', { name: preview.target_profile_name })}
        </div>
      )}

      {preview.require_approval && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)] p-3.5 text-xs text-[var(--ink-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sage)]" />
          <span>{t('join.approvalNotice')}</span>
        </div>
      )}

      {!isAuthenticated ? (
        <div className="space-y-4">
          <p className="text-center text-sm font-medium text-[var(--ink-primary)]">
            {t('join.stepLogin')}
          </p>
          <PasswordlessAuthForm
            nextPath={`/join/${encodeURIComponent(code)}`}
            databaseConfigured={supabaseConfigured}
          />
        </div>
      ) : (
        <form onSubmit={handleJoin} className="space-y-4">
          <p className="text-center text-sm font-medium text-[var(--ink-primary)]">
            {t('join.stepProfile')}
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="join-name">{t('join.displayNameLabel')}</Label>
            <Input
              id="join-name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t('join.displayNamePlaceholder')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="join-relation">{t('join.relationshipLabel')}</Label>
            <Input
              id="join-relation"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder={t('join.relationshipPlaceholder')}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{t('join.emojiLabel')}</Label>
            <div className="flex flex-wrap gap-2">
              {COZY_EMOJIS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setEmoji(item)}
                  className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border text-lg transition-all ${
                    emoji === item
                      ? 'scale-105 border-[var(--accent)] bg-[var(--accent)]/15'
                      : 'border-[var(--border-soft)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? t('join.joining') : t('join.joinButton')}
          </Button>
        </form>
      )}
    </Card>
  )
}
