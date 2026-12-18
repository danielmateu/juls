import * as React from 'react'
import { cn } from '@/lib/utils'

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'warm' | 'accent' | 'sage' | 'muted'
}

export function Badge({ className, tone = 'warm', ...props }: BadgeProps) {
  const toneClass = {
    warm: 'bg-[var(--bg-warm-tint)] text-[var(--ink-primary)] border-[var(--border-soft)]',
    accent: 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/25',
    sage: 'bg-[#6D8266]/15 text-[#4E6348] dark:text-[#A9C2A1] border-[#6D8266]/25',
    muted: 'bg-[var(--bg-surface-muted)] text-[var(--ink-secondary)] border-[var(--border-soft)]',
  }[tone]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        toneClass,
        className,
      )}
      {...props}
    />
  )
}
