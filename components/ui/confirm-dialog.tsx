'use client'

import { useEffect } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Button } from '@/components/ui/button'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel: string
  tone?: 'danger' | 'primary'
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, loading, onCancel])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="juls-confirm-title"
          aria-describedby="juls-confirm-desc"
          onClick={() => {
            if (!loading) onCancel()
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="cozy-card w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span
                  className={
                    tone === 'danger'
                      ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#B84A39]/12 text-[#B84A39]'
                      : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-warm-tint)] text-[var(--accent)]'
                  }
                >
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div className="space-y-1">
                  <h3
                    id="juls-confirm-title"
                    className="font-editorial text-xl font-semibold text-[var(--ink-primary)]"
                  >
                    {title}
                  </h3>
                  <p
                    id="juls-confirm-desc"
                    className="text-sm leading-relaxed text-[var(--ink-secondary)]"
                  >
                    {description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]"
                aria-label={cancelLabel}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
                {cancelLabel}
              </Button>
              <Button
                type="button"
                variant={tone === 'danger' ? 'danger' : 'primary'}
                onClick={onConfirm}
                disabled={loading}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
