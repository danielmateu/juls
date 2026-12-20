import { getIllustratedAvatarDataUri } from '@/lib/family/avatars'
import { cn } from '@/lib/utils'

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg'

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-5 w-5 rounded-full',
  sm: 'h-6 w-6 rounded-full',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-14 w-14 rounded-2xl',
}

interface MemberAvatarProps {
  avatarUrl?: string | null
  emoji?: string | null
  name: string
  size?: AvatarSize
  className?: string
}

/**
 * Renders a member's uploaded square WebP photo avatar, or falls back to a crisp
 * locally-generated modern SVG illustrated avatar (DiceBear Notionists / Micah / Lorelei / Thumbs).
 */
export function MemberAvatar({
  avatarUrl,
  emoji,
  name,
  size = 'md',
  className,
}: MemberAvatarProps) {
  const src = avatarUrl || getIllustratedAvatarDataUri(emoji, name)

  return (
    <span
      className={cn(
        'inline-flex shrink-0 overflow-hidden border border-[var(--border-soft)] bg-[var(--bg-surface)] shadow-2xs',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={name} className="h-full w-full object-cover" />
    </span>
  )
}
