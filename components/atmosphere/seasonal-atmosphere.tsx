'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useJuls } from '@/components/providers/juls-providers'
import { resolveEffectiveSeason, type SeasonMode } from '@/lib/theme'

const emptySubscribe = () => () => {}

type ActiveSeason = Exclude<SeasonMode, 'auto' | 'none'>

interface CanvasParticle {
  x: number
  y: number
  size: number
  speedY: number
  speedX: number
  phase: number
  phaseSpeed: number
  rotation: number
  rotationSpeed: number
  opacity: number
  color: string
  shape: 'dot' | 'petal' | 'leaf' | 'bokeh' | 'sparkle' | 'bat' | 'butterfly'
}

const PALETTES: Record<
  ActiveSeason,
  { colors: string[]; shape: CanvasParticle['shape']; count: number; upward?: boolean }
> = {
  winter: {
    colors: ['#FFFFFF', '#E6F1FC', '#CFE3F6', '#F4F9FF'],
    shape: 'dot',
    count: 68,
  },
  christmas: {
    colors: ['#FFFFFF', '#E8F2FC', '#F6D794', '#DCEBFA'],
    shape: 'dot',
    count: 64,
  },
  spring: {
    colors: ['#F3C6CF', '#F9DCE2', '#EBAEB9', '#FFF1F3'],
    shape: 'petal',
    count: 34,
  },
  summer: {
    colors: ['#F2C97D', '#FFE4A8', '#E5A952', '#FFF4D4'],
    shape: 'bokeh',
    count: 30,
    upward: true,
  },
  autumn: {
    colors: ['#C96F3B', '#D89B48', '#A94D32', '#B97843'],
    shape: 'leaf',
    count: 28,
  },
  halloween: {
    colors: ['#E8964A', '#F4B860', '#C95E36', '#FFD28A'],
    shape: 'bokeh',
    count: 34,
    upward: true,
  },
  easter: {
    colors: ['#F2C6D4', '#C8DEC4', '#F4DF9E', '#D8C9EC'],
    shape: 'petal',
    count: 32,
  },
}

function spawnParticle(
  width: number,
  height: number,
  season: ActiveSeason,
  randomY: boolean,
  index: number,
): CanvasParticle {
  const cfg = PALETTES[season]
  const color = cfg.colors[Math.floor(Math.random() * cfg.colors.length)] ?? '#FFFFFF'

  // Christmas: mix ~18% warm golden starlight sparkles among the snowflakes
  if (season === 'christmas' && index % 6 === 0) {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -10,
      size: 2.6 + Math.random() * 2.2,
      speedY: 0.25 + Math.random() * 0.4,
      speedX: (Math.random() - 0.5) * 0.25,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.03 + Math.random() * 0.025,
      rotation: 0,
      rotationSpeed: 0,
      opacity: 0.5 + Math.random() * 0.4,
      color: '#E8B85D',
      shape: 'sparkle',
    }
  }

  // Halloween: mix 7 tiny gentle gliding bats among the warm candle embers
  if (season === 'halloween' && index < 7) {
    const goRight = index % 2 === 0
    return {
      x: randomY ? Math.random() * width : goRight ? -24 : width + 24,
      y: 48 + Math.random() * Math.min(height * 0.45, 340),
      size: 6 + Math.random() * 4.5,
      speedY: 0,
      speedX: (goRight ? 1 : -1) * (0.45 + Math.random() * 0.45),
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.14 + Math.random() * 0.06,
      rotation: 0,
      rotationSpeed: 0,
      opacity: 0.28 + Math.random() * 0.22,
      color: '#3B2820',
      shape: 'bat',
    }
  }

  // Easter: mix 5 gentle fluttering pastel butterflies among the spring petals
  if (season === 'easter' && index < 5) {
    const goRight = index % 2 === 0
    const butterflyColors = ['#E8B0C2', '#EED387', '#A9C4A0', '#C9B8E2', '#F0BEA0']
    return {
      x: randomY ? Math.random() * width : goRight ? -24 : width + 24,
      y: 64 + Math.random() * Math.min(height * 0.55, 420),
      size: 6 + Math.random() * 3.5,
      speedY: 0,
      speedX: (goRight ? 1 : -1) * (0.35 + Math.random() * 0.35),
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.12 + Math.random() * 0.05,
      rotation: 0,
      rotationSpeed: 0,
      opacity: 0.45 + Math.random() * 0.25,
      color: butterflyColors[index % butterflyColors.length] ?? '#E8B0C2',
      shape: 'butterfly',
    }
  }

  if (cfg.shape === 'dot') {
    const depth = Math.random()
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -10,
      size: 1.5 + depth * 2.8,
      speedY: 0.38 + depth * 0.78,
      speedX: (Math.random() - 0.5) * 0.32,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.009 + Math.random() * 0.015,
      rotation: Math.random() * Math.PI,
      rotationSpeed: (Math.random() - 0.5) * 0.015,
      opacity: 0.45 + depth * 0.5,
      color,
      shape: 'dot',
    }
  }

  if (cfg.shape === 'bokeh') {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 10,
      size: 1.8 + Math.random() * 3.4,
      speedY: -(0.16 + Math.random() * 0.36),
      speedX: (Math.random() - 0.5) * 0.22,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.015 + Math.random() * 0.02,
      rotation: 0,
      rotationSpeed: 0,
      opacity: 0.28 + Math.random() * 0.45,
      color,
      shape: 'bokeh',
    }
  }

  const isLeaf = cfg.shape === 'leaf'
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -14,
    size: isLeaf ? 5.5 + Math.random() * 4.5 : 4 + Math.random() * 3.5,
    speedY: isLeaf ? 0.5 + Math.random() * 0.65 : 0.42 + Math.random() * 0.55,
    speedX: (Math.random() - 0.35) * 0.55,
    phase: Math.random() * Math.PI * 2,
    phaseSpeed: 0.012 + Math.random() * 0.018,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 0.03,
    opacity: isLeaf ? 0.42 + Math.random() * 0.32 : 0.48 + Math.random() * 0.34,
    color,
    shape: cfg.shape,
  }
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4
    const rad = i % 2 === 0 ? r : r * 0.28
    const px = Math.cos(angle) * rad
    const py = Math.sin(angle) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
}

function drawBatSilhouette(ctx: CanvasRenderingContext2D, size: number, wingFlap: number) {
  const wingY = Math.sin(wingFlap) * size * 0.48
  ctx.beginPath()
  // Tiny cozy storybook bat wings
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(-size * 0.55, -size * 0.55 + wingY, -size, wingY * 0.7)
  ctx.quadraticCurveTo(-size * 0.5, size * 0.15, -size * 0.18, size * 0.12)
  ctx.lineTo(0, size * 0.25)
  ctx.lineTo(size * 0.18, size * 0.12)
  ctx.quadraticCurveTo(size * 0.5, size * 0.15, size, wingY * 0.7)
  ctx.quadraticCurveTo(size * 0.55, -size * 0.55 + wingY, 0, 0)
  ctx.closePath()
  ctx.fill()
}

function drawButterflySilhouette(ctx: CanvasRenderingContext2D, size: number, flap: number) {
  const spread = 0.42 + 0.58 * Math.abs(Math.sin(flap))
  const w = size * spread
  // Upper wings
  ctx.beginPath()
  ctx.ellipse(-w * 0.55, -size * 0.24, w * 0.65, size * 0.44, -0.35, 0, Math.PI * 2)
  ctx.ellipse(w * 0.55, -size * 0.24, w * 0.65, size * 0.44, 0.35, 0, Math.PI * 2)
  // Lower wings
  ctx.ellipse(-w * 0.42, size * 0.26, w * 0.45, size * 0.32, 0.35, 0, Math.PI * 2)
  ctx.ellipse(w * 0.42, size * 0.26, w * 0.45, size * 0.32, -0.35, 0, Math.PI * 2)
  ctx.fill()
}

export function SeasonalAtmosphere() {
  const { seasonMode, reduceSeasonEffects } = useJuls()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  const effective = resolveEffectiveSeason(seasonMode)
  const activeSeason: ActiveSeason | null =
    mounted && !reduceSeasonEffects && effective !== 'none' ? effective : null

  useEffect(() => {
    if (!activeSeason) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    const cfg = PALETTES[activeSeason]
    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    window.addEventListener('resize', resize)

    const particles: CanvasParticle[] = Array.from({ length: cfg.count }, (_, idx) =>
      spawnParticle(width, height, activeSeason, true, idx),
    )

    let rafId = 0
    const render = () => {
      rafId = requestAnimationFrame(render)
      if (document.visibilityState === 'hidden') return

      ctx.clearRect(0, 0, width, height)
      const isDark = document.documentElement.classList.contains('dark')

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        p.phase += p.phaseSpeed

        if (p.shape === 'bat' || p.shape === 'butterfly') {
          p.x += p.speedX
          p.y += Math.sin(p.phase * 0.45) * (p.shape === 'butterfly' ? 0.55 : 0.4)
          if (p.x < -30) p.x = width + 26
          if (p.x > width + 30) p.x = -26
        } else {
          p.y += p.speedY
          p.x += p.speedX + Math.sin(p.phase) * 0.35
          p.rotation += p.rotationSpeed

          if (!cfg.upward && p.y > height + 16) {
            particles[i] = spawnParticle(width, height, activeSeason, false, i)
            continue
          }
          if (cfg.upward && p.y < -16) {
            particles[i] = spawnParticle(width, height, activeSeason, false, i)
            continue
          }
          if (p.x < -20) p.x = width + 18
          if (p.x > width + 20) p.x = -18
        }

        ctx.save()

        if (p.shape === 'dot') {
          const twinkle = 0.8 + 0.2 * Math.sin(p.phase * 1.5)
          ctx.globalAlpha = p.opacity * twinkle

          if (p.size > 3.6) {
            ctx.translate(p.x, p.y)
            ctx.rotate(p.rotation)
            ctx.strokeStyle = isDark ? 'rgba(235, 246, 255, 0.92)' : 'rgba(130, 174, 218, 0.85)'
            ctx.lineWidth = 1.1
            for (let k = 0; k < 3; k++) {
              ctx.beginPath()
              ctx.moveTo(-p.size, 0)
              ctx.lineTo(p.size, 0)
              ctx.stroke()
              ctx.rotate(Math.PI / 3)
            }
          } else {
            ctx.fillStyle = isDark ? p.color : '#FFFFFF'
            ctx.shadowColor = isDark
              ? 'rgba(215, 234, 255, 0.85)'
              : 'rgba(116, 160, 206, 0.75)'
            ctx.shadowBlur = isDark ? 6 : 4
            ctx.beginPath()
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
            ctx.fill()
          }
        } else if (p.shape === 'sparkle') {
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.phase))
          ctx.translate(p.x, p.y)
          ctx.globalAlpha = p.opacity * pulse
          ctx.fillStyle = p.color
          ctx.shadowColor = '#F2C97D'
          ctx.shadowBlur = 8
          drawFourPointStar(ctx, p.size)
        } else if (p.shape === 'bat') {
          ctx.translate(p.x, p.y)
          ctx.globalAlpha = isDark ? p.opacity * 1.35 : p.opacity
          ctx.fillStyle = isDark ? '#D8A256' : '#4A342B'
          drawBatSilhouette(ctx, p.size, p.phase)
        } else if (p.shape === 'butterfly') {
          ctx.translate(p.x, p.y)
          ctx.globalAlpha = p.opacity
          ctx.fillStyle = p.color
          drawButterflySilhouette(ctx, p.size, p.phase)
        } else if (p.shape === 'bokeh') {
          const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase * 1.8))
          ctx.globalAlpha = p.opacity * pulse
          ctx.fillStyle = p.color
          ctx.shadowColor = p.color
          ctx.shadowBlur = 10
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
          ctx.fill()
        } else if (p.shape === 'petal') {
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rotation)
          ctx.globalAlpha = p.opacity
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2)
          ctx.fill()
        } else if (p.shape === 'leaf') {
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rotation)
          ctx.globalAlpha = p.opacity
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.moveTo(0, -p.size)
          ctx.quadraticCurveTo(p.size * 0.85, -p.size * 0.15, 0, p.size)
          ctx.quadraticCurveTo(-p.size * 0.85, -p.size * 0.15, 0, -p.size)
          ctx.fill()
        }

        ctx.restore()
      }
    }

    rafId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [activeSeason])

  if (!activeSeason) return null

  const isWintery = activeSeason === 'winter' || activeSeason === 'christmas'
  const isChristmas = activeSeason === 'christmas'
  const isHalloween = activeSeason === 'halloween'
  const isEaster = activeSeason === 'easter'

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-20 overflow-hidden select-none"
    >
      {/* 60fps Canvas Micro-Particles */}
      <canvas ref={canvasRef} className="h-full w-full" />

      {/* ================================================================
          CHRISTMAS: Pine & Holly Corner Sprigs + Twinkling Fairy Garland
         ================================================================ */}
      {isChristmas && (
        <>
          <svg
            className="fixed inset-x-0 top-0 h-10 w-full opacity-95"
            viewBox="0 0 1200 40"
            preserveAspectRatio="none"
          >
            <path
              d="M0 5 Q100 28 200 7 Q300 28 400 7 Q500 28 600 7 Q700 28 800 7 Q900 28 1000 7 Q1100 28 1200 5"
              fill="none"
              stroke="rgba(78, 102, 74, 0.55)"
              strokeWidth="1.6"
            />
            {[
              { cx: 60, cy: 17, c: '#F2C464', d: '0s' },
              { cx: 140, cy: 17, c: '#C84B3E', d: '-0.8s' },
              { cx: 260, cy: 18, c: '#6E9B65', d: '-1.5s' },
              { cx: 340, cy: 18, c: '#F6DCA0', d: '-2.1s' },
              { cx: 460, cy: 18, c: '#C84B3E', d: '-0.4s' },
              { cx: 540, cy: 18, c: '#F2C464', d: '-1.9s' },
              { cx: 660, cy: 18, c: '#6E9B65', d: '-1.1s' },
              { cx: 740, cy: 18, c: '#F6DCA0', d: '-2.6s' },
              { cx: 860, cy: 18, c: '#C84B3E', d: '-0.7s' },
              { cx: 940, cy: 18, c: '#F2C464', d: '-1.4s' },
              { cx: 1060, cy: 18, c: '#6E9B65', d: '-2.2s' },
              { cx: 1140, cy: 17, c: '#F6DCA0', d: '-0.3s' },
            ].map((bulb, idx) => (
              <g
                key={idx}
                className="juls-bulb-twinkle"
                style={{ '--p-delay': bulb.d } as React.CSSProperties}
              >
                <circle cx={bulb.cx} cy={bulb.cy + 3} r="8" fill={bulb.c} opacity="0.24" />
                <ellipse cx={bulb.cx} cy={bulb.cy + 3} rx="3.2" ry="4.6" fill={bulb.c} />
                <rect x={bulb.cx - 1.8} y={bulb.cy - 2.5} width="3.6" height="2.4" rx="0.8" fill="#5D6B59" />
              </g>
            ))}
          </svg>

          {/* Left Pine & Holly Sprig */}
          <svg
            className="fixed left-0 top-0 h-20 w-24 opacity-80 sm:h-24 sm:w-28"
            viewBox="0 0 120 100"
            fill="none"
          >
            <path d="M-4 4 C22 10, 44 26, 62 12 C42 32, 24 34, -4 26 Z" fill="#5B7855" />
            <path d="M2 -2 C12 24, 30 46, 18 64 C2 48, -2 26, -4 -2 Z" fill="#496545" />
            <path d="M6 12 C28 18, 48 34, 78 24 C56 38, 34 42, 8 30 Z" fill="#6F8F67" opacity="0.9" />
            <circle cx="24" cy="24" r="5" fill="#B83E33" />
            <circle cx="33" cy="20" r="4.5" fill="#C94B3E" />
            <circle cx="29" cy="30" r="4.5" fill="#A6342A" />
            <circle cx="23" cy="22.5" r="1.3" fill="#FFF3EE" opacity="0.7" />
            <circle cx="32" cy="18.5" r="1.2" fill="#FFF3EE" opacity="0.7" />
          </svg>

          {/* Right Pine & Holly Sprig (mirrored) */}
          <svg
            className="fixed right-0 top-0 h-20 w-24 -scale-x-100 opacity-80 sm:h-24 sm:w-28"
            viewBox="0 0 120 100"
            fill="none"
          >
            <path d="M-4 4 C22 10, 44 26, 62 12 C42 32, 24 34, -4 26 Z" fill="#5B7855" />
            <path d="M2 -2 C12 24, 30 46, 18 64 C2 48, -2 26, -4 -2 Z" fill="#496545" />
            <path d="M6 12 C28 18, 48 34, 78 24 C56 38, 34 42, 8 30 Z" fill="#6F8F67" opacity="0.9" />
            <circle cx="24" cy="24" r="5" fill="#B83E33" />
            <circle cx="33" cy="20" r="4.5" fill="#C94B3E" />
            <circle cx="29" cy="30" r="4.5" fill="#A6342A" />
            <circle cx="23" cy="22.5" r="1.3" fill="#FFF3EE" opacity="0.7" />
            <circle cx="32" cy="18.5" r="1.2" fill="#FFF3EE" opacity="0.7" />
          </svg>
        </>
      )}

      {/* ================================================================
          HALLOWEEN COZY: Delicate Lace Spiderwebs, Tiny Spider & Warm Moon
         ================================================================ */}
      {isHalloween && (
        <>
          {/* Top-left delicate spiderweb + swaying tiny spider */}
          <svg
            className="fixed left-0 top-0 h-28 w-28 opacity-45 dark:opacity-55 sm:h-36 sm:w-36"
            viewBox="0 0 140 140"
            fill="none"
          >
            <g stroke="#7A6254" strokeWidth="1.1">
              <line x1="0" y1="0" x2="128" y2="18" />
              <line x1="0" y1="0" x2="108" y2="62" />
              <line x1="0" y1="0" x2="72" y2="104" />
              <line x1="0" y1="0" x2="24" y2="128" />
              <path d="M36 5 Q30 18 22 25 Q12 31 6 36" />
              <path d="M68 10 Q56 32 42 46 Q25 58 13 68" />
              <path d="M102 15 Q84 48 62 70 Q38 88 19 102" />
            </g>
            {/* Tiny cute spider dangling */}
            <g className="juls-spider-sway" style={{ transformOrigin: '62px 70px' }}>
              <line x1="62" y1="70" x2="62" y2="104" stroke="#7A6254" strokeWidth="0.9" />
              <circle cx="62" cy="108" r="4.2" fill="#4A342B" />
              <circle cx="62" cy="103" r="2.4" fill="#4A342B" />
              <path
                d="M58 106 L53 104 M58 108 L53 109 M58 110 L54 113 M66 106 L71 104 M66 108 L71 109 M66 110 L70 113"
                stroke="#4A342B"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
          </svg>

          {/* Top-right delicate spiderweb + warm autumn harvest moon */}
          <svg
            className="fixed right-0 top-0 h-28 w-28 opacity-45 dark:opacity-55 sm:h-36 sm:w-36"
            viewBox="0 0 140 140"
            fill="none"
          >
            <circle cx="92" cy="48" r="22" fill="#F2BE68" opacity="0.28" />
            <circle cx="92" cy="48" r="15" fill="#F5CA7A" opacity="0.45" />
            <g transform="translate(140 0) scale(-1 1)" stroke="#7A6254" strokeWidth="1.1">
              <line x1="0" y1="0" x2="118" y2="20" />
              <line x1="0" y1="0" x2="94" y2="58" />
              <line x1="0" y1="0" x2="58" y2="96" />
              <line x1="0" y1="0" x2="18" y2="116" />
              <path d="M36 6 Q28 19 20 26 Q11 32 5 36" />
              <path d="M70 12 Q56 34 40 48 Q22 60 11 70" />
              <path d="M102 18 Q82 48 56 68 Q34 86 16 98" />
            </g>
          </svg>

          {/* Warm cozy candlelit vignette */}
          <div
            className="fixed inset-0 opacity-60 dark:opacity-50"
            style={{
              boxShadow: 'inset 0 0 75px rgba(212, 114, 48, 0.22)',
            }}
          />
        </>
      )}

      {/* ================================================================
          EASTER COZY: Pastel Linen Bunting & Spring Tulip Corner Sprigs
         ================================================================ */}
      {isEaster && (
        <>
          <svg
            className="fixed inset-x-0 top-0 h-11 w-full opacity-85"
            viewBox="0 0 1200 44"
            preserveAspectRatio="none"
          >
            <path
              d="M0 4 Q150 28 300 6 Q450 28 600 6 Q750 28 900 6 Q1050 28 1200 4"
              fill="none"
              stroke="rgba(138, 122, 106, 0.35)"
              strokeWidth="1.3"
            />
            {[
              { x: 75, y: 14, c: '#F2C6D4' },
              { x: 150, y: 17, c: '#F4DF9E' },
              { x: 225, y: 14, c: '#C6DEC0' },
              { x: 375, y: 14, c: '#D8C9EC' },
              { x: 450, y: 17, c: '#F2C6D4' },
              { x: 525, y: 14, c: '#F4DF9E' },
              { x: 675, y: 14, c: '#C6DEC0' },
              { x: 750, y: 17, c: '#D8C9EC' },
              { x: 825, y: 14, c: '#F2C6D4' },
              { x: 975, y: 14, c: '#F4DF9E' },
              { x: 1050, y: 17, c: '#C6DEC0' },
              { x: 1125, y: 14, c: '#D8C9EC' },
            ].map((flag, idx) => (
              <polygon
                key={idx}
                points={`${flag.x - 16},${flag.y} ${flag.x + 16},${flag.y} ${flag.x},${flag.y + 19}`}
                fill={flag.c}
                stroke="rgba(138, 122, 106, 0.2)"
                strokeWidth="0.8"
              />
            ))}
          </svg>

          {/* Left Spring Tulip & Blossom Sprig */}
          <svg
            className="fixed left-0 top-0 h-20 w-24 opacity-80 sm:h-24 sm:w-28"
            viewBox="0 0 120 100"
            fill="none"
          >
            <path d="M-2 10 Q28 16 54 24" stroke="#7A976E" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M4 2 Q16 30 22 58" stroke="#6E8A63" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M12 18 C24 6, 36 8, 36 18 C26 22, 18 22, 12 18 Z" fill="#8EAD81" />
            <path d="M14 34 C4 42, 6 54, 18 52 C20 44, 18 38, 14 34 Z" fill="#7D9B72" />
            {/* Pastel Tulip */}
            <path d="M46 18 C48 10, 58 10, 62 18 C64 26, 58 32, 52 30 C46 28, 44 24, 46 18 Z" fill="#EFAFC2" />
            <path d="M49 16 L54 22 L59 16" fill="#F8D2DD" />
            {/* Tiny buttercup blossom */}
            <circle cx="22" cy="58" r="6" fill="#F4DC8E" />
            <circle cx="22" cy="58" r="2.2" fill="#D89F3F" />
          </svg>

          {/* Right Spring Tulip & Blossom Sprig */}
          <svg
            className="fixed right-0 top-0 h-20 w-24 -scale-x-100 opacity-80 sm:h-24 sm:w-28"
            viewBox="0 0 120 100"
            fill="none"
          >
            <path d="M-2 10 Q28 16 54 24" stroke="#7A976E" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M4 2 Q16 30 22 58" stroke="#6E8A63" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M12 18 C24 6, 36 8, 36 18 C26 22, 18 22, 12 18 Z" fill="#8EAD81" />
            <path d="M14 34 C4 42, 6 54, 18 52 C20 44, 18 38, 14 34 Z" fill="#7D9B72" />
            <path d="M46 18 C48 10, 58 10, 62 18 C64 26, 58 32, 52 30 C46 28, 44 24, 46 18 Z" fill="#D5C1EA" />
            <path d="M49 16 L54 22 L59 16" fill="#EAE0F7" />
            <circle cx="22" cy="58" r="6" fill="#F4DC8E" />
            <circle cx="22" cy="58" r="2.2" fill="#D89F3F" />
          </svg>
        </>
      )}

      {/* Soft Icy Frost Perimeter Glaze for Winter / Christmas */}
      {isWintery && (
        <div
          className="fixed inset-0 opacity-70 dark:opacity-45"
          style={{
            boxShadow: 'inset 0 0 65px rgba(178, 212, 245, 0.42)',
          }}
        />
      )}
    </div>
  )
}
