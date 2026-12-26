import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@coss/ui/lib/utils'

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  /** Доступное имя, если видимая подпись слишком короткая (например, «×3»). */
  ariaLabel?: string
  icon?: ReactNode
}

interface SegmentedProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: SegmentedOption<T>[]
  ariaLabel: string
  size?: 'sm' | 'md'
  className?: string
  disabled?: boolean
}

/**
 * Сегментированный переключатель с белой «пилюлей», которая скользит к
 * активному сегменту (transform, 260 ms ease-out). Классы .seg/.seg-btn
 * сохранены, поэтому стили и e2e-селекторы остались прежними.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  size = 'md',
  className,
  disabled = false,
}: SegmentedProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  return (
    <div
      className={cn('seg seg--full', size === 'sm' && 'seg--sm', disabled && 'seg--disabled', className)}
      role="group"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      style={{ '--seg-index': activeIndex, '--seg-count': options.length } as CSSProperties}
    >
      <span className="seg__thumb" aria-hidden="true" />
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            className="seg-btn"
            aria-label={option.ariaLabel}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => {
              if (!disabled) onChange(option.value)
            }}
          >
            {option.icon}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
