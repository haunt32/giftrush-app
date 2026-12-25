export interface ProfileBackground {
  id: string
  name: string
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
  /** Сколько улучшений подарков нужно, чтобы открыть фон */
  unlockAt: number
}

export const PROFILE_BACKGROUNDS: ProfileBackground[] = [
  {
    id: 'graphite',
    name: 'Графит',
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
    from: '#7B45D6',
    to: '#1B0E33',
    bg: '#2E1B4D',
    panel: '#3A2360',
    ink: '#F6F0FF',
    muted: '#D0BEEA',
    line: 'rgba(255,255,255,0.16)',
    unlockAt: 8,
  },
]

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

export function backgroundById(id: string): ProfileBackground {
  return PROFILE_BACKGROUNDS.find((item) => item.id === id) ?? PROFILE_BACKGROUNDS[0]
}

export function accentById(id: string): ProfileAccent {
  return PROFILE_ACCENTS.find((item) => item.id === id) ?? PROFILE_ACCENTS[0]
}
