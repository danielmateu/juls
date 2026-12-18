'use client'

import { useSyncExternalStore } from 'react'
import { useJuls } from '@/components/providers/juls-providers'
import { resolveEffectiveSeason, type SeasonMode } from '@/lib/theme'

const emptySubscribe = () => () => {}

interface ParticleSpec {
  left: string
  top?: string
  duration: string
  delay: string
  sway: string
  rot: string
  size: string
  opacity: number
}

// Deterministic seeds for zero hydration mismatch & organic distribution
const PARTICLES: ParticleSpec[] = [
  { left: '6%', top: '18%', duration: '15s', delay: '-2s', sway: '22px', rot: '160deg', size: '14px', opacity: 0.45 },
  { left: '14%', top: '62%', duration: '18s', delay: '-9s', sway: '-26px', rot: '-140deg', size: '12px', opacity: 0.35 },
  { left: '24%', top: '34%', duration: '13s', delay: '-5s', sway: '18px', rot: '210deg', size: '16px', opacity: 0.42 },
  { left: '35%', top: '74%', duration: '19s', delay: '-11s', sway: '-20px', rot: '-180deg', size: '11px', opacity: 0.34 },
  { left: '47%', top: '22%', duration: '16s', delay: '-3s', sway: '28px', rot: '130deg', size: '15px', opacity: 0.4 },
  { left: '58%', top: '55%', duration: '14s', delay: '-7s', sway: '-24px', rot: '-160deg', size: '13px', opacity: 0.38 },
  { left: '69%', top: '28%', duration: '20s', delay: '-13s', sway: '20px', rot: '190deg', size: '12px', opacity: 0.36 },
  { left: '79%', top: '68%', duration: '15s', delay: '-4s', sway: '-28px', rot: '-120deg', size: '16px', opacity: 0.42 },
  { left: '88%', top: '40%', duration: '17s', delay: '-10s', sway: '16px', rot: '150deg', size: '13px', opacity: 0.38 },
  { left: '94%', top: '16%', duration: '14s', delay: '-6s', sway: '-18px', rot: '-200deg', size: '11px', opacity: 0.34 },
  { left: '29%', top: '48%', duration: '21s', delay: '-15s', sway: '24px', rot: '170deg', size: '12px', opacity: 0.32 },
  { left: '63%', top: '80%', duration: '16s', delay: '-8s', sway: '-19px', rot: '-150deg', size: '14px', opacity: 0.36 },
]

const SEASON_VISUALS: Record<
  Exclude<SeasonMode, 'auto' | 'none'>,
  { symbols: string[]; mode: 'drift' | 'glow'; garlandColors?: string[] }
> = {
  winter: { symbols: ['❄', '❅', '·'], mode: 'drift' },
  spring: { symbols: ['🌸', '✿', '❀'], mode: 'drift' },
  summer: { symbols: ['✦', '·', '✧'], mode: 'glow' },
  autumn: { symbols: ['🍂', '🍁', '🍃'], mode: 'drift' },
  christmas: {
    symbols: ['❄', '✦', '❅'],
    mode: 'drift',
    garlandColors: ['#C46D4E', '#D8A256', '#6D8266', '#E8C589', '#B84A39'],
  },
  halloween: { symbols: ['🕯️', '✦', '🍂'], mode: 'glow' },
  easter: { symbols: ['🌷', '✿', '🌼'], mode: 'drift' },
}

export function SeasonalAtmosphere() {
  const { seasonMode, reduceSeasonEffects } = useJuls()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  if (!mounted || reduceSeasonEffects) return null

  const effective = resolveEffectiveSeason(seasonMode)
  if (effective === 'none') return null

  const config = SEASON_VISUALS[effective]

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-20 overflow-hidden select-none"
    >
      {/* Warm fairy-light garland along the very top edge for Christmas */}
      {config.garlandColors && (
        <div className="flex w-full items-center justify-around px-4 pt-1 opacity-75">
          {Array.from({ length: 14 }, (_, idx) => {
            const color = config.garlandColors![idx % config.garlandColors!.length]
            return (
              <span
                key={idx}
                className="juls-particle-glow h-2 w-2 rounded-full"
                style={
                  {
                    backgroundColor: color,
                    boxShadow: `0 0 8px ${color}`,
                    '--p-dur': `${3.2 + (idx % 4) * 0.7}s`,
                    '--p-delay': `${-(idx * 0.4)}s`,
                    '--p-sway': '0px',
                  } as React.CSSProperties
                }
              />
            )
          })}
        </div>
      )}

      {/* Subtle seasonal particles */}
      {PARTICLES.map((p, idx) => {
        const symbol = config.symbols[idx % config.symbols.length]
        const isGlow = config.mode === 'glow'
        return (
          <span
            key={idx}
            className={isGlow ? 'juls-particle-glow absolute' : 'juls-particle-drift absolute top-0'}
            style={
              {
                left: p.left,
                top: isGlow ? p.top : undefined,
                fontSize: p.size,
                color: effective === 'summer' ? '#D8A256' : effective === 'winter' ? '#8BAAC4' : undefined,
                '--p-dur': isGlow ? `${4.5 + (idx % 4)}s` : p.duration,
                '--p-delay': p.delay,
                '--p-sway': p.sway,
                '--p-rot': p.rot,
                '--p-opacity': p.opacity,
              } as React.CSSProperties
            }
          >
            {symbol}
          </span>
        )
      })}
    </div>
  )
}
