import type { CSSProperties } from 'react'
import { cn } from '@coss/ui/lib/utils'
import { GIFT_IMAGE } from '@/data/catalog'

interface GiftArtProps {
  id: string
  alt?: string
  className?: string
  style?: CSSProperties
  eager?: boolean
}

export function GiftArt({ id, alt, className, style, eager = false }: GiftArtProps) {
  return (
    <img
      src={GIFT_IMAGE(id)}
      alt={alt ?? ''}
      className={cn('gift-art select-none', className)}
      style={style}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  )
}
