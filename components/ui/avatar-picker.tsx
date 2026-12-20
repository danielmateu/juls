'use client'

import { Shuffle } from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import {
  AVATAR_PRESET_SEEDS,
  AVATAR_STYLES,
  buildAvatarToken,
  generateRandomAvatarSeed,
  getIllustratedAvatarDataUri,
  parseAvatarToken,
  type AvatarStyleId,
} from '@/lib/family/avatars'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

interface AvatarPickerProps {
  value: string
  fallbackName?: string
  onChange: (nextToken: string) => void
  compact?: boolean
}

export function AvatarPicker({ value, fallbackName, onChange, compact = false }: AvatarPickerProps) {
  const { t } = useJuls()
  const current = parseAvatarToken(value, fallbackName)

  const handleStyleChange = (nextStyle: AvatarStyleId) => {
    onChange(buildAvatarToken(nextStyle, current.seed))
  }

  const handleRandomize = () => {
    onChange(buildAvatarToken(current.style, generateRandomAvatarSeed()))
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          value={current.style}
          onValueChange={(val) => handleStyleChange(val as AvatarStyleId)}
        >
          <TabsList className="h-9 flex-wrap">
            {AVATAR_STYLES.map((style) => (
              <TabsTrigger key={style} value={style} className="px-2.5 text-[11px]">
                {t(`avatars.styles.${style}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <Button type="button" size="sm" variant="outline" onClick={handleRandomize}>
          <Shuffle className="h-3.5 w-3.5 text-[var(--accent)]" />
          {t('avatars.randomize')}
        </Button>
      </div>

      <div className={cn('grid gap-2', compact ? 'grid-cols-4 sm:grid-cols-8' : 'grid-cols-4 sm:grid-cols-8')}>
        {AVATAR_PRESET_SEEDS.map((seed) => {
          const token = buildAvatarToken(current.style, seed)
          const selected = value === token
          const uri = getIllustratedAvatarDataUri(token)
          return (
            <button
              key={token}
              type="button"
              onClick={() => onChange(token)}
              aria-label={`${t(`avatars.styles.${current.style}`)} ${seed}`}
              aria-pressed={selected}
              className={cn(
                'group relative aspect-square cursor-pointer overflow-hidden rounded-xl border bg-[var(--bg-surface)] transition-all hover:scale-105',
                selected
                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/35'
                  : 'border-[var(--border-soft)] hover:border-[var(--accent)]/60',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={uri} alt={seed} className="h-full w-full object-cover" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
