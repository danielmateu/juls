'use client'

import * as React from 'react'
import { DayPicker, type DayPickerProps } from 'react-day-picker'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

export type CalendarProps = DayPickerProps

export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn('p-1 select-none', className)}
      classNames={{
        root: 'w-fit',
        months: 'relative flex flex-col gap-3',
        month: 'space-y-3',
        month_caption: 'relative flex h-8 items-center justify-center px-9',
        caption_label:
          'inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold capitalize text-[var(--ink-primary)]',
        dropdowns: 'flex items-center justify-center gap-1.5',
        dropdown_root:
          'relative inline-flex h-8 items-center rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/70 px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/25',
        dropdown:
          'absolute inset-0 z-10 h-full w-full cursor-pointer appearance-none bg-[var(--bg-surface)] text-[var(--ink-primary)] opacity-0 focus:outline-none',
        months_dropdown: 'capitalize',
        years_dropdown: 'tabular-nums',
        nav: 'pointer-events-none absolute inset-x-0 top-0.5 z-10 flex items-center justify-between px-0.5',
        button_previous:
          'pointer-events-auto inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
        button_next:
          'pointer-events-auto inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]',
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday:
          'w-9 pb-1 text-center text-[11px] font-semibold uppercase text-[var(--ink-muted)]',
        weeks: 'space-y-1',
        week: 'flex w-full',
        day: 'relative h-9 w-9 p-0 text-center text-sm',
        day_button:
          'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-sm font-normal text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-warm-tint)] hover:text-[var(--ink-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40',
        selected:
          '[&>button]:bg-[var(--accent)] [&>button]:font-semibold [&>button]:text-[var(--accent-foreground)] [&>button]:hover:bg-[var(--accent)] [&>button]:hover:text-[var(--accent-foreground)]',
        today:
          '[&>button]:border [&>button]:border-[var(--accent)]/60 [&>button]:font-semibold',
        outside: '[&>button]:text-[var(--ink-muted)] [&>button]:opacity-50',
        disabled:
          '[&>button]:pointer-events-none [&>button]:text-[var(--ink-muted)] [&>button]:opacity-30',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) => {
          if (orientation === 'left') return <ChevronLeft className="h-4 w-4" />
          if (orientation === 'right') return <ChevronRight className="h-4 w-4" />
          if (orientation === 'up') return <ChevronUp className="h-3.5 w-3.5" />
          return <ChevronDown className="h-3.5 w-3.5" />
        },
      }}
      {...props}
    />
  )
}
