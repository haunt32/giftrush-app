/**
 * Стили 3D-карты профиля (Cards Shader Effect): 9 шейдерных пресетов.
 * `preset` — индекс в SHADER_PRESETS (shaders-map.tsx), `from` / `to` / `glow` — палитра
 * для свотчей и CSS-фолбэка, `unlockAt` — сколько улучшений подарков нужно для открытия.
 */
export interface CardDesign {
  id: string
  name: string
  /** Индекс пресета в SHADERS_MAP (0..8) */
  preset: number
  /** Сколько улучшений подарков нужно, чтобы открыть стиль */
  unlockAt: number
  from: string
  to: string
  glow: string
}

export const DEFAULT_CARD_DESIGN = 'acid'

export const CARD_DESIGNS: CardDesign[] = [
  {
    id: 'acid',
    name: 'Кислота',
    preset: 7,
    unlockAt: 0,
    from: '#cbf723',
    to: '#dd6526',
    glow: '#ffb04a',
  },
  {
    id: 'aurora',
    name: 'Аврора',
    preset: 0,
    unlockAt: 0,
    from: '#30c9ff',
    to: '#040733',
    glow: '#ff9f62',
  },
  {
    id: 'ice',
    name: 'Лёд',
    preset: 2,
    unlockAt: 0,
    from: '#ccf2ff',
    to: '#191921',
    glow: '#7d8fc4',
  },
  {
    id: 'neon',
    name: 'Неон',
    preset: 3,
    unlockAt: 1,
    from: '#ff2bd6',
    to: '#1a0533',
    glow: '#00ffe1',
  },
  {
    id: 'amethyst',
    name: 'Аметист',
    preset: 4,
    unlockAt: 3,
    from: '#a78bfa',
    to: '#1e1b4b',
    glow: '#f0abfc',
  },
  {
    id: 'sunset',
    name: 'Закат',
    preset: 1,
    unlockAt: 5,
    from: '#ff7a1a',
    to: '#170308',
    glow: '#ffd633',
  },
  {
    id: 'pine',
    name: 'Хвоя',
    preset: 6,
    unlockAt: 6,
    from: '#0a140e',
    to: '#12d32f',
    glow: '#61f533',
  },
  {
    id: 'sakura',
    name: 'Сакура',
    preset: 5,
    unlockAt: 8,
    from: '#f0cce5',
    to: '#ff4ffb',
    glow: '#ffb08f',
  },
  {
    id: 'pearl',
    name: 'Жемчуг',
    preset: 8,
    unlockAt: 10,
    from: '#c2d7ff',
    to: '#abbaff',
    glow: '#ffb08f',
  },
]

export function cardDesignById(id: string | undefined | null): CardDesign {
  return (
    CARD_DESIGNS.find((item) => item.id === id) ??
    CARD_DESIGNS.find((item) => item.id === DEFAULT_CARD_DESIGN) ??
    CARD_DESIGNS[0]
  )
}

/** Индекс пресета SHADERS_MAP для выбранного стиля. */
export function cardDesignPreset(id: string | undefined | null): number {
  return cardDesignById(id).preset
}

/** CSS-превью стиля для свотчей и миниатюр. */
export function cardDesignPreview(design: CardDesign): string {
  return [
    `radial-gradient(95% 120% at 78% 14%, ${design.glow} 0%, transparent 55%)`,
    `linear-gradient(135deg, ${design.from} 0%, ${design.to} 100%)`,
  ].join(', ')
}
