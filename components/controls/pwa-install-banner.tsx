'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { Button } from '@/components/ui/button'

const DISMISS_KEY = 'juls-pwa-install-dismissed'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const emptySubscribe = () => () => {}

function detectIsStandalone(): boolean {
  if (typeof window === 'undefined') return true
  const mediaStandalone = window.matchMedia?.('(display-mode: standalone)').matches
  const iosStandalone = Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return Boolean(mediaStandalone || iosStandalone)
}

function detectIsIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const isIos = /iPhone|iPad|iPod/i.test(ua)
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
  return isIos && isSafari
}

function readDismissedFromStorage(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

export function PwaInstallBanner() {
  const { t } = useJuls()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )
  const persistedDismissed = useSyncExternalStore(
    emptySubscribe,
    readDismissedFromStorage,
    () => true,
  )

  const [dismissed, setDismissed] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [iosGuideOpen, setIosGuideOpen] = useState(false)

  useEffect(() => {
    if (persistedDismissed) return

    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }

    const onAppInstalled = () => {
      setDeferredPrompt(null)
      setDismissed(true)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [persistedDismissed])

  if (!mounted || persistedDismissed || dismissed) return null

  const isStandalone = detectIsStandalone()
  if (isStandalone) return null

  const isIosSafari = detectIsIosSafari()
  const canShow = Boolean(deferredPrompt || isIosSafari)
  if (!canShow) return null

  const handleDismiss = () => {
    setDismissed(true)
    try {
      window.localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Ignore
    }
  }

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    setDeferredPrompt(null)
    if (choice.outcome === 'accepted') {
      handleDismiss()
    }
  }

  return (
    <div className="no-print mb-5">
      <div className="cozy-card border-[var(--accent)]/30 bg-[var(--bg-warm-tint)]/75 p-3.5 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent)]">
              <Smartphone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {t('pwa.installTitle')}
              </p>
              <p className="truncate text-xs text-[var(--ink-secondary)]">
                {t('pwa.installSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {deferredPrompt ? (
              <Button type="button" size="sm" onClick={() => void handleNativeInstall()}>
                <Download className="h-3.5 w-3.5" />
                {t('pwa.installCta')}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setIosGuideOpen((prev) => !prev)}
                aria-expanded={iosGuideOpen}
              >
                {t('pwa.howToInstall')}
              </Button>
            )}

            <button
              type="button"
              onClick={handleDismiss}
              aria-label={t('common.close')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isIosSafari && iosGuideOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <ol className="mt-3 space-y-2 border-t border-[var(--border-soft)] pt-3 text-xs text-[var(--ink-secondary)]">
                <li className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[11px] font-bold text-[var(--accent)]">
                    1
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    {t('pwa.iosStep1')}
                    <Share className="inline h-3.5 w-3.5 text-[var(--accent)]" />
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[11px] font-bold text-[var(--accent)]">
                    2
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    {t('pwa.iosStep2')}
                    <PlusSquare className="inline h-3.5 w-3.5 text-[var(--accent)]" />
                  </span>
                </li>
              </ol>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
