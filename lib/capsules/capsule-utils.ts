export const WAX_SEAL_COLORS = [
  { id: 'burgundy', hex: '#B84A39' },
  { id: 'terracotta', hex: '#C46D4E' },
  { id: 'forest', hex: '#556B52' },
  { id: 'antique-gold', hex: '#B88A3E' },
  { id: 'plum', hex: '#7B4B60' },
] as const

export type CapsuleLifecycleState = 'sealed' | 'ready' | 'opened'

export function getCapsuleState(
  unlockAt: Date | string,
  openedAt: Date | string | null,
  now: Date = new Date(),
): CapsuleLifecycleState {
  const unlockMs = new Date(unlockAt).getTime()
  if (unlockMs > now.getTime()) {
    return 'sealed'
  }
  return openedAt ? 'opened' : 'ready'
}

export function getDaysUntilUnlock(unlockAt: Date | string, now: Date = new Date()): number {
  const diffMs = new Date(unlockAt).getTime() - now.getTime()
  if (diffMs <= 0) return 0
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

export function shouldExposeCapsuleContent(
  unlockAt: Date | string,
  openedAt: Date | string | null,
  now: Date = new Date(),
): boolean {
  return getCapsuleState(unlockAt, openedAt, now) === 'opened'
}
