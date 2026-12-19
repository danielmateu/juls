import { isRichTextHtml, sanitizeRichTextHtml } from '@/lib/rich-text'
import { cn } from '@/lib/utils'

interface RichTextContentProps {
  content: string
  className?: string
}

/**
 * Safely renders stored family stories and capsule letters,
 * supporting both legacy plain text and cozy Tiptap rich HTML.
 */
export function RichTextContent({ content, className }: RichTextContentProps) {
  if (!content || !content.trim()) return null

  if (!isRichTextHtml(content)) {
    return (
      <p className={cn('whitespace-pre-line text-base leading-relaxed text-[var(--ink-primary)]/90', className)}>
        {content}
      </p>
    )
  }

  const sanitized = sanitizeRichTextHtml(content)
  if (!sanitized) return null

  return (
    <div
      className={cn('cozy-prose text-base leading-relaxed text-[var(--ink-primary)]/90', className)}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  )
}
