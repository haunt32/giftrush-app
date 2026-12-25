import type { ReactNode } from 'react'
import {
  Dialog,
  DialogBackdrop,
  DialogPortal,
  DialogPrimitive,
  DialogViewport,
} from '@coss/ui/components/dialog'
import { cn } from '@coss/ui/lib/utils'
import { useGame } from '@/state/GameContext'

interface PhoneDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  className?: string
  closeDisabled?: boolean
  labelledBy?: string
}

/**
 * Нижний лист внутри рамки телефона: портал в phone-layer,
 * построен на примитивах Coss UI Dialog (Base UI).
 */
export function PhoneDialog({
  open,
  onOpenChange,
  children,
  className,
  closeDisabled = false,
  labelledBy,
}: PhoneDialogProps) {
  const { portalEl } = useGame()
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && closeDisabled) return
        onOpenChange(next)
      }}
    >
      <DialogPortal container={portalEl ?? undefined}>
        <DialogBackdrop className="sheet-backdrop" />
        <DialogViewport className="sheet-viewport">
          <DialogPrimitive.Popup
            className={cn('sheet-popup', className)}
            aria-labelledby={labelledBy}
          >
            <div className="sheet-grabber" aria-hidden="true" />
            {children}
          </DialogPrimitive.Popup>
        </DialogViewport>
      </DialogPortal>
    </Dialog>
  )
}
