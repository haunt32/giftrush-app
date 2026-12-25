import type { CSSProperties } from 'react'
import { cn } from '@coss/ui/lib/utils'

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ],
  5: [
    [0, 0],
    [0, 2],
    [1, 1],
    [2, 0],
    [2, 2],
  ],
  6: [
    [0, 0],
    [0, 2],
    [1, 0],
    [1, 2],
    [2, 0],
    [2, 2],
  ],
}

interface DiceProps {
  value: number | null
  size?: number
  rolling?: boolean
  tone?: 'neutral' | 'win' | 'lose' | 'dim'
  className?: string
}

/** Грань кости: светлая плитка с тёмными точками-пипсами. */
export function Dice({ value, size = 58, rolling = false, tone = 'neutral', className }: DiceProps) {
  const pips = value ? (PIPS[value] ?? []) : []
  const hasPip = (index: number) => pips.some(([r, c]) => r * 3 + c === index)
  return (
    <div
      className={cn('die', rolling && 'die--rolling', className)}
      data-tone={tone === 'neutral' ? undefined : tone}
      style={{ '--die-size': `${size}px` } as CSSProperties}
      role="img"
      aria-label={value ? `Грань ${value}` : 'Кости катятся'}
    >
      {value === null ? (
        <span
          className="font-display"
          style={{ gridArea: '1 / 1 / 4 / 4', fontSize: size * 0.38, lineHeight: 1 }}
        >
          ?
        </span>
      ) : (
        Array.from({ length: 9 }, (_, index) => (
          <span key={index} className={hasPip(index) ? 'die__pip' : undefined} />
        ))
      )}
    </div>
  )
}
