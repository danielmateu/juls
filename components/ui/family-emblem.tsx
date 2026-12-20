'use client'

import { MorphIcon } from 'morphicons/react'
import {
  BookHeart as BookHeartIcon,
  Coffee as CoffeeIcon,
  Flower2 as Flower2Icon,
  Heart as HeartIcon,
  Home as HomeIcon,
  Moon as MoonIcon,
  Mountain as MountainIcon,
  PawPrint as PawPrintIcon,
  Sparkles as SparklesIcon,
  Sprout as SproutIcon,
  Sun as SunIcon,
  Waves as WavesIcon,
} from 'lucide'

export const FAMILY_EMBLEM_IDS = [
  'icon:home',
  'icon:sprout',
  'icon:heart',
  'icon:sun',
  'icon:flower',
  'icon:moon',
  'icon:coffee',
  'icon:sparkles',
  'icon:paw',
  'icon:waves',
  'icon:mountain',
  'icon:book',
] as const

export type FamilyEmblemId = (typeof FAMILY_EMBLEM_IDS)[number]

const EMBLEM_ICON_MAP = {
  'icon:home': HomeIcon,
  'icon:sprout': SproutIcon,
  'icon:heart': HeartIcon,
  'icon:sun': SunIcon,
  'icon:flower': Flower2Icon,
  'icon:moon': MoonIcon,
  'icon:coffee': CoffeeIcon,
  'icon:sparkles': SparklesIcon,
  'icon:paw': PawPrintIcon,
  'icon:waves': WavesIcon,
  'icon:mountain': MountainIcon,
  'icon:book': BookHeartIcon,
} as const

const LEGACY_EMOJI_TO_EMBLEM: Record<string, FamilyEmblemId> = {
  '🏡': 'icon:home',
  '🌿': 'icon:sprout',
  '💛': 'icon:heart',
  '🌻': 'icon:sun',
  '🧸': 'icon:flower',
  '🌙': 'icon:moon',
  '☕': 'icon:coffee',
  '✨': 'icon:sparkles',
  '🐾': 'icon:paw',
  '🌊': 'icon:waves',
  '🏔️': 'icon:mountain',
  '🍊': 'icon:book',
}

export function resolveFamilyEmblemId(raw: string | null | undefined): FamilyEmblemId {
  const value = raw?.trim() ?? ''
  if (value in EMBLEM_ICON_MAP) {
    return value as FamilyEmblemId
  }
  if (value in LEGACY_EMOJI_TO_EMBLEM) {
    return LEGACY_EMOJI_TO_EMBLEM[value]
  }
  return 'icon:home'
}

export function FamilyEmblemIcon({
  value,
  size = 18,
  className,
}: {
  value: string | null | undefined
  size?: number
  className?: string
}) {
  const id = resolveFamilyEmblemId(value)
  return (
    <MorphIcon
      icon={EMBLEM_ICON_MAP[id]}
      size={size}
      spring="snappy"
      reducedMotion="user"
      strokeWidth={1.9}
      className={className}
    />
  )
}
