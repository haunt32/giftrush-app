import giftsJson from './gifts.json'

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic'

export interface Gift {
  id: string
  name: string
  ton: number
  value: number
  income: number
  rarity: Rarity
}

export const GIFTS: Gift[] = giftsJson as Gift[]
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

export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic']

export const GIFT_IMAGE = (id: string) => `/gifts/${id}.webp`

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
}

function idsOf(rarity: Rarity): string[] {
  return giftsByRarity(rarity).map((gift) => gift.id)
}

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
      { key: 'common', label: 'Обычные', rarity: 'common', weight: 88, giftIds: idsOf('common') },
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 12, giftIds: idsOf('rare') },
    ],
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
      { key: 'rare', label: 'Редкие', rarity: 'rare', weight: 57, giftIds: idsOf('rare') },
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 39, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 4, giftIds: idsOf('legendary') },
    ],
  },
  {
    id: 'legend',
    name: 'Легенда',
    tagline: 'Эпики, легенды и шанс на миф',
    price: 20000,
    accent: { color: '#E8B45A' },
    visualGiftIds: ['loot_bag', 'scared_cat', 'heroic_helmet'],
    heroGiftId: 'scared_cat',
    groups: [
      { key: 'epic', label: 'Эпические', rarity: 'epic', weight: 50, giftIds: idsOf('epic') },
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 46, giftIds: idsOf('legendary') },
      {
        key: 'mythic',
        label: 'Мифические',
        rarity: 'mythic',
        weight: 4,
        giftIds: ['durovs_cap', 'intelligence_cup', 'algorithm_cup', 'heart_locket'],
      },
    ],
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
      { key: 'legendary', label: 'Легендарные', rarity: 'legendary', weight: 79, giftIds: idsOf('legendary') },
      {
        key: 'mythic',
        label: 'Мифические',
        rarity: 'mythic',
        weight: 21,
        giftIds: ['durovs_cap', 'heart_locket', 'algorithm_cup', 'intelligence_cup', 'plush_pepe'],
        giftWeights: {
          durovs_cap: 40,
          heart_locket: 24,
          algorithm_cup: 15,
          intelligence_cup: 13,
          plush_pepe: 8,
        },
      },
    ],
  },
]

export const CASE_MAP: Record<string, CaseDef> = Object.fromEntries(
  CASES.map((item) => [item.id, item]),
)

export interface CaseDrop {
  gift: Gift
  /** вероятность в процентах (0–100) */
  chance: number
}

/** Полный пул кейса: подарок → точная вероятность в процентах. */
export function caseDrops(caseDef: CaseDef): CaseDrop[] {
  const drops: CaseDrop[] = []
  for (const group of caseDef.groups) {
    const rawWeights = group.giftIds.map((id) => group.giftWeights?.[id] ?? 1)
    const sum = rawWeights.reduce((acc, w) => acc + w, 0)
    group.giftIds.forEach((id, index) => {
      const within = rawWeights[index] / sum
      drops.push({ gift: getGift(id), chance: (group.weight / 100) * within * 100 })
    })
  }
  return drops.sort((a, b) => b.gift.value - a.gift.value)
}

/** Матожидание кейса в монетах. */
export function caseExpectedValue(caseDef: CaseDef): number {
  return caseDrops(caseDef).reduce((acc, drop) => acc + (drop.chance / 100) * drop.gift.value, 0)
}

/** Вероятность получить подарок не ниже указанной редкости. */
export function caseChanceFrom(caseDef: CaseDef, minRarity: Rarity): number {
  const minIndex = RARITY_ORDER.indexOf(minRarity)
  return caseDrops(caseDef)
    .filter((drop) => RARITY_ORDER.indexOf(drop.gift.rarity) >= minIndex)
    .reduce((acc, drop) => acc + drop.chance, 0)
}

/** Случайный дроп по весам кейса. */
export function rollCase(caseDef: CaseDef, rng: () => number = Math.random): Gift {
  const groups = caseDef.groups
  const total = groups.reduce((acc, group) => acc + group.weight, 0)
  let cursor = rng() * total
  let chosen = groups[groups.length - 1]
  for (const group of groups) {
    cursor -= group.weight
    if (cursor < 0) {
      chosen = group
      break
    }
  }
  const weights = chosen.giftIds.map((id) => chosen.giftWeights?.[id] ?? 1)
  const groupTotal = weights.reduce((acc, w) => acc + w, 0)
  let giftCursor = rng() * groupTotal
  for (let i = 0; i < chosen.giftIds.length; i++) {
    giftCursor -= weights[i]
    if (giftCursor < 0) return getGift(chosen.giftIds[i])
  }
  return getGift(chosen.giftIds[chosen.giftIds.length - 1])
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
