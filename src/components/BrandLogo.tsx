import { Gift } from 'lucide-react'

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand-mark">
      <span className="brand-badge" aria-hidden="true">
        <Gift size={17} strokeWidth={2.2} color="#fff" />
      </span>
      {!compact && (
        <span className="brand-word">
          GIFT <em>RUSH</em>
        </span>
      )}
    </span>
  )
}
