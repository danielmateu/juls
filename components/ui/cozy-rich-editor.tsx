'use client'

import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
import { Color, TextStyle } from '@tiptap/extension-text-style'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react'
import { useJuls } from '@/components/providers/juls-providers'
import { normalizeRichTextForEditor, sanitizeRichTextHtml } from '@/lib/rich-text'
import { cn } from '@/lib/utils'

const COZY_TEXT_COLORS = [
  { id: 'default', hex: null, labelKey: 'editor.colorDefault' },
  { id: 'terracotta', hex: '#C46D4E', labelKey: 'themes.accents.terracotta' },
  { id: 'sage', hex: '#5E7B63', labelKey: 'themes.accents.sage' },
  { id: 'honey', hex: '#B6822A', labelKey: 'themes.accents.honey' },
  { id: 'plum', hex: '#7F5269', labelKey: 'themes.accents.plum' },
  { id: 'slate', hex: '#566B7F', labelKey: 'themes.accents.slate' },
] as const

interface CozyRichEditorProps {
  id?: string
  value: string
  onChange: (nextHtml: string) => void
  placeholder?: string
  minHeightClassName?: string
}

interface ToolbarButtonProps {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  title: string
  children: React.ReactNode
}

function ToolbarButton({ onClick, active, disabled, title, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onMouseDown={(e) => {
        // Keep focus inside the editor when clicking toolbar buttons
        e.preventDefault()
      }}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={cn(
        'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-35',
        active
          ? 'bg-[var(--accent)]/18 text-[var(--accent)] font-semibold'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]',
      )}
    >
      {children}
    </button>
  )
}

export function CozyRichEditor({
  id,
  value,
  onChange,
  placeholder,
  minHeightClassName = 'min-h-[150px]',
}: CozyRichEditorProps) {
  const { t } = useJuls()
  const [colorsOpen, setColorsOpen] = useState(false)
  const lastEmittedRef = useRef<string>(value)
  const [, setToolbarTick] = useState(0)

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: false,
      }),
      Highlight.configure({ multicolor: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TextStyle,
      Color,
      Placeholder.configure({
        placeholder: placeholder ?? '',
      }),
    ],
    content: normalizeRichTextForEditor(value),
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        class: cn(
          'cozy-prose w-full px-3.5 py-3 text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none',
          minHeightClassName,
        ),
      },
    },
    onUpdate: ({ editor: current }) => {
      const sanitized = sanitizeRichTextHtml(current.getHTML())
      lastEmittedRef.current = sanitized
      onChange(sanitized)
    },
    onSelectionUpdate: () => {
      setToolbarTick((n) => n + 1)
    },
    onTransaction: () => {
      setToolbarTick((n) => n + 1)
    },
  })

  // Sync external resets (e.g. clearing form after submitting a capsule)
  useEffect(() => {
    if (!editor) return
    if (value === lastEmittedRef.current) return
    lastEmittedRef.current = value
    const normalized = normalizeRichTextForEditor(value)
    editor.commands.setContent(normalized || '', { emitUpdate: false })
  }, [editor, value])

  const activeColor = (editor?.getAttributes('textStyle')?.color as string | undefined) ?? null

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] transition-colors focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20">
      {/* Warm Editorial Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 border-b border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/55 px-2 py-1.5">
        <ToolbarButton
          title={t('editor.heading2')}
          active={editor?.isActive('heading', { level: 2 })}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.heading3')}
          active={editor?.isActive('heading', { level: 3 })}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-4 w-px bg-[var(--border-soft)]" aria-hidden />

        <ToolbarButton
          title={t('editor.bold')}
          active={editor?.isActive('bold')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.italic')}
          active={editor?.isActive('italic')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.underline')}
          active={editor?.isActive('underline')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.strike')}
          active={editor?.isActive('strike')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.highlight')}
          active={editor?.isActive('highlight')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleHighlight().run()}
        >
          <Highlighter className="h-4 w-4" />
        </ToolbarButton>

        {/* Cozy ink color swatch toggle */}
        <ToolbarButton
          title={t('editor.color')}
          active={colorsOpen || Boolean(activeColor)}
          disabled={!editor}
          onClick={() => setColorsOpen((prev) => !prev)}
        >
          <Palette className="h-4 w-4" style={activeColor ? { color: activeColor } : undefined} />
        </ToolbarButton>

        <span className="mx-1 h-4 w-px bg-[var(--border-soft)]" aria-hidden />

        <ToolbarButton
          title={t('editor.quote')}
          active={editor?.isActive('blockquote')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.bulletList')}
          active={editor?.isActive('bulletList')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.orderedList')}
          active={editor?.isActive('orderedList')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.divider')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-4 w-px bg-[var(--border-soft)]" aria-hidden />

        <ToolbarButton
          title={t('editor.alignLeft')}
          active={editor?.isActive({ textAlign: 'left' })}
          disabled={!editor}
          onClick={() => editor?.chain().focus().setTextAlign('left').run()}
        >
          <AlignLeft className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.alignCenter')}
          active={editor?.isActive({ textAlign: 'center' })}
          disabled={!editor}
          onClick={() => editor?.chain().focus().setTextAlign('center').run()}
        >
          <AlignCenter className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title={t('editor.alignRight')}
          active={editor?.isActive({ textAlign: 'right' })}
          disabled={!editor}
          onClick={() => editor?.chain().focus().setTextAlign('right').run()}
        >
          <AlignRight className="h-4 w-4" />
        </ToolbarButton>

        <div className="ml-auto flex items-center gap-0.5">
          <ToolbarButton
            title={t('editor.undo')}
            disabled={!editor?.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <Undo2 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            title={t('editor.redo')}
            disabled={!editor?.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <Redo2 className="h-4 w-4" />
          </ToolbarButton>
        </div>
      </div>

      {/* Expandable warm ink palette */}
      {colorsOpen && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/45 px-3 py-1.5">
          <span className="mr-1 text-[11px] font-medium text-[var(--ink-secondary)]">
            {t('editor.color')}:
          </span>
          {COZY_TEXT_COLORS.map((swatch) => {
            const isSelected =
              swatch.hex === null
                ? !activeColor
                : activeColor?.toLowerCase() === swatch.hex.toLowerCase()
            return (
              <button
                key={swatch.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (!editor) return
                  if (swatch.hex) {
                    editor.chain().focus().setColor(swatch.hex).run()
                  } else {
                    editor.chain().focus().unsetColor().run()
                  }
                }}
                title={t(swatch.labelKey)}
                aria-label={t(swatch.labelKey)}
                className={cn(
                  'inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-[11px] transition-all',
                  isSelected
                    ? 'border-[var(--ink-primary)] bg-[var(--bg-surface)] font-semibold'
                    : 'border-[var(--border-soft)] bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-surface)]',
                )}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: swatch.hex ?? 'var(--ink-primary)' }}
                />
                <span>{t(swatch.labelKey)}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Tiptap Editable Canvas */}
      <EditorContent editor={editor} />
    </div>
  )
}
