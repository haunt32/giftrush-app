import { useId } from 'react'
import { cn } from '@coss/ui/lib/utils'

/**
 * Валюта GIFT RUSH — звезда Telegram в синем/тёмно-синем переливе.
 * Градиент уникален для каждого экземпляра (useId), чтобы SVG-дефсы не конфликтовали.
 */
export function CoinIcon({ size = 18, className }: { size?: number; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const body = `coin-star-body-${id}`
  const shine = `coin-star-shine-${id}`
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('coin-star shrink-0', className)}
    >
      <defs>
        <linearGradient id={body} x1="3.2" y1="2.4" x2="20.8" y2="21.8" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#D6F2FF" />
          <stop offset="0.26" stopColor="#79C6FF" />
          <stop offset="0.55" stopColor="#2F7BFF" />
          <stop offset="0.82" stopColor="#173EA8" />
          <stop offset="1" stopColor="#0A1A54" />
        </linearGradient>
        <linearGradient id={shine} x1="12" y1="4.4" x2="12" y2="19.2" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="0.46" stopColor="#8FD5FF" stopOpacity="0.3" />
          <stop offset="1" stopColor="#0A1A54" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.1c.45 0 .86.26 1.04.67l2.33 5.26 5.71.6c.46.05.85.34 1.01.77.17.43.08.91-.23 1.25l-4.25 3.86 1.2 5.62c.1.45-.06.92-.41 1.21-.35.3-.84.35-1.24.15L12 18.74l-5.16 2.65c-.4.2-.89.15-1.24-.15a1.18 1.18 0 0 1-.41-1.21l1.2-5.62-4.25-3.86a1.18 1.18 0 0 1-.23-1.25c.16-.43.55-.72 1.01-.77l5.71-.6 2.33-5.26c.18-.41.59-.67 1.04-.67Z"
        fill={`url(#${body})`}
        stroke="#B9E6FF"
        strokeOpacity="0.62"
        strokeWidth="0.75"
      />
      <path
        d="M12 4.15c.15 0 .29.09.35.23l1.96 4.42 4.78.5c.36.04.51.49.24.72l-3.55 3.22 1 4.7c.08.35-.3.63-.61.47L12 16.25V4.15Z"
        fill={`url(#${shine})`}
        opacity="0.78"
      />
      <path
        d="M12 6.2v6.9"
        stroke="#F2FBFF"
        strokeOpacity="0.5"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
