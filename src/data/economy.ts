import { GIFTS, type Rarity } from './catalog'

/** Пассивный доход коллекции копится 24 часа, затем начисление останавливается. */
export const INCOME_CAP_HOURS = 24

/** Максимальный уровень одного подарка. */
export const GIFT_MAX_LEVEL = 5

/** Каждый следующий уровень добавляет +30% к доходу в час. */
export const GIFT_INCOME_STEP = 0.3

/** Стоимость улучшения до targetLevel (2–5) в очках: база редкости × targetLevel. */
export const GIFT_UPGRADE_BASE: Record<Rarity, number> = {
  common: 80,
  rare: 200,
  epic: 520,
  legendary: 1200,
  mythic: 2800,
}

export function giftLevelIncomeMultiplier(level: number): number {
  const safe = Math.min(GIFT_MAX_LEVEL, Math.max(1, Math.floor(level)))
  return 1 + GIFT_INCOME_STEP * (safe - 1)
}

export function giftUpgradeCost(rarity: Rarity, targetLevel: number): number {
  const level = Math.min(GIFT_MAX_LEVEL, Math.max(2, Math.floor(targetLevel)))
  return GIFT_UPGRADE_BASE[rarity] * level
}

/** Очки за открытие кейса: 1 очко за каждые 50 монет цены. */
export function casePoints(price: number): number {
  return Math.floor(price / 50)
}

/** Очки за выигрыш: 1 очко за каждые 50 монет базы (ставка, выплата, стоимость подарка). */
export function winPoints(base: number): number {
  return Math.max(1, Math.floor(base / 50))
}

/** ---------- Мифический крафт ---------- */

/** Плавка стоит 15 000 монет + три любых подарка. */
export const MYTHIC_CRAFT_COST = 15_000
export const MYTHIC_CRAFT_GIFTS = 3

/** Средняя стоимость равновероятного подарка из крафта (119 базовых + 56 вариантов). */
export const MYTHIC_CRAFT_AVERAGE_VALUE =
  GIFTS.reduce((acc, gift) => acc + gift.value, 0) / GIFTS.length

/** Шанс каждого конкретного подарка в крафте, % (100 / число подарков каталога). */
export const MYTHIC_CRAFT_SINGLE_CHANCE = 100 / GIFTS.length

/** ---------- Очки за демо-старт ---------- */

export const START_POINTS = 520

/** ---------- Ограничения демо ---------- */

export const DEMO_TIME_SCALE = 60
