import { describe, expect, it } from 'vitest'
import {
  buildAvatarToken,
  getIllustratedAvatarDataUri,
  isAvatarToken,
  parseAvatarToken,
} from './avatars'

describe('illustrated family avatars', () => {
  it('builds and parses structured avatar tokens safely', () => {
    const token = buildAvatarToken('micah', 'Dani-2026!')
    expect(token).toBe('avatar:micah:Dani-2026')
    expect(isAvatarToken(token)).toBe(true)
    expect(parseAvatarToken(token)).toEqual({ style: 'micah', seed: 'Dani-2026' })
  })

  it('upgrades legacy emojis deterministically using member name', () => {
    expect(isAvatarToken('🌿')).toBe(false)
    expect(parseAvatarToken('🌿', 'Dani')).toEqual({ style: 'notionists', seed: 'Dani' })
  })

  it('generates valid local SVG data URIs deterministically', () => {
    const uriA = getIllustratedAvatarDataUri('avatar:notionists:aurora', 'Dani')
    const uriB = getIllustratedAvatarDataUri('avatar:notionists:aurora', 'Dani')
    expect(uriA.startsWith('data:image/svg+xml;utf8,')).toBe(true)
    expect(uriA).toBe(uriB)
  })
})
