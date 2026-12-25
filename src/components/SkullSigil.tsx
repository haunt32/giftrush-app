import {
  CircleDot,
  Copy,
  Crown,
  Dices,
  DoorOpen,
  Flame,
  House,
  Layers,
  Moon,
  RefreshCw,
  Skull,
  Sparkles,
  Users,
  Waves,
  type LucideIcon,
} from 'lucide-react'
import { SKULL_MAP, type KarmaTone } from '@/game/karma'
import { ArtImage } from './ArtImage'
import { cn } from '@coss/ui/lib/utils'

const ICONS: Record<string, LucideIcon> = {
  pilgrim: Skull,
  six: Dices,
  pair: Users,
  odd: Sparkles,
  gambler: RefreshCw,
  straight: Waves,
  low: Moon,
  full: House,
  four: Crown,
  even: CircleDot,
  hand: Layers,
  mirror: Copy,
  karma: Flame,
  gate: DoorOpen,
}

const TONE_CLASS: Record<KarmaTone, string> = {
  bone: 'skull-sigil--bone',
  ember: 'skull-sigil--ember',
  gold: 'skull-sigil--gold',
  curse: 'skull-sigil--curse',
}

interface SkullSigilProps {
  id: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
  count?: number
}

/** Печать черепа: плоский цветной квадрат с иконкой; если есть арт — картинка из assets/art/skulls. */
export function SkullSigil({ id, size = 'md', className, count }: SkullSigilProps) {
  const def = SKULL_MAP[id]
  const Icon = ICONS[id] ?? Skull
  const tone = def?.tone ?? 'bone'
  return (
    <span
      className={cn('skull-sigil', TONE_CLASS[tone], `skull-sigil--${size}`, className)}
      aria-hidden="true"
    >
      <ArtImage
        kind="skulls"
        name={id}
        alt=""
        className="skull-sigil__img"
        fallback={<Icon className="skull-sigil__icon" strokeWidth={1.9} />}
      />
      {count && count > 1 ? <span className="skull-sigil__count">×{count}</span> : null}
    </span>
  )
}
