import { describe, expect, it } from 'vitest'
import es from '@/messages/es.json'
import ca from '@/messages/ca.json'
import en from '@/messages/en.json'
import { detectLocaleFromHeader, interpolate } from '@/lib/i18n'

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const fullKey = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return collectKeys(v as Record<string, unknown>, fullKey)
    }
    return [fullKey]
  })
}

describe('i18n dictionaries & helpers', () => {
  it('maintains strict key parity across es, ca, and en', () => {
    const esKeys = collectKeys(es).sort()
    const caKeys = collectKeys(ca).sort()
    const enKeys = collectKeys(en).sort()

    expect(caKeys).toEqual(esKeys)
    expect(enKeys).toEqual(esKeys)
  })

  it('detects supported locales from Accept-Language headers', () => {
    expect(detectLocaleFromHeader('ca-ES,ca;q=0.9,es;q=0.8')).toBe('ca')
    expect(detectLocaleFromHeader('en-US,en;q=0.9')).toBe('en')
    expect(detectLocaleFromHeader('fr-FR,fr;q=0.9')).toBe('es')
    expect(detectLocaleFromHeader(null)).toBe('es')
  })

  it('interpolates template placeholders safely', () => {
    expect(interpolate('Bienvenido a {family} ({count})', { family: 'Mateu', count: 4 })).toBe(
      'Bienvenido a Mateu (4)',
    )
  })
})
