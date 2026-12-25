import type { ReactNode } from 'react'
import { cn } from '@coss/ui/lib/utils'
import { BalancePill } from './BalancePill'

interface ScreenHeaderProps {
  title?: string
  subtitle?: string
  right?: ReactNode
  showBalance?: boolean
  className?: string
}

export function ScreenHeader({
  title,
  subtitle,
  right,
  showBalance = true,
  className,
}: ScreenHeaderProps) {
  return (
    <header className={cn('topbar', className)}>
      <div className="min-w-0">
        {title ? <h1 className="topbar__title">{title}</h1> : null}
        {subtitle ? <p className="topbar__sub">{subtitle}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        {showBalance ? <BalancePill /> : null}
      </div>
    </header>
  )
}
