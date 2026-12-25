import { fmt } from '@/lib/format'
import { CoinIcon } from './CoinIcon'

const PRESETS = [100, 500, 1000, 2500]

interface StakeSelectorProps {
  value: number
  onChange: (value: number) => void
  balance: number
  disabled?: boolean
}

export function StakeSelector({ value, onChange, balance, disabled = false }: StakeSelectorProps) {
  const max = Math.max(0, Math.floor(balance))
  const maxIsPreset = PRESETS.includes(max)
  const maxActive = max > 0 && value === max && !maxIsPreset
  const activePreset = maxActive ? null : PRESETS.includes(value) ? value : null

  return (
    <section className="stake" aria-label="Ставка">
      <div className="stake__head">
        <span className="t-label text-[var(--ink)]">Ставка</span>
        <span className="stake__balance">
          Баланс: <span className="font-semibold text-[var(--ink)] tabular">{fmt(balance)}</span>
        </span>
      </div>

      <div className="stake__value">
        <span className="stake__value-label">Сумма ставки</span>
        <span className="stake__value-num">
          <CoinIcon size={18} />
          {fmt(value)}
        </span>
      </div>

      <div className="stake__presets">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className="stake-option"
            data-active={activePreset === preset ? 'true' : undefined}
            aria-pressed={activePreset === preset}
            disabled={disabled || preset > max}
            onClick={() => onChange(preset)}
          >
            {fmt(preset)}
          </button>
        ))}
        <button
          type="button"
          className="stake-option"
          data-active={maxActive ? 'true' : undefined}
          aria-pressed={maxActive}
          disabled={disabled || max <= 0}
          onClick={() => onChange(max)}
        >
          Макс
        </button>
      </div>
    </section>
  )
}
