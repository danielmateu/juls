'use client'

import { useState, useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Copy, Share2, Smartphone } from 'lucide-react'
import { toast } from 'sonner'
import { useJuls } from '@/components/providers/juls-providers'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

const emptySubscribe = () => () => {}

interface ShareAppButtonProps {
  mode?: 'button' | 'menu-item'
  variant?: 'outline' | 'secondary' | 'ghost' | 'primary'
  size?: 'sm' | 'md' | 'lg'
  className?: string
  align?: 'start' | 'center' | 'end'
}

export function ShareAppButton({
  mode = 'button',
  variant = 'outline',
  size = 'md',
  className,
  align = 'end',
}: ShareAppButtonProps) {
  const { t } = useJuls()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const canNativeShare = useSyncExternalStore(
    emptySubscribe,
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    () => false,
  )

  const getShareUrl = () => {
    const fallbackOrigin = 'https://juls-pi.vercel.app'
    let origin = fallbackOrigin

    if (typeof window !== 'undefined' && window.location?.origin) {
      const currentOrigin = window.location.origin
      const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(currentOrigin)
      if (!isLocal) {
        origin = currentOrigin
      }
    }

    return `${origin.replace(/\/+$/, '')}/?ref=share`
  }

  const shareUrl = getShareUrl()
  const shareTitle = t('share.title')
  const shareText = t('share.message')

  const links = [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
      dotColor: '#25D366',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
      dotColor: '#229ED9',
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      dotColor: '#1877F2',
    },
    {
      id: 'x',
      label: 'X',
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
      dotColor: 'var(--ink-primary)',
    },
  ]

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      toast.success(t('share.copiedToast'))
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error(t('share.copyError'))
    }
  }

  const handleNativeShare = async () => {
    if (!canNativeShare) return
    try {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl,
      })
      setOpen(false)
    } catch {
      // User dismissed native share sheet
    }
  }

  const shareContent = (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-1.5">
        {links.map((item) => (
          <a
            key={item.id}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/50 px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-warm-tint)]"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.dotColor }}
              aria-hidden="true"
            />
            <span className="truncate">{item.label}</span>
          </a>
        ))}
      </div>

      <div className="space-y-1.5 border-t border-[var(--border-soft)] pt-2">
        <button
          type="button"
          onClick={handleCopy}
          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-muted)]"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[var(--sage)]" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
          )}
          <span>{copied ? t('common.copied') : t('share.copyLink')}</span>
        </button>

        {canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-95"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>{t('share.nativeShare')}</span>
          </button>
        )}
      </div>
    </div>
  )

  if (mode === 'menu-item') {
    return (
      <div className={cn('space-y-1.5', className)}>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className={cn(
            'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
            open
              ? 'bg-[var(--accent)]/12 text-[var(--accent)]'
              : 'text-[var(--ink-primary)] hover:bg-[var(--bg-surface-muted)]',
          )}
        >
          <span className="inline-flex items-center gap-2.5">
            <Share2 className="h-4 w-4 text-[var(--accent)]" />
            <span>{t('share.button')}</span>
          </span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200',
              open && 'rotate-180 text-[var(--accent)]',
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)]/80 p-2.5">
                {shareContent}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant={variant} size={size} className={className}>
          <Share2 className="h-4 w-4" />
          <span>{t('share.button')}</span>
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        sideOffset={8}
        collisionPadding={12}
        className="w-64 space-y-2.5 p-3.5"
      >
        <div className="space-y-0.5">
          <p className="font-editorial text-sm font-semibold text-[var(--ink-primary)]">
            {t('share.popoverTitle')}
          </p>
          <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
            {t('share.popoverSubtitle')}
          </p>
        </div>

        {shareContent}
      </PopoverContent>
    </Popover>
  )
}
