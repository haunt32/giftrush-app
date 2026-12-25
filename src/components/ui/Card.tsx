import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@coss/ui/lib/utils'

/**
 * Адаптация Card с 21st.dev — @wensity/components/card (MIT):
 * Card / CardHeader / CardTitle / CardDescription / CardContent / CardFooter / CardMedia.
 */
export function Card({
  className,
  interactive = false,
  ...props
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return <div className={cn('ui-card', interactive && 'ui-card--interactive', className)} {...props} />
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-card__header', className)} {...props} />
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('ui-card__title', className)} {...props} />
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('ui-card__description', className)} {...props} />
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-card__content', className)} {...props} />
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-card__footer', className)} {...props} />
}

export function CardMedia({
  className,
  children,
  hoverZoom = false,
}: {
  className?: string
  children: ReactNode
  hoverZoom?: boolean
}) {
  return (
    <div className={cn('ui-card__media', hoverZoom && 'ui-card__media--zoom', className)}>
      {children}
    </div>
  )
}
