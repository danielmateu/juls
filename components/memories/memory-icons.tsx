'use client'

import { MorphIcon } from 'morphicons/react'
import {
  Award as AwardIcon,
  Cake as CakeIcon,
  Coffee as CoffeeIcon,
  Droplet as DropletIcon,
  Droplets as DropletsIcon,
  HandHeart as HandHeartIcon,
  Heart as HeartIcon,
  HeartHandshake as HeartHandshakeIcon,
  HeartPulse as HeartPulseIcon,
  Home as HomeIcon,
  Hourglass as HourglassIcon,
  Laugh as LaughIcon,
  PartyPopper as PartyPopperIcon,
  Smile as SmileIcon,
  Sparkle as SparkleIcon,
  Sparkles as SparklesIcon,
  Star as StarIcon,
  Sun as SunIcon,
  SunMedium as SunMediumIcon,
  Sunset as SunsetIcon,
} from 'lucide'
import type { MemoryMood, MemoryReactionKind } from '@/lib/memories/date-utils'
import { cn } from '@/lib/utils'

const MOOD_ICON_MAP = {
  warm: { idle: SunMediumIcon, active: SunIcon, color: 'text-[#C46D4E]' },
  funny: { idle: SmileIcon, active: LaughIcon, color: 'text-[#C59133]' },
  proud: { idle: StarIcon, active: AwardIcon, color: 'text-[#B6822A]' },
  nostalgic: { idle: SunsetIcon, active: HourglassIcon, color: 'text-[#7F5269]' },
  everyday: { idle: CoffeeIcon, active: HomeIcon, color: 'text-[#5E7B63]' },
  celebration: { idle: CakeIcon, active: PartyPopperIcon, color: 'text-[#C46D4E]' },
} as const

const REACTION_ICON_MAP = {
  heart: { idle: HeartIcon, active: HeartPulseIcon, activeColor: 'text-[#C46D4E]' },
  tears: { idle: DropletIcon, active: DropletsIcon, activeColor: 'text-[#566B7F]' },
  laugh: { idle: SmileIcon, active: LaughIcon, activeColor: 'text-[#C59133]' },
  sparkle: { idle: SparkleIcon, active: SparklesIcon, activeColor: 'text-[#B6822A]' },
  hug: { idle: HandHeartIcon, active: HeartHandshakeIcon, activeColor: 'text-[#5E7B63]' },
} as const

export function MemoryMoodIcon({
  mood,
  active = true,
  size = 15,
  className,
}: {
  mood: MemoryMood
  active?: boolean
  size?: number
  className?: string
}) {
  const cfg = MOOD_ICON_MAP[mood] ?? MOOD_ICON_MAP.warm
  return (
    <MorphIcon
      icon={active ? cfg.active : cfg.idle}
      size={size}
      spring="snappy"
      reducedMotion="user"
      strokeWidth={active ? 2.1 : 1.8}
      className={cn(active ? cfg.color : 'text-[var(--ink-muted)]', className)}
    />
  )
}

export function MemoryReactionIcon({
  kind,
  active = false,
  size = 16,
  className,
}: {
  kind: MemoryReactionKind
  active?: boolean
  size?: number
  className?: string
}) {
  const cfg = REACTION_ICON_MAP[kind] ?? REACTION_ICON_MAP.heart
  return (
    <MorphIcon
      icon={active ? cfg.active : cfg.idle}
      size={size}
      spring="bouncy"
      reducedMotion="user"
      strokeWidth={active ? 2.2 : 1.8}
      className={cn(active ? cfg.activeColor : 'text-[var(--ink-secondary)]', className)}
    />
  )
}
