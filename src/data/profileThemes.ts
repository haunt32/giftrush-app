import { GIFT_FINISH_LABEL, type GiftFinish } from './catalog'

export interface ProfileBackground {
  id: string
  name: string
  /** Индекс WebGL-шейдера карты (0..8) из SHADERS_MAP. */
  shader: number
  /** Градиент карты: верхний левый угол */
  from: string
  /** Градиент карты: нижний правый угол */
  to: string
  /** Основной фон (для совместимости и превью) */
  bg: string
  /** Более светлая плоскость для внутренних блоков */
  panel: string
  /** Основной текст на фоне */
  ink: string
  /** Вторичный текст */
  muted: string
  /** Линии */
  line: string
  /** Сколько улучшений подарков нужно, чтобы открыть фон (0 — не зависит от прокачки) */
  unlockAt: number
  /** Если задано, фон открывается получением подарка с этой отделкой. */
  finish?: GiftFinish
}

export const PROFILE_BACKGROUNDS: ProfileBackground[] = [
  {
    id: 'graphite',
    name: 'Графит',
    shader: 0,
    from: '#2C3138',
    to: '#0C0D0F',
    bg: '#15171A',
    panel: '#1C1F23',
    ink: '#F6F6F3',
    muted: '#C3C7CD',
    line: 'rgba(255,255,255,0.14)',
    unlockAt: 0,
  },
  {
    id: 'wine',
    name: 'Бордо',
    shader: 8,
    from: '#6B1B2D',
    to: '#1F080E',
    bg: '#3A0F1A',
    panel: '#471522',
    ink: '#FCF3F3',
    muted: '#E3BEC4',
    line: 'rgba(255,255,255,0.16)',
    unlockAt: 0,
  },
  {
    id: 'forest',
    name: 'Хвоя',
    shader: 1,
    from: '#1F7A4C',
    to: '#082115',
    bg: '#0F3824',
    panel: '#164A31',
    ink: '#F1FAF4',
    muted: '#BBD9C7',
    line: 'rgba(255,255,255,0.16)',
    unlockAt: 1,
  },
  {
    id: 'cobalt',
    name: 'Ночь',
    shader: 5,
    from: '#2260C4',
    to: '#091730',
    bg: '#12305F',
    panel: '#1B3F77',
    ink: '#EEF4FC',
    muted: '#B7CBE8',
    line: 'rgba(255,255,255,0.16)',
    unlockAt: 3,
  },
  {
    id: 'amber',
    name: 'Янтарь',
    shader: 6,
    from: '#C27622',
    to: '#361A07',
    bg: '#4A2C10',
    panel: '#5B3714',
    ink: '#FFF5E6',
    muted: '#E8CDAA',
    line: 'rgba(255,255,255,0.16)',
    unlockAt: 5,
  },
  {
    id: 'myth',
    name: 'Мифика',
    shader: 2,
    from: '#7B45D6',
    to: '#1B0E33',
    bg: '#2E1B4D',
    panel: '#3A2360',
    ink: '#F6F0FF',
    muted: '#D0BEEA',
    line: 'rgba(255,255,255,0.16)',
    unlockAt: 8,
  },
  /* Фоны-подарки: открываются, когда в коллекции появляется вариант с отделкой. */
  {
    id: 'neon',
    name: 'Неон',
    finish: 'neon',
    shader: 7,
    from: '#18B6D8',
    to: '#1B0B3D',
    bg: '#081C2E',
    panel: '#0D2A40',
    ink: '#F2FBFF',
    muted: '#A9D2E8',
    line: 'rgba(130,220,255,0.22)',
    unlockAt: 0,
  },
  {
    id: 'gilded',
    name: 'Позолота',
    finish: 'gilded',
    shader: 3,
    from: '#D19A38',
    to: '#2B1705',
    bg: '#33210A',
    panel: '#422C0D',
    ink: '#FFF7E8',
    muted: '#E8CC9B',
    line: 'rgba(255,214,112,0.22)',
    unlockAt: 0,
  },
  {
    id: 'onyx',
    name: 'Оникс',
    finish: 'onyx',
    shader: 4,
    from: '#4A5565',
    to: '#050608',
    bg: '#101216',
    panel: '#191C22',
    ink: '#F5F7FB',
    muted: '#AEB7C5',
    line: 'rgba(190,205,230,0.18)',
    unlockAt: 0,
  },
  {
    id: 'royal',
    name: 'Роял',
    finish: 'royal',
    shader: 2,
    from: '#7650E0',
    to: '#150B33',
    bg: '#1D1242',
    panel: '#2A1B58',
    ink: '#F7F2FF',
    muted: '#CDBDEF',
    line: 'rgba(180,150,255,0.24)',
    unlockAt: 0,
  },
]

export const GIFT_FINISHES = Object.keys(GIFT_FINISH_LABEL) as GiftFinish[]

/** Открыт ли фон: обычные — по уровням прокачки, фоны-подарки — по полученной отделке. */
export function isBackgroundUnlocked(
  theme: ProfileBackground,
  upgradeLevels: number,
  unlockedFinishes: readonly GiftFinish[],
): boolean {
  if (theme.finish) return unlockedFinishes.includes(theme.finish)
  return theme.unlockAt <= upgradeLevels
}

/** Подпись заблокированного фона-подарка: какой подарок нужен. */
export function backgroundUnlockHint(theme: ProfileBackground): string {
  if (theme.finish) return `Подарок ${GIFT_FINISH_LABEL[theme.finish]}`
  return `Нужно ${theme.unlockAt} ур.`
}

export interface ProfileAccent {
  id: string
  name: string
  color: string
  /** Цвет текста на плашке акцента */
  ink: string
}

export const PROFILE_ACCENTS: ProfileAccent[] = [
  { id: 'lime', name: 'Лайм', color: '#D8FF3F', ink: '#0B0D08' },
  { id: 'gold', name: 'Золото', color: '#F2C14E', ink: '#0B0D08' },
  { id: 'mint', name: 'Мята', color: '#74E08B', ink: '#06210F' },
  { id: 'sky', name: 'Лазурь', color: '#7FAEFF', ink: '#0A1528' },
]

export const DEFAULT_PROFILE_BG = 'graphite'
export const DEFAULT_PROFILE_ACCENT = 'lime'
export const MAX_FEATURED_GIFTS = 3
/** Последний индекс дизайна 3D-карты (0..8) — совпадает с длиной SHADERS_MAP. */
export const MAX_CARD_DESIGN_INDEX = 8

/** Валидирует индекс дизайна карты из состояния или localStorage; null — значение не подходит. */
export function designIndexOrNull(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null
  if (value < 0 || value > MAX_CARD_DESIGN_INDEX) return null
  return value
}

export function backgroundById(id: string): ProfileBackground {
  return PROFILE_BACKGROUNDS.find((item) => item.id === id) ?? PROFILE_BACKGROUNDS[0]
}

export function accentById(id: string): ProfileAccent {
  return PROFILE_ACCENTS.find((item) => item.id === id) ?? PROFILE_ACCENTS[0]
}
