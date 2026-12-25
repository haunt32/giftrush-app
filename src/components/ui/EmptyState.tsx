import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@coss/ui/lib/utils'

/**
 * Пустое состояние в духе Empty с 21st.dev — @shadcn/components/empty:
 * Empty / EmptyHeader / EmptyMedia / EmptyTitle / EmptyDescription / EmptyContent.
 */
export function EmptyState({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-empty', className)} {...props} />
}

export function EmptyHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-empty__header', className)} {...props} />
}

export function EmptyMedia({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn('ui-empty__media', className)} aria-hidden="true">
      {children}
    </span>
  )
}

export function EmptyTitle({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('ui-empty__title', className)} {...props} />
}

export function EmptyDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('ui-empty__description', className)} {...props} />
}

export function EmptyContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-empty__content', className)} {...props} />
}
