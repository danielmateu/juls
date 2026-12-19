const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'h2',
  'h3',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'mark',
  'blockquote',
  'ul',
  'ol',
  'li',
  'hr',
  'span',
])

const VOID_TAGS = new Set(['br', 'hr'])
const STYLE_ALLOWED_TAGS = new Set(['p', 'h2', 'h3', 'span', 'mark'])

const SAFE_COLOR_REGEX = /^(#[0-9a-fA-F]{3,6}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/
const SAFE_ALIGN_REGEX = /^(left|center|right)$/

const RICH_HTML_TAG_REGEX = /<(p|h2|h3|ul|ol|li|blockquote|strong|em|u|s|mark|hr|br|span)\b[^>]*>/i

export function isRichTextHtml(value: string | null | undefined): boolean {
  if (!value) return false
  return RICH_HTML_TAG_REGEX.test(value)
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
}

function sanitizeStyleAttribute(rawStyle: string): string {
  const safeParts: string[] = []
  for (const decl of rawStyle.split(';')) {
    const colonIdx = decl.indexOf(':')
    if (colonIdx === -1) continue
    const prop = decl.slice(0, colonIdx).trim().toLowerCase()
    const val = decl.slice(colonIdx + 1).trim()
    if (prop === 'text-align' && SAFE_ALIGN_REGEX.test(val.toLowerCase())) {
      safeParts.push(`text-align: ${val.toLowerCase()}`)
    } else if ((prop === 'color' || prop === 'background-color') && SAFE_COLOR_REGEX.test(val)) {
      safeParts.push(`${prop}: ${val}`)
    }
  }
  return safeParts.join('; ')
}

/**
 * Strictly sanitizes rich-text HTML produced by Tiptap using an explicit
 * tag and style allowlist. Safe on both server and client with zero DOM deps.
 */
export function sanitizeRichTextHtml(raw: string): string {
  if (!raw || !raw.trim()) return ''

  // Remove dangerous blocks along with their contents
  let cleaned = raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed|svg|math|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')

  // Filter every remaining tag against the allowlist
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9]+)(\s[^>]*)?\/?>/g, (match, rawTag, rawAttrs = '') => {
    const tag = String(rawTag).toLowerCase()
    if (!ALLOWED_TAGS.has(tag)) {
      return ''
    }

    const isClosing = match.startsWith('</')
    if (isClosing) {
      return VOID_TAGS.has(tag) ? '' : `</${tag}>`
    }

    if (VOID_TAGS.has(tag)) {
      return `<${tag}>`
    }

    const attrs: string[] = []
    if (STYLE_ALLOWED_TAGS.has(tag) && rawAttrs) {
      const styleMatch = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(rawAttrs)
      const rawStyle = styleMatch?.[1] ?? styleMatch?.[2] ?? ''
      const safeStyle = sanitizeStyleAttribute(rawStyle)
      if (safeStyle) {
        attrs.push(`style="${safeStyle}"`)
      }
    }

    return attrs.length > 0 ? `<${tag} ${attrs.join(' ')}>` : `<${tag}>`
  })

  // If the resulting HTML has no meaningful text (e.g. "<p></p>" or "<p><br></p>"), return empty
  const plain = richTextToPlainText(cleaned)
  if (!plain && !/<hr>/i.test(cleaned)) {
    return ''
  }

  return cleaned.trim()
}

/**
 * Converts either plain text or rich HTML into clean readable plain text
 * for search indexing, Polaroid card excerpts, and AI prologue summaries.
 */
export function richTextToPlainText(raw: string | null | undefined): string {
  if (!raw) return ''
  if (!isRichTextHtml(raw)) {
    return raw.trim()
  }

  const withBreaks = raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h2|h3|blockquote|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')

  return decodeHtmlEntities(withBreaks)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Prepares stored content (legacy plain text or rich HTML) for Tiptap's initial content.
 */
export function normalizeRichTextForEditor(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return ''
  if (isRichTextHtml(raw)) {
    return sanitizeRichTextHtml(raw)
  }

  return raw
    .trim()
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

/**
 * Sanitizes incoming story/message content on the server:
 * preserves plain text if no rich markup is present, or strictly sanitizes HTML.
 */
export function sanitizeStoredRichText(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return ''
  if (!isRichTextHtml(raw)) {
    return raw.trim()
  }
  return sanitizeRichTextHtml(raw)
}
