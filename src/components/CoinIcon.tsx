import { cn } from '@coss/ui/lib/utils'

/** Плоская монета-жетон: без градиентов и свечения. */
export function CoinIcon({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <circle cx="12" cy="12" r="10.2" fill="#E8B45A" />
      <circle cx="12" cy="12" r="10.2" stroke="#F6D998" strokeWidth="1" />
      <circle cx="12" cy="12" r="7.2" fill="#C9923A" />
      <circle cx="12" cy="12" r="7.2" stroke="#8A5E1E" strokeWidth="0.8" />
      <path
        d="M12 7.3l1.38 2.94 3.2.43-2.34 2.22.6 3.18L12 14.54 9.16 16.07l.6-3.18L7.42 10.67l3.2-.43L12 7.3z"
        fill="#FFF3D6"
      />
    </svg>
  )
}
