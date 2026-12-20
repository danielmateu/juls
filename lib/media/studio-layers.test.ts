import { describe, expect, it } from 'vitest'
import {
  clampNormalized,
  reorderStudioLayer,
  type StudioLayer,
} from './studio-layers'

describe('studio layers helpers', () => {
  const sample: StudioLayer[] = [
    {
      id: 'l1',
      kind: 'text',
      text: 'Hola',
      font: 'hand',
      color: '#2B231D',
      backdrop: true,
      x: 0.5,
      y: 0.5,
      scale: 1,
      rotation: 0,
      opacity: 1,
      visible: true,
    },
    {
      id: 'l2',
      kind: 'sticker',
      stickerId: 'heart',
      color: '#C46D4E',
      x: 0.2,
      y: 0.2,
      scale: 1,
      rotation: 0,
      opacity: 1,
      visible: true,
    },
    {
      id: 'l3',
      kind: 'sticker',
      stickerId: 'star',
      color: '#C59133',
      x: 0.8,
      y: 0.8,
      scale: 1,
      rotation: 0,
      opacity: 1,
      visible: true,
    },
  ]

  it('reorders layers up and down cleanly without mutating the original array', () => {
    const movedUp = reorderStudioLayer(sample, 'l1', 'up')
    expect(movedUp.map((l) => l.id)).toEqual(['l2', 'l1', 'l3'])
    expect(sample.map((l) => l.id)).toEqual(['l1', 'l2', 'l3'])

    const movedDown = reorderStudioLayer(sample, 'l3', 'down')
    expect(movedDown.map((l) => l.id)).toEqual(['l1', 'l3', 'l2'])

    // Boundary no-op
    expect(reorderStudioLayer(sample, 'l1', 'down').map((l) => l.id)).toEqual(['l1', 'l2', 'l3'])
  })

  it('clamps normalized canvas coordinates safely within bounds', () => {
    expect(clampNormalized(-0.4)).toBe(0.02)
    expect(clampNormalized(1.5)).toBe(0.98)
    expect(clampNormalized(0.5)).toBe(0.5)
  })
})
