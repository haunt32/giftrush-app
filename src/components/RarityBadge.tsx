import { cn } from '@coss/ui/lib/utils'
import { RARITY_LABEL, type Rarity } from '@/data/catalog'

interface RarityBadgeProps {
  rarity: Rarity
  label?: string
  className?: string
  dot?: boolean
}

export function RarityBadge({ rarity, label, className, dot = false }: RarityBadgeProps) {
  return (
    <span className={cn(`rarity-${rarity} rarity-pill`, className)}>
      {dot && <span className="rarity-dot" />}
      {label ?? RARITY_LABEL[rarity]}
    </span>
  )
}
