import { describe, expect, it } from 'vitest'
import {
  isRichTextHtml,
  normalizeRichTextForEditor,
  richTextToPlainText,
  sanitizeRichTextHtml,
  sanitizeStoredRichText,
} from './rich-text'

describe('rich-text utilities', () => {
  it('preserves safe cozy formatting tags and safe inline styles', () => {
    const input =
      '<h2 style="text-align: center">Verano en Calella</h2><p>Un día <strong>mágico</strong> con <mark style="background-color: #FDE68A">sol</mark> y <span style="color: #C46D4E">abrazos</span>.</p><blockquote><p>«Qué bien lo pasamos»</p></blockquote>'
    const clean = sanitizeRichTextHtml(input)
    expect(clean).toContain('<h2 style="text-align: center">Verano en Calella</h2>')
    expect(clean).toContain('<strong>mágico</strong>')
    expect(clean).toContain('<mark style="background-color: #FDE68A">sol</mark>')
    expect(clean).toContain('<span style="color: #C46D4E">abrazos</span>')
    expect(clean).toContain('<blockquote><p>«Qué bien lo pasamos»</p></blockquote>')
  })

  it('strips scripts, event handlers, disallowed tags and unsafe styles', () => {
    const dirty =
      '<p onclick="alert(1)" style="position: fixed; color: #3D322B">Hola</p><script>evil()</script><iframe src="https://bad.test"></iframe><img src=x onerror=alert(1) />'
    const clean = sanitizeRichTextHtml(dirty)
    expect(clean).toBe('<p style="color: #3D322B">Hola</p>')
    expect(clean).not.toContain('script')
    expect(clean).not.toContain('onclick')
    expect(clean).not.toContain('iframe')
    expect(clean).not.toContain('onerror')
  })

  it('treats empty Tiptap paragraphs as empty string', () => {
    expect(sanitizeRichTextHtml('<p></p>')).toBe('')
    expect(sanitizeRichTextHtml('<p><br></p>')).toBe('')
    expect(sanitizeStoredRichText('<p>   </p>')).toBe('')
  })

  it('extracts clean plain text for search and card excerpts', () => {
    const html = '<h2>Cumple de Leo</h2><p>Sopló <strong>4</strong> velas &amp; rió mucho.</p>'
    expect(isRichTextHtml(html)).toBe(true)
    expect(richTextToPlainText(html)).toBe('Cumple de Leo\nSopló 4 velas & rió mucho.')
  })

  it('converts legacy plain text with line breaks into safe editor HTML', () => {
    const plain = 'Primera línea\nsegunda línea\n\nNuevo párrafo <3'
    expect(isRichTextHtml(plain)).toBe(false)
    expect(normalizeRichTextForEditor(plain)).toBe(
      '<p>Primera línea<br>segunda línea</p><p>Nuevo párrafo &lt;3</p>',
    )
  })
})
