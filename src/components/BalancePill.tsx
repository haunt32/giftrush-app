import { useGame } from '@/state/GameContext'
import { CoinIcon } from './CoinIcon'
import { fmt } from '@/lib/format'
import { cn } from '@coss/ui/lib/utils'

interface BalancePillProps {
  className?: string
  interactive?: boolean
}

export function BalancePill({ className, interactive = true }: BalancePillProps) {
  const { state, pushToast } = useGame()
  if (!interactive) {
    return (
      <span className={cn('balance-pill', className)}>
        <CoinIcon size={17} />
        <span className="tabular">{fmt(state.balance)}</span>
      </span>
    )
  }
  return (
    <button
      type="button"
      className={cn('balance-pill balance-pill--button', className)}
      onClick={() => pushToast('Баланс монет: пополните запас из дохода коллекции')}
      aria-label={`Баланс: ${fmt(state.balance)} монет`}
    >
      <CoinIcon size={17} />
      <span className="tabular num-pop" key={Math.round(state.balance)}>
        {fmt(state.balance)}
      </span>
    </button>
  )
}
