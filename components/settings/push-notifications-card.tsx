'use client'

import { useEffect, useState, useTransition } from 'react'
import { MorphIcon } from 'morphicons/react'
import { Bell as BellIcon, BellOff as BellOffIcon } from 'lucide'
import { Bell, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  removePushSubscriptionAction,
  savePushSubscriptionAction,
  updatePushPreferencesAction,
} from '@/app/actions/push'
import { useJuls } from '@/components/providers/juls-providers'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface PushNotificationsCardProps {
  vapidPublicKey: string | null
  databaseConfigured: boolean
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function PushNotificationsCard({
  vapidPublicKey,
  databaseConfigured,
}: PushNotificationsCardProps) {
  const { t } = useJuls()
  const [supported, setSupported] = useState(true)
  const [endpoint, setEndpoint] = useState<string | null>(null)
  const [onThisDay, setOnThisDay] = useState(true)
  const [capsuleUnlock, setCapsuleUnlock] = useState(true)
  const [newMemory, setNewMemory] = useState(false)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return
    }
    let active = true
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (active && sub) setEndpoint(sub.endpoint)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const browserSupportsPush =
    supported &&
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window

  const handleEnable = () => {
    if (!browserSupportsPush) {
      setSupported(false)
      toast.error(t('push.unsupported'))
      return
    }
    if (!vapidPublicKey || !databaseConfigured) {
      toast.info(t('push.notConfigured'))
      return
    }

    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') {
          toast.error(t('push.permissionDenied'))
          return
        }

        const reg = await navigator.serviceWorker.ready
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        })

        const json = sub.toJSON()
        if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
          throw new Error('Suscripción push incompleta.')
        }

        const res = await savePushSubscriptionAction({
          endpoint: json.endpoint,
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
          onThisDayEnabled: onThisDay,
          capsuleUnlockEnabled: capsuleUnlock,
          newMemoryEnabled: newMemory,
        })

        if (!res.ok) {
          toast.error(res.error)
          return
        }

        setEndpoint(json.endpoint)
        toast.success(t('push.enabledToast'))
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'No se pudieron activar los avisos.')
      }
    })
  }

  const handleDisable = () => {
    startTransition(async () => {
      try {
        const reg = await navigator.serviceWorker.ready
        const sub = await reg.pushManager.getSubscription()
        const ep = sub?.endpoint ?? endpoint
        if (sub) await sub.unsubscribe()
        if (ep && databaseConfigured) {
          await removePushSubscriptionAction(ep)
        }
        setEndpoint(null)
        toast.success(t('push.disabledToast'))
      } catch {
        toast.error('No se pudieron desactivar los avisos.')
      }
    })
  }

  const handleTogglePref = (
    next: { onThisDayEnabled: boolean; capsuleUnlockEnabled: boolean; newMemoryEnabled: boolean },
  ) => {
    setOnThisDay(next.onThisDayEnabled)
    setCapsuleUnlock(next.capsuleUnlockEnabled)
    setNewMemory(next.newMemoryEnabled)

    if (!endpoint || !databaseConfigured) return
    startTransition(async () => {
      const res = await updatePushPreferencesAction({
        endpoint,
        ...next,
      })
      if (!res.ok) toast.error(res.error)
    })
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[var(--accent)]" />
            {t('push.title')}
          </CardTitle>
          <CardDescription>{t('push.subtitle')}</CardDescription>
        </CardHeader>
        {endpoint && <Badge tone="sage">{t('push.enabledBadge')}</Badge>}
      </div>

      {!vapidPublicKey && (
        <p className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-muted)]/45 p-3 text-xs text-[var(--ink-secondary)]">
          {t('push.notConfigured')}
        </p>
      )}

      <div className="space-y-2.5 text-sm">
        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={onThisDay}
            onChange={(e) =>
              handleTogglePref({
                onThisDayEnabled: e.target.checked,
                capsuleUnlockEnabled: capsuleUnlock,
                newMemoryEnabled: newMemory,
              })
            }
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>{t('push.onThisDayLabel')}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={capsuleUnlock}
            onChange={(e) =>
              handleTogglePref({
                onThisDayEnabled: onThisDay,
                capsuleUnlockEnabled: e.target.checked,
                newMemoryEnabled: newMemory,
              })
            }
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>{t('push.capsuleUnlockLabel')}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={newMemory}
            onChange={(e) =>
              handleTogglePref({
                onThisDayEnabled: onThisDay,
                capsuleUnlockEnabled: capsuleUnlock,
                newMemoryEnabled: e.target.checked,
              })
            }
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>{t('push.newMemoryLabel')}</span>
        </label>
      </div>

      <div>
        <Button
          type="button"
          variant={endpoint ? 'outline' : 'secondary'}
          onClick={endpoint ? handleDisable : handleEnable}
          disabled={isPending}
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <MorphIcon
              icon={endpoint ? BellOffIcon : BellIcon}
              size={16}
              spring="smooth"
              reducedMotion="user"
              className={endpoint ? undefined : 'text-[var(--accent)]'}
            />
          )}
          {endpoint ? t('push.disableButton') : t('push.enableButton')}
        </Button>
      </div>
    </Card>
  )
}
