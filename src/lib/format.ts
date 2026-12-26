const nbsp = /\u00A0/g

/** 12450 → «12 450» */
export function fmt(value: number): string {
  return Math.round(value)
    .toLocaleString('ru-RU')
    .replace(nbsp, ' ')
}

/** 12450 → «+12 450», −500 → «−500» */
export function fmtSigned(value: number): string {
  const rounded = Math.round(value)
  if (rounded === 0) return '0'
  return `${rounded > 0 ? '+' : '−'}${fmt(Math.abs(rounded))}`
}

/** 1 240 500 → «1,24 млн», 486 300 → «486 тыс.» */
export function fmtShort(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1_000_000) {
    const n = (abs / 1_000_000).toFixed(2).replace('.', ',').replace(/,?0+$/, '')
    return `${value < 0 ? '−' : ''}${n} млн`
  }
  if (abs >= 100_000) {
    return `${value < 0 ? '−' : ''}${fmt(Math.round(abs / 1000))} тыс.`
  }
  return fmt(value)
}

export function plural(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return forms[2]
  if (last > 1 && last < 5) return forms[1]
  if (last === 1) return forms[0]
  return forms[2]
}

export function coinWord(n: number): string {
  return plural(n, ['монета', 'монеты', 'монет'])
}

export function giftWord(n: number): string {
  return plural(n, ['подарок', 'подарка', 'подарков'])
}

/** 1.8 → «×1,8» */
export function fmtMultiplier(value: number): string {
  return `×${value.toFixed(2).replace('.', ',').replace(/,?0+$/, '')}`
}

/** 0.0168 → «1,68%» */
export function pct(value: number): string {
  if (value >= 10) return `${Math.round(value)}%`
  if (value >= 1) return `${value.toFixed(1).replace('.', ',').replace(/,0$/, '')}%`
  return `${value.toFixed(2).replace('.', ',').replace(/,?0+$/, '')}%`
}

/**
 * Стабильные последние 4 цифры «номера» карты из @handle: номер не должен
 * меняться, когда игрок забирает награду или тратит монеты.
 */
export function cardLast4(seed: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return String(1000 + ((hash >>> 0) % 9000))
}
