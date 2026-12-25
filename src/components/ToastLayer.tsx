import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { useGame } from '@/state/GameContext'

export function ToastLayer() {
  const { toasts, dismissToast } = useGame()
  if (toasts.length === 0) return null
  return (
    <div className="toast-layer" aria-live="polite">
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info
        const color =
          toast.tone === 'success'
            ? 'var(--win)'
            : toast.tone === 'error'
              ? 'var(--loss)'
              : 'var(--gold)'
        return (
          <button
            key={toast.id}
            type="button"
            className="toast pointer-events-auto"
            data-leaving={toast.leaving ? 'true' : undefined}
            onClick={() => dismissToast(toast.id)}
          >
            <Icon size={16} color={color} strokeWidth={2.2} />
            <span>{toast.text}</span>
          </button>
        )
      })}
    </div>
  )
}
