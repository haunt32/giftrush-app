import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { BalancePill } from './BalancePill'

interface SubHeaderProps {
  title: string
  subtitle?: string
  onBack: () => void
  backDisabled?: boolean
  right?: ReactNode
  showBalance?: boolean
}

export function SubHeader({
  title,
  subtitle,
  onBack,
  backDisabled = false,
  right,
  showBalance = true,
}: SubHeaderProps) {
  return (
    <header className="topbar">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          className="back-btn shrink-0"
          onClick={onBack}
          disabled={backDisabled}
          aria-label="Назад"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="font-display truncate text-[20px] leading-tight font-semibold text-[var(--ink)]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 truncate text-[12px] leading-snug text-[var(--muted)]">{subtitle}</p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        {showBalance ? <BalancePill /> : null}
      </div>
    </header>
  )
}
