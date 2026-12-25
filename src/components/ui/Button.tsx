import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '@coss/ui/lib/utils'

/**
 * Адаптация Button с 21st.dev — @wensity/components/button (MIT):
 * варианты default/secondary/outline/ghost/destructive/link, размеры sm/default/lg/icon,
 * состояние загрузки и слоты под иконки с микродвижением.
 */
type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link'
type ButtonSize = 'sm' | 'default' | 'lg' | 'icon'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  leftIconMotion?: 'spin' | 'pop'
  rightIconMotion?: 'arrow' | 'pop'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'default',
    size = 'default',
    loading = false,
    disabled,
    leftIcon,
    rightIcon,
    leftIconMotion,
    rightIconMotion,
    children,
    type = 'button',
    ...props
  },
  ref,
) {
  const isDisabled = disabled || loading
  return (
    <button
      ref={ref}
      type={type}
      className={cn('ui-btn', `ui-btn--${variant}`, `ui-btn--${size}`, className)}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <LoaderCircle className="ui-btn__spinner" size={16} aria-hidden="true" />
      ) : leftIcon ? (
        <span
          className={cn(
            'ui-btn__icon',
            leftIconMotion === 'spin' && 'ui-btn__icon--spin',
            leftIconMotion === 'pop' && 'ui-btn__icon--pop',
          )}
          aria-hidden="true"
        >
          {leftIcon}
        </span>
      ) : null}
      {children ? <span className="ui-btn__label">{children}</span> : null}
      {rightIcon ? (
        <span
          className={cn(
            'ui-btn__icon',
            rightIconMotion === 'arrow' && 'ui-btn__icon--arrow',
            rightIconMotion === 'pop' && 'ui-btn__icon--pop',
          )}
          aria-hidden="true"
        >
          {rightIcon}
        </span>
      ) : null}
    </button>
  )
})
