'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { ca, enUS, es } from 'date-fns/locale'
import { Calendar as CalendarIcon, X } from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

const DATE_FNS_LOCALES = { es, ca, en: enUS } as const

function parseIsoLocalDate(iso: string | null | undefined): Date | undefined {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return undefined
  return new Date(y, m - 1, d)
}

function toIsoLocalDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

interface DatePickerProps {
  id?: string
  value: string
  onChange: (nextIso: string) => void
  placeholder?: string
  minDate?: string
  maxDate?: string
  clearable?: boolean
  disabled?: boolean
  className?: string
  align?: 'start' | 'center' | 'end'
}

/**
 * Cozy shadcn DatePicker (Radix Popover + React DayPicker) localized in ES / CA / EN.
 */
export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'dd/mm/aaaa',
  minDate,
  maxDate,
  clearable = false,
  disabled = false,
  className,
  align = 'start',
}: DatePickerProps) {
  const { locale } = useJuls()
  const [open, setOpen] = useState(false)

  const selectedDate = parseIsoLocalDate(value)
  const minParsed = parseIsoLocalDate(minDate)
  const maxParsed = parseIsoLocalDate(maxDate)
  const dateFnsLocale = DATE_FNS_LOCALES[locale] ?? es

  const displayLabel = selectedDate
    ? format(selectedDate, 'd MMM yyyy', { locale: dateFnsLocale })
    : placeholder

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn('relative flex items-center', className)}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            className={cn(
              'flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-left text-sm transition-colors hover:border-[var(--accent)]/60 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:opacity-50',
              selectedDate ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-muted)]',
              clearable && selectedDate ? 'pr-9' : '',
            )}
          >
            <span className="truncate capitalize">{displayLabel}</span>
            <CalendarIcon className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
          </button>
        </PopoverTrigger>

        {clearable && selectedDate && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onChange('')
            }}
            aria-label="Limpiar fecha"
            className="absolute right-9 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <PopoverContent align={align} className="w-auto p-3">
        <Calendar
          mode="single"
          locale={dateFnsLocale}
          selected={selectedDate}
          defaultMonth={selectedDate ?? minParsed ?? new Date()}
          captionLayout="dropdown"
          startMonth={new Date(1900, 0)}
          endMonth={new Date(2060, 11)}
          disabled={[
            ...(minParsed ? [{ before: minParsed }] : []),
            ...(maxParsed ? [{ after: maxParsed }] : []),
          ]}
          onSelect={(day) => {
            if (!day) return
            onChange(toIsoLocalDate(day))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
