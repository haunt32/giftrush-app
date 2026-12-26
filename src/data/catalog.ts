import giftsJson from './gifts.json'

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic'

export interface Gift {
  id: string
  name: string
  ton: number
  value: number
  income: number
  rarity: Rarity
  /** Для вариантов: id базовой модели, чей арт используется. */
  artId?: string
  /** Для вариантов: id базового подарка. */
  variantOf?: string
  /** Отделка модели: neon | gilded | onyx | royal. */
  finish?: GiftFinish
}

export type GiftFinish = 'neon' | 'gilded' | 'onyx' | 'royal'

export const GIFT_FINISH_LABEL: Record<GiftFinish, string> = {
  neon: 'Neon',
  gilded: 'Gilded',
  onyx: 'Onyx',
  royal: 'Royal',
}

export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic']

/** 119 базовых подарков из Telegram-каталога. */
export const BASE_GIFTS: Gift[] = giftsJson as Gift[]

interface VariantSpec {
  finish: GiftFinish
  label: string
  multiplier: number
  rarityUp: number
  incomeFactor: number
}

/**
 * Как в Telegram: одна и та же модель в разном фоне и отделке стоит по-разному.
 * Neon — ×1.35, Gilded — ×2.1, Onyx (чёрный фон) — ×3.4, Royal — ×5.2.
 */
const VARIANT_SPECS: VariantSpec[] = [
  { finish: 'neon', label: GIFT_FINISH_LABEL.neon, multiplier: 1.35, rarityUp: 0, incomeFactor: 1.2 },
  { finish: 'gilded', label: GIFT_FINISH_LABEL.gilded, multiplier: 2.1, rarityUp: 1, incomeFactor: 1.7 },
  { finish: 'onyx', label: GIFT_FINISH_LABEL.onyx, multiplier: 3.4, rarityUp: 2, incomeFactor: 2.4 },
  { finish: 'royal', label: GIFT_FINISH_LABEL.royal, multiplier: 5.2, rarityUp: 3, incomeFactor: 3.4 },
]

/** 14 моделей × 4 отделки = 56 вариантов; всего в каталоге 175 подарков. */
const VARIANT_BASE_IDS = [
  'ice_cream',
  'jester_hat',
  'light_sword',
  'crystal_ball',
  'eternal_rose',
  'toy_bear',
  'kissed_frog',
  'loot_bag',
  'scared_cat',
  'heroic_helmet',
  'precious_peach',
  'durovs_cap',
  'heart_locket',
  'plush_pepe',
]

function buildVariants(): Gift[] {
  const result: Gift[] = []
  for (const baseId of VARIANT_BASE_IDS) {
    const base = BASE_GIFTS.find((gift) => gift.id === baseId)
    if (!base) continue
    const baseRarity = RARITY_ORDER.indexOf(base.rarity)
    for (const spec of VARIANT_SPECS) {
      result.push({
        id: `${base.id}__${spec.finish}`,
        name: `${base.name} · ${spec.label}`,
        ton: Math.round(base.ton * spec.multiplier * 100) / 100,
        value: Math.round(base.value * spec.multiplier),
        income: Math.max(1, Math.round(base.income * spec.incomeFactor)),
        rarity: RARITY_ORDER[Math.min(RARITY_ORDER.length - 1, baseRarity + spec.rarityUp)],
        artId: base.id,
        variantOf: base.id,
        finish: spec.finish,
      })
    }
  }
  return result
}

export const GIFT_VARIANTS: Gift[] = buildVariants()
export const GIFTS: Gift[] = [...BASE_GIFTS, ...GIFT_VARIANTS]
export const GIFT_MAP: Record<string, Gift> = Object.fromEntries(
  GIFTS.map((gift) => [gift.id, gift]),
)

export function getGift(id: string): Gift {
  const gift = GIFT_MAP[id]
  if (!gift) throw new Error(`Unknown gift: ${id}`)
  return gift
}

export function giftsByRarity(rarity: Rarity): Gift[] {
  return GIFTS.filter((gift) => gift.rarity === rarity)
}

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Обычный',
  rare: 'Редкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
  mythic: 'Мифический',
}

/** Родительный падеж множественного числа: «50% эпических». */
export const RARITY_GENITIVE_PLURAL: Record<Rarity, string> = {
  common: 'обычных',
  rare: 'редких',
  epic: 'эпических',
  legendary: 'легендарных',
  mythic: 'мифических',
}

export const GIFT_IMAGE = (id: string) => `/gifts/${GIFT_MAP[id]?.artId ?? id}.webp`

/* ------------------------------------------------------------------ */
/*  Кейсы                                                              */
/* ------------------------------------------------------------------ */

export interface CaseTierGroup {
  key: string
  label: string
  rarity: Rarity
  weight: number
  giftIds: string[]
  giftWeights?: Record<string, number>
}

export interface CasePointsOutcome {
  /** Сколько очков клуба получит игрок вместо подарка. */
  points: number
  /** Вес исхода в процентах (в сумме с группами подарков даёт 100). */
  weight: number
}

export interface CaseAccent {
  /** Фирменный цвет кейса: используется в обводке, деталях и подписях. */
  color: string
}

export interface CaseDef {
  id: string
  name: string
  tagline: string
  price: number
  accent: CaseAccent
  visualGiftIds: string[]
  heroGiftId: string
  groups: CaseTierGroup[]
  /** «Пустые» исходы: вместо подарка игрок получает только очки. Есть в каждом кейсе. */
  pointsOutcomes: CasePointsOutcome[]
}

/**
 * Базовые подарки редкости для пулов кейсов: 119 исходных моделей.
 * Варианты (Neon/Gilded/Onyx/Royal) в кейсы не входят — они выпадают из крафта,
 * апгрейда и «Прыжка Кальмы», чтобы не раздувать веса и сохранять баланс кейсов.
 */
function idsOf(rarity: Rarity): string[] {
  return BASE_GIFTS.filter((gift) => gift.rarity === rarity).map((gift) => gift.id)
}

/**
 * Мифические пулы с разным весом Plush Pepe (858 700):
 * top — сдержанный, high2 — максимальный риск/джекпот для дорогих кейсов.
 */
const MYTHIC_POOLS = {
  top: {
    ids: ['durovs_cap', 'heart_locket', 'algorithm_cup', 'intelligence_cup', 'plush_pepe'],
    weights: { durovs_cap: 40, heart_locket: 24, algorithm_cup: 15, intelligence_cup: 13, plush_pepe: 8 },
  },
  mid: {
    ids: ['durovs_cap', 'heart_locket', 'algorithm_cup', 'intelligence_cup', 'plush_pepe'],
    weights: { durovs_cap: 30, heart_locket: 25, algorithm_cup: 20, intelligence_cup: 15, plush_pepe: 10 },
  },
  high: {
    ids: ['durovs_cap', 'heart_locket', 'algorithm_cup', 'intelligence_cup', 'plush_pepe'],
    weights: { durovs_cap: 20, heart_locket: 18, algorithm_cup: 14, intelligence_cup: 10, plush_pepe: 38 },
  },
  high2: {
    ids: ['durovs_cap', 'heart_locket', 'algorithm_cup', 'intelligence_cup', 'plush_pepe'],
    weights: { durovs_cap: 16, heart_locket: 16, algorithm_cup: 12, intelligence_cup: 8, plush_pepe: 48 },
  },
} as const

type MythicPoolKey = keyof typeof MYTHIC_POOLS

function mythicGroup(weight: number, pool: MythicPoolKey): CaseTierGroup {
  const def = MYTHIC_POOLS[pool]
  return {
    key: `mythic_${pool}`,
    label: 'Мифические',
    rarity: 'mythic',
    weight,
    giftIds: [...def.ids],
    giftWeights: { ...def.weights },
  }
}

function points(items: [points: number, weight: number][]): CasePointsOutcome[] {
  return items.map(([value, weight]) => ({ points: value, weight }))
}

/**
 * 16 кейсов по возрастанию цены. В каждом есть исходы «только очки» (100–500),
 * поэтому даже дорогой кейс может не вернуть ничего, кроме утешительных очков.
 * Сумма весов групп и pointsOutcomes у каждого кейса равна 100.
 */
export const CASES: CaseDef[] = [
  {
    id: 'starter',
    name: 'Старт',
    tagline: 'Первый шаг в коллекции',
    price: 1000,
    accent: { color: '#5BB9A6' },
    visualGiftIds: ['bday_candle', 'jester_hat', 'berry_box'],
    heroGiftId: 'berry_box',
    groups: [
      { key: 'common', label: 'Обычные', rarity: 'common', weight: 41.48, giftIds: idsOf('common') },
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 33.52, giftIds: idsOf('rare') },
    ],
    pointsOutcomes: points([[100, 12], [150, 8], [200, 5]]),
  },
  {
    id: 'iskra',
    name: 'Искра',
    tagline: 'Лёгкий старт с шансом на эпик',
    price: 1500,
    accent: { color: '#FFB347' },
    visualGiftIds: ['jester_hat', 'bday_candle', 'crystal_ball'],
    heroGiftId: 'jester_hat',
    groups: [
      { key: 'common', label: 'Обычные', rarity: 'common', weight: 25, giftIds: idsOf('common') },
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 45, giftIds: idsOf('rare') },
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 4, giftIds: idsOf('epic') },
    ],
    pointsOutcomes: points([[100, 13], [150, 8], [200, 5]]),
  },
  {
    id: 'cyber_cat',
    name: 'Кибер-кот',
    tagline: 'Неон, редкие и эпические подарки',
    price: 3000,
    accent: { color: '#35D0C0' },
    visualGiftIds: ['scared_cat', 'crystal_ball', 'eternal_rose'],
    heroGiftId: 'scared_cat',
    groups: [
      { key: 'common', label: 'Обычные', rarity: 'common', weight: 8, giftIds: idsOf('common') },
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 43, giftIds: idsOf('rare') },
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 18, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 3, giftIds: idsOf('legendary') },
    ],
    pointsOutcomes: points([[100, 13], [200, 10], [300, 5]]),
  },
  {
    id: 'pixel',
    name: 'Пиксель',
    tagline: 'Цифровой свет и редкие эпики',
    price: 4000,
    accent: { color: '#5EEAD4' },
    visualGiftIds: ['jester_hat', 'crystal_ball', 'toy_bear'],
    heroGiftId: 'crystal_ball',
    groups: [
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 32.7, giftIds: idsOf('rare') },
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 33.3, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 4, giftIds: idsOf('legendary') },
    ],
    pointsOutcomes: points([[100, 14], [200, 10], [300, 6]]),
  },
  {
    id: 'neon',
    name: 'Неон',
    tagline: 'Редкие и эпические подарки',
    price: 5000,
    accent: { color: '#6E9BE8' },
    visualGiftIds: ['eternal_rose', 'crystal_ball', 'toy_bear'],
    heroGiftId: 'crystal_ball',
    groups: [
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 15.75, giftIds: idsOf('rare') },
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 52.25, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 4, giftIds: idsOf('legendary') },
    ],
    pointsOutcomes: points([[100, 13], [200, 10], [300, 5]]),
  },
  {
    id: 'midnight',
    name: 'Полночь',
    tagline: 'Тёмная коллекция и редкие эпики',
    price: 7500,
    accent: { color: '#8B7CF6' },
    visualGiftIds: ['scared_cat', 'eternal_rose', 'loot_bag'],
    heroGiftId: 'scared_cat',
    groups: [
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 7, giftIds: idsOf('rare') },
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 43, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 19, giftIds: idsOf('legendary') },
    ],
    pointsOutcomes: points([[100, 14], [200, 10], [300, 7]]),
  },
  {
    id: 'sakura',
    name: 'Сакура',
    tagline: 'Нежные лепестки и крупные эпики',
    price: 9000,
    accent: { color: '#F9A8D4' },
    visualGiftIds: ['eternal_rose', 'toy_bear', 'crystal_ball'],
    heroGiftId: 'eternal_rose',
    groups: [
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 6, giftIds: idsOf('rare') },
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 32.5, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 29.5, giftIds: idsOf('legendary') },
    ],
    pointsOutcomes: points([[100, 14], [200, 11], [300, 7]]),
  },
  {
    id: 'gold_rush',
    name: 'Золотая лихорадка',
    tagline: 'Эпики, легенды и первый мифический шанс',
    price: 12500,
    accent: { color: '#F2C14E' },
    visualGiftIds: ['loot_bag', 'precious_peach', 'nail_bracelet'],
    heroGiftId: 'loot_bag',
    groups: [
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 40, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 25, giftIds: idsOf('legendary') },
      mythicGroup(2, 'top'),
    ],
    pointsOutcomes: points([[100, 14], [200, 11], [300, 8]]),
  },
  {
    id: 'mirage',
    name: 'Мираж',
    tagline: 'Эпики, легенды и мифический шанс',
    price: 15000,
    accent: { color: '#C4B5FD' },
    visualGiftIds: ['toy_bear', 'kissed_frog', 'scared_cat'],
    heroGiftId: 'toy_bear',
    groups: [
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 33.5, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 29.5, giftIds: idsOf('legendary') },
      mythicGroup(3, 'top'),
    ],
    pointsOutcomes: points([[100, 15], [200, 11], [300, 8]]),
  },
  {
    id: 'legend',
    name: 'Легенда',
    tagline: 'Легенды и шанс на миф',
    price: 20000,
    accent: { color: '#E8B45A' },
    visualGiftIds: ['loot_bag', 'scared_cat', 'heroic_helmet'],
    heroGiftId: 'scared_cat',
    groups: [
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 13.4, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 49.6, giftIds: idsOf('legendary') },
      mythicGroup(4, 'top'),
    ],
    pointsOutcomes: points([[100, 13], [200, 11], [300, 9]]),
  },
  {
    id: 'dragon',
    name: 'Драконье логово',
    tagline: 'Легендарные сокровища и мифический джекпот',
    price: 25000,
    accent: { color: '#FF7A45' },
    visualGiftIds: ['heroic_helmet', 'precious_peach', 'scared_cat'],
    heroGiftId: 'heroic_helmet',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 58, giftIds: idsOf('legendary') },
      mythicGroup(6, 'top'),
    ],
    pointsOutcomes: points([[100, 15], [200, 12], [500, 9]]),
  },
  {
    id: 'volcano',
    name: 'Вулкан',
    tagline: 'Раскалённые легенды и мифический куш',
    price: 30000,
    accent: { color: '#FB7185' },
    visualGiftIds: ['heroic_helmet', 'precious_peach', 'scared_cat'],
    heroGiftId: 'heroic_helmet',
    groups: [
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 12, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 42, giftIds: idsOf('legendary') },
      mythicGroup(10, 'top'),
    ],
    pointsOutcomes: points([[100, 15], [200, 12], [500, 9]]),
  },
  {
    id: 'orbit',
    name: 'Орбита',
    tagline: 'Космические легенды и мифические подарки',
    price: 35000,
    accent: { color: '#5B8CFF' },
    visualGiftIds: ['astral_shard', 'crystal_ball', 'durovs_cap'],
    heroGiftId: 'astral_shard',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 50, giftIds: idsOf('legendary') },
      mythicGroup(12, 'top'),
    ],
    pointsOutcomes: points([[100, 16], [200, 13], [500, 9]]),
  },
  {
    id: 'aurora',
    name: 'Северное сияние',
    tagline: 'Ледяные легенды и мифические подарки',
    price: 45000,
    accent: { color: '#5EEAD4' },
    visualGiftIds: ['astral_shard', 'heart_locket', 'durovs_cap'],
    heroGiftId: 'astral_shard',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 45, giftIds: idsOf('legendary') },
      mythicGroup(17, 'top'),
    ],
    pointsOutcomes: points([[100, 16], [200, 13], [500, 9]]),
  },
  {
    id: 'crown',
    name: 'Корона',
    tagline: 'Больше мифических подарков за ставку',
    price: 50000,
    accent: { color: '#F5C542' },
    visualGiftIds: ['durovs_cap', 'heart_locket', 'loot_bag'],
    heroGiftId: 'heart_locket',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 40, giftIds: idsOf('legendary') },
      mythicGroup(20, 'top'),
    ],
    pointsOutcomes: points([[100, 17], [200, 14], [500, 9]]),
  },
  {
    id: 'mythic',
    name: 'Мифический',
    tagline: 'Внутри — Plush Pepe',
    price: 60000,
    accent: { color: '#F2637A' },
    visualGiftIds: ['heart_locket', 'durovs_cap', 'plush_pepe'],
    heroGiftId: 'plush_pepe',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 36, giftIds: idsOf('legendary') },
      mythicGroup(26, 'top'),
    ],
    pointsOutcomes: points([[100, 15], [200, 13], [300, 10]]),
  },
  {
    id: 'ice_abyss',
    name: 'Ледяная бездна',
    tagline: 'Ледяные легенды и мифический куш',
    price: 75000,
    accent: { color: '#7DD3FC' },
    visualGiftIds: ['heart_locket', 'durovs_cap', 'snow_mittens'],
    heroGiftId: 'heart_locket',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 28, giftIds: idsOf('legendary') },
      mythicGroup(30, 'mid'),
    ],
    pointsOutcomes: points([[100, 17], [200, 14], [500, 11]]),
  },
  {
    id: 'crystal_storm',
    name: 'Кристальный шторм',
    tagline: 'Кристаллы, кубки и мифический шторм',
    price: 90000,
    accent: { color: '#93C5FD' },
    visualGiftIds: ['intelligence_cup', 'algorithm_cup', 'heart_locket'],
    heroGiftId: 'intelligence_cup',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 20, giftIds: idsOf('legendary') },
      mythicGroup(38, 'mid'),
    ],
    pointsOutcomes: points([[100, 17], [200, 14], [500, 11]]),
  },
  {
    id: 'phoenix',
    name: 'Пламя Феникса',
    tagline: 'Риск 44% и шанс на Plush Pepe',
    price: 100000,
    accent: { color: '#FF8A3D' },
    visualGiftIds: ['intelligence_cup', 'heroic_helmet', 'precious_peach'],
    heroGiftId: 'intelligence_cup',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 15, giftIds: idsOf('legendary') },
      mythicGroup(41, 'mid'),
    ],
    pointsOutcomes: points([[100, 18], [200, 15], [500, 11]]),
  },
  {
    id: 'eclipse',
    name: 'Затмение',
    tagline: 'Тёмная сторона мифических подарков',
    price: 120000,
    accent: { color: '#818CF8' },
    visualGiftIds: ['durovs_cap', 'heart_locket', 'algorithm_cup'],
    heroGiftId: 'durovs_cap',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 32, giftIds: idsOf('legendary') },
      mythicGroup(24, 'high'),
    ],
    pointsOutcomes: points([[100, 18], [200, 15], [500, 11]]),
  },
  {
    id: 'diamond_throne',
    name: 'Алмазный трон',
    tagline: 'Трон из мифических подарков',
    price: 140000,
    accent: { color: '#67E8F9' },
    visualGiftIds: ['algorithm_cup', 'heart_locket', 'durovs_cap'],
    heroGiftId: 'algorithm_cup',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 26, giftIds: idsOf('legendary') },
      mythicGroup(28, 'high'),
    ],
    pointsOutcomes: points([[100, 19], [200, 15], [500, 12]]),
  },
  {
    id: 'karma_ash',
    name: 'Пепел Кальмы',
    tagline: 'Почти половина исходов — только очки',
    price: 150000,
    accent: { color: '#B06CFF' },
    visualGiftIds: ['plush_pepe', 'intelligence_cup', 'heart_locket'],
    heroGiftId: 'plush_pepe',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 22, giftIds: idsOf('legendary') },
      mythicGroup(30, 'high'),
    ],
    pointsOutcomes: points([[100, 20], [200, 16], [500, 12]]),
  },
  {
    id: 'titan',
    name: 'Титан',
    tagline: 'Исполинский куш и почти половина риска',
    price: 175000,
    accent: { color: '#F59E0B' },
    visualGiftIds: ['plush_pepe', 'heroic_helmet', 'precious_peach'],
    heroGiftId: 'plush_pepe',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 22, giftIds: idsOf('legendary') },
      mythicGroup(30, 'high2'),
    ],
    pointsOutcomes: points([[100, 20], [200, 16], [500, 12]]),
  },
  {
    id: 'grand_prix',
    name: 'Гран-при',
    tagline: '50 на 50: подарок или только очки',
    price: 200000,
    accent: { color: '#D8FF3F' },
    visualGiftIds: ['plush_pepe', 'heart_locket', 'algorithm_cup'],
    heroGiftId: 'plush_pepe',
    groups: [
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 16, giftIds: idsOf('legendary') },
      mythicGroup(34, 'high2'),
    ],
    pointsOutcomes: points([[100, 22], [200, 16], [500, 12]]),
  },
]

export const CASE_MAP: Record<string, CaseDef> = Object.fromEntries(
  CASES.map((item) => [item.id, item]),
)

export interface CaseGiftDrop {
  kind: 'gift'
  id: string
  gift: Gift
  /** вероятность в процентах (0–100) */
  chance: number
}

export interface CasePointsDrop {
  kind: 'points'
  id: string
  points: number
  /** вероятность в процентах (0–100) */
  chance: number
}

export type CaseDrop = CaseGiftDrop | CasePointsDrop

export type CaseRoll =
  | { kind: 'gift'; gift: Gift }
  | { kind: 'points'; points: number }

function caseTotalWeight(caseDef: CaseDef): number {
  const giftWeight = caseDef.groups.reduce((acc, group) => acc + group.weight, 0)
  const pointsWeight = caseDef.pointsOutcomes.reduce((acc, outcome) => acc + outcome.weight, 0)
  return giftWeight + pointsWeight
}

/** Полный пул кейса: подарки по убыванию стоимости, затем исходы «только очки». */
export function caseDrops(caseDef: CaseDef): CaseDrop[] {
  const total = caseTotalWeight(caseDef)
  const drops: CaseDrop[] = []
  for (const group of caseDef.groups) {
    const rawWeights = group.giftIds.map((id) => group.giftWeights?.[id] ?? 1)
    const sum = rawWeights.reduce((acc, w) => acc + w, 0)
    group.giftIds.forEach((id, index) => {
      const within = rawWeights[index] / sum
      drops.push({
        kind: 'gift',
        id: getGift(id).id,
        gift: getGift(id),
        chance: (group.weight / total) * within * 100,
      })
    })
  }
  for (const outcome of caseDef.pointsOutcomes) {
    drops.push({
      kind: 'points',
      id: `points-${outcome.points}`,
      points: outcome.points,
      chance: (outcome.weight / total) * 100,
    })
  }
  drops.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'gift' ? -1 : 1
    if (a.kind === 'gift' && b.kind === 'gift') return b.gift.value - a.gift.value
    return (b as CasePointsDrop).points - (a as CasePointsDrop).points
  })
  return drops
}

export function caseGiftDrops(caseDef: CaseDef): CaseGiftDrop[] {
  return caseDrops(caseDef).filter((drop): drop is CaseGiftDrop => drop.kind === 'gift')
}

export function casePointsDrops(caseDef: CaseDef): CasePointsDrop[] {
  return caseDrops(caseDef).filter((drop): drop is CasePointsDrop => drop.kind === 'points')
}

/** Суммарный шанс «пустого» исхода: вместо подарка игрок получает только очки. */
export function casePointsChance(caseDef: CaseDef): number {
  return casePointsDrops(caseDef).reduce((acc, drop) => acc + drop.chance, 0)
}

/** Матожидание кейса в монетах: очки клуба не входят в RTP и считаются бонусом сверху. */
export function caseExpectedValue(caseDef: CaseDef): number {
  return caseGiftDrops(caseDef).reduce((acc, drop) => acc + (drop.chance / 100) * drop.gift.value, 0)
}

/** Вероятность получить подарок не ниже указанной редкости. */
export function caseChanceFrom(caseDef: CaseDef, minRarity: Rarity): number {
  const minIndex = RARITY_ORDER.indexOf(minRarity)
  return caseGiftDrops(caseDef)
    .filter((drop) => RARITY_ORDER.indexOf(drop.gift.rarity) >= minIndex)
    .reduce((acc, drop) => acc + drop.chance, 0)
}

function rollGiftFromGroup(chosen: CaseTierGroup, rng: () => number): Gift {
  const weights = chosen.giftIds.map((id) => chosen.giftWeights?.[id] ?? 1)
  const groupTotal = weights.reduce((acc, w) => acc + w, 0)
  let giftCursor = rng() * groupTotal
  for (let i = 0; i < chosen.giftIds.length; i++) {
    giftCursor -= weights[i]
    if (giftCursor < 0) return getGift(chosen.giftIds[i])
  }
  return getGift(chosen.giftIds[chosen.giftIds.length - 1])
}

/**
 * Случайный исход кейса по весам. Сначала бросается общий вес подарков,
 * затем исходы «только очки» — они не попадают в инвентарь и не учитываются в RTP.
 */
export function rollCase(caseDef: CaseDef, rng: () => number = Math.random): CaseRoll {
  const total = caseTotalWeight(caseDef)
  let cursor = rng() * total
  for (const group of caseDef.groups) {
    cursor -= group.weight
    if (cursor < 0) return { kind: 'gift', gift: rollGiftFromGroup(group, rng) }
  }
  for (const outcome of caseDef.pointsOutcomes) {
    cursor -= outcome.weight
    if (cursor < 0) return { kind: 'points', points: outcome.points }
  }
  const lastGroup = caseDef.groups[caseDef.groups.length - 1]
  if (lastGroup) return { kind: 'gift', gift: rollGiftFromGroup(lastGroup, rng) }
  const lastOutcome = caseDef.pointsOutcomes[caseDef.pointsOutcomes.length - 1]
  return { kind: 'points', points: lastOutcome?.points ?? 100 }
}

/* ------------------------------------------------------------------ */
/*  Мифический крафт                                                   */
/* ------------------------------------------------------------------ */

/**
 * Полностью случайный подарок: любой из 119 подарков каталога с шансом
 * 1/119 (0,84%). Редкость не влияет на выбор, pity-механики нет.
 */
export function rollMythicCraft(rng: () => number = Math.random): Gift {
  const index = Math.min(GIFTS.length - 1, Math.floor(rng() * GIFTS.length))
  return GIFTS[index]
}

/** Средняя стоимость равновероятного подарка из крафта. */
export function mythicCraftAverageValue(): number {
  return GIFTS.reduce((acc, gift) => acc + gift.value, 0) / GIFTS.length
}

/* ------------------------------------------------------------------ */
/*  Апгрейд                                                            */
/* ------------------------------------------------------------------ */

export const UPGRADE_HOUSE_FACTOR = 0.9

/**
 * Шанс успеха апгрейда в процентах: целая часть от (ставка / цель) × 0,9 × 100.
 * Округление только вниз, поэтому шанс никогда не завышается и математическое
 * ожидание раунда не превышает 0,9 × стоимости ставки.
 * Если честный шанс меньше 1%, пара не предлагается (возвращается 0).
 * Диапазон для доступных пар: от 1% до 89% (цель всегда дороже ставки).
 */
export function upgradeChance(stakeValue: number, targetValue: number): number {
  if (stakeValue <= 0 || targetValue <= stakeValue) return 0
  const chance = Math.floor((stakeValue / targetValue) * UPGRADE_HOUSE_FACTOR * 100)
  return Math.min(90, chance)
}

/** Доступные цели апгрейда: дороже ставки и с шансом не ниже 1%. */
export function upgradeTargetsFor(stakeValue: number): Gift[] {
  if (stakeValue <= 0) return []
  return GIFTS.filter((gift) => upgradeChance(stakeValue, gift.value) >= 1).sort(
    (a, b) => a.value - b.value,
  )
}
