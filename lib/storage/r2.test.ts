import { describe, expect, it } from 'vitest'
import { buildMediaObjectKey, isFamilyScopedKey, resolveR2Endpoint } from '@/lib/storage/r2'

describe('r2 private media key helpers', () => {
  it('resolves both bare account IDs and full endpoint URLs', () => {
    expect(resolveR2Endpoint('abc123')).toBe('https://abc123.r2.cloudflarestorage.com')
    expect(resolveR2Endpoint('https://abc123.r2.cloudflarestorage.com/')).toBe(
      'https://abc123.r2.cloudflarestorage.com',
    )
  })
  it('builds strictly scoped family/memory/file keys', () => {
    const key = buildMediaObjectKey('fam-123', 'mem-456', 'foto verano (1).webp')
    expect(key).toBe('fam-123/mem-456/foto_verano__1_.webp')
    expect(isFamilyScopedKey(key, 'fam-123')).toBe(true)
    expect(isFamilyScopedKey(key, 'fam-999')).toBe(false)
  })

  it('rejects path traversal and unsafe segments', () => {
    expect(() => buildMediaObjectKey('../other', 'mem-1', 'a.webp')).toThrow()
    expect(() => buildMediaObjectKey('fam-1', 'mem/2', 'a.webp')).toThrow()
    expect(() => buildMediaObjectKey('fam-1', 'mem-1', '.hidden')).toThrow()
    expect(isFamilyScopedKey('fam-1/../fam-2/photo.webp', 'fam-1')).toBe(false)
  })
})
