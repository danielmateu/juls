import { cn } from '@/lib/utils'

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg'

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-4.5 w-4.5 rounded-full text-xs',
  sm: 'h-6 w-6 rounded-full text-sm',
  md: 'h-10 w-10 rounded-xl text-xl',
  lg: 'h-14 w-14 rounded-2xl text-2xl',
}

interface MemberAvatarProps {
  avatarUrl?: string | null
  emoji?: string | null
  name: string
  size?: AvatarSize
  className?: string
}

/**
 * Renders a member's uploaded square WebP avatar or falls back warmly to their emoji.
 */
export function MemberAvatar({
  avatarUrl,
  emoji,
  name,
  size = 'md',
  className,
}: MemberAvatarProps) {
  if (avatarUrl) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 overflow-hidden border border-[var(--border-soft)] bg-[var(--bg-surface)] shadow-2xs',
          SIZE_CLASSES[size],
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
      </span>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-[var(--bg-surface)]',
        size === 'md' || size === 'lg' ? 'shadow-xs' : 'bg-transparent',
        SIZE_CLASSES[size],
        className,
      )}
      aria-hidden
    >
      {emoji || '🌿'}
    </span>
  )
}
