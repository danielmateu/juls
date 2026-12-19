import { describe, expect, it } from 'vitest'
import { canEditMemory } from './permissions'

describe('canEditMemory', () => {
  it('allows the creator of the memory to edit', () => {
    expect(
      canEditMemory({
        authorProfileId: 'author-1',
        taggedProfileIds: ['person-2', 'person-3'],
        viewerProfileId: 'author-1',
      }),
    ).toBe(true)
  })

  it('allows any tagged person to edit', () => {
    expect(
      canEditMemory({
        authorProfileId: 'author-1',
        taggedProfileIds: ['person-2', 'person-3'],
        viewerProfileId: 'person-3',
      }),
    ).toBe(true)
  })

  it('denies family members who are neither the creator nor tagged', () => {
    expect(
      canEditMemory({
        authorProfileId: 'author-1',
        taggedProfileIds: ['person-2'],
        viewerProfileId: 'other-4',
      }),
    ).toBe(false)
  })

  it('denies missing viewerProfileId', () => {
    expect(
      canEditMemory({
        authorProfileId: 'author-1',
        taggedProfileIds: ['person-2'],
        viewerProfileId: null,
      }),
    ).toBe(false)
  })
})
