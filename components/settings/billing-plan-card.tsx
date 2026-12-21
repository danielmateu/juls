'use client'

import { useState } from 'react'
import { Check, CreditCard, Loader2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useJuls } from '@/components/providers/juls-providers'
import type { FamilyAiQuotaStatus } from '@/lib/billing/ai-quota'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface BillingPlanCardProps {
  quota: FamilyAiQuotaStatus | null
  stripeConfigured: boolean
  hasYearlyPrice: boolean
  isAdmin: boolean
}

export function BillingPlanCard({
  quota,
  stripeConfigured,
  hasYearlyPrice,
  isAdmin,
}: BillingPlanCardProps) {
  const { t } = useJuls()
  const [loadingAction, setLoadingAction] = useState<'monthly' | 'yearly' | 'portal' | null>(null)

  if (!quota) return null

  const isPlus = quota.planTier === 'plus'
  const progressPct = quota.limit > 0 ? Math.min(100, Math.round((quota.used / quota.limit) * 100)) : 0

  const startCheckout = async (interval: 'monthly' | 'yearly') => {
    setLoadingAction(interval)
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interval }),
      })
      const data = (await res.json()) as { url?: string; error?: string }
      if (!res.ok || !data.url) {
        toast.error(data.error || t('billing.checkoutError'))
        setLoadingAction(null)
        return
      }
      window.location.href = data.url
    } catch {
      toast.error(t('billing.checkoutError'))
      setLoadingAction(null)
    }
  }

  const openPortal = async () => {
    setLoadingAction('portal')
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' })
      const data = (await res.json()) as { url?: string; error?: string }
      if (!res.ok || !data.url) {
        toast.error(data.error || t('billing.portalError'))
        setLoadingAction(null)
        return
      }
      window.location.href = data.url
    } catch {
      toast.error(t('billing.portalError'))
      setLoadingAction(null)
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--accent)]" />
            {t('billing.title')}
          </CardTitle>
          <CardDescription>{t('billing.subtitle')}</CardDescription>
        </CardHeader>
        <Badge tone={isPlus ? 'accent' : 'muted'}>
          {isPlus
            ? quota.isComplimentaryPlus
              ? t('billing.plusComplimentaryBadge')
              : t('billing.plusBadge')
            : t('billing.freeBadge')}
        </Badge>
      </div>

      {/* Monthly AI usage meter */}
      <div className="space-y-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/55 p-3.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[var(--ink-primary)]">{t('billing.usageLabel')}</span>
          <span className="font-semibold tabular-nums text-[var(--accent)]">
            {t('billing.usageCount', { used: quota.used, limit: quota.limit })}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-soft)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <p className="text-[11px] text-[var(--ink-muted)]">{t('billing.usageResetHint')}</p>
      </div>

      {/* Plus perks */}
      <ul className="grid gap-1.5 text-xs text-[var(--ink-secondary)] sm:grid-cols-2">
        {(['perk1', 'perk2', 'perk3', 'perk4'] as const).map((key) => (
          <li key={key} className="flex items-center gap-2">
            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--sage)]" />
            <span>{t(`billing.${key}`)}</span>
          </li>
        ))}
      </ul>

      {/* Actions */}
      {!stripeConfigured ? (
        <p className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-warm-tint)]/50 px-3.5 py-2.5 text-xs text-[var(--ink-secondary)]">
          {t('billing.notConfiguredHint')}
        </p>
      ) : !isAdmin ? (
        <p className="text-xs text-[var(--ink-muted)]">{t('billing.adminOnlyHint')}</p>
      ) : isPlus ? (
        quota.hasStripeCustomer && (
          <Button
            type="button"
            variant="secondary"
            disabled={loadingAction !== null}
            onClick={() => void openPortal()}
          >
            {loadingAction === 'portal' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CreditCard className="h-4 w-4" />
            )}
            {t('billing.manageButton')}
          </Button>
        )
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            disabled={loadingAction !== null}
            onClick={() => void startCheckout('monthly')}
          >
            {loadingAction === 'monthly' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {t('billing.upgradeMonthly')}
          </Button>
          {hasYearlyPrice && (
            <Button
              type="button"
              variant="secondary"
              disabled={loadingAction !== null}
              onClick={() => void startCheckout('yearly')}
            >
              {loadingAction === 'yearly' && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('billing.upgradeYearly')}
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}
