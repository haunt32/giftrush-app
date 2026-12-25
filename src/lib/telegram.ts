/** Аккуратные вызовы Telegram WebApp API: в обычном браузере молча игнорируются. */

interface TelegramHaptics {
  impactOccurred?: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void
  notificationOccurred?: (type: 'error' | 'success' | 'warning') => void
  selectionChanged?: () => void
}

interface TelegramWebApp {
  HapticFeedback?: TelegramHaptics
  ready?: () => void
  expand?: () => void
  setHeaderColor?: (color: string) => void
}

function app(): TelegramWebApp | undefined {
  return (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp
}

export function haptic(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'light'): void {
  try {
    app()?.HapticFeedback?.impactOccurred?.(style)
  } catch {
    /* noop */
  }
}

export function hapticNotify(type: 'error' | 'success' | 'warning'): void {
  try {
    app()?.HapticFeedback?.notificationOccurred?.(type)
  } catch {
    /* noop */
  }
}

export function initTelegram(): void {
  try {
    app()?.ready?.()
    app()?.expand?.()
    app()?.setHeaderColor?.('#08080b')
  } catch {
    /* noop */
  }
}
