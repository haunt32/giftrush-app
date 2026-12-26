import { cn } from '@coss/ui/lib/utils'

const AVATAR_COLORS = [
  '#B0263E',
  '#2F5E9E',
  '#8A5A14',
  '#6A3FA0',
  '#1F6E57',
  '#A34A24',
  '#25607A',
  '#8E2F63',
]

interface AvatarProps {
  name: string
  variant?: number
  size?: number
  className?: string
  ring?: boolean
}

export function Avatar({ name, variant = 0, size = 36, className, ring = false }: AvatarProps) {
  const letter = name.trim().charAt(0).toUpperCase() || '?'
  const color = AVATAR_COLORS[Math.abs(variant) % AVATAR_COLORS.length]
  return (
    <span
      className={cn('avatar', className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.42)),
        background: color,
        boxShadow: ring
          ? '0 0 0 2px var(--bg), 0 0 0 3px var(--avatar-ring, var(--muted))'
          : undefined,
      }}
      aria-hidden="true"
    >
      {letter}
    </span>
  )
}
