import type { CSSProperties } from 'react'
import { cn } from '@coss/ui/lib/utils'
import { GIFT_IMAGE, GIFT_MAP } from '@/data/catalog'

interface GiftArtProps {
  id: string
  alt?: string
  className?: string
  style?: CSSProperties
  eager?: boolean
}

/**
 * Арт подарка. Для вариантов (Neon / Gilded / Onyx / Royal) рисует ту же модель
 * на тематическом фоне с фильтром отделки — как разные фоны и модели в Telegram.
 */
export function GiftArt({ id, alt, className, style, eager = false }: GiftArtProps) {
  const gift = GIFT_MAP[id]
  if (gift?.finish) {
    return (
      <span
        className={cn('gift-variant', `gift-variant--${gift.finish}`, className)}
        style={style}
        data-finish={gift.finish}
      >
        <img
          src={GIFT_IMAGE(id)}
          alt={alt ?? ''}
          className="gift-variant__img"
          draggable={false}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
        />
      </span>
    )
  }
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
