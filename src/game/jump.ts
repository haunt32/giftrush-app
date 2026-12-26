import type { Gift } from '@/data/catalog'
import { sha256Hex } from '@/lib/sha256'

export type JumpDifficulty = 'easy' | 'medium' | 'hard' | 'hardcore'

export interface JumpModeDef {
  id: JumpDifficulty
  label: string
  hint: string
  /** Шанс безопасно перепрыгнуть на следующий люк за один шаг. */
  safeChance: number
  /** Шанс, что на шаге выскочит машина. */
  hitChance: number
}

/**
 * Числа 70 / 45 / 35 / 25 — шанс безопасно пройти люк (в процентах).
 * Шанс быть сбитым: 30 / 55 / 65 / 75%. Чем выше сложность, тем агрессивнее множители.
 */
export const JUMP_MODES: JumpModeDef[] = [
  { id: 'easy', label: 'Лёгкий', hint: '70% пройти', safeChance: 0.7, hitChance: 0.3 },
  { id: 'medium', label: 'Средний', hint: '45% пройти', safeChance: 0.45, hitChance: 0.55 },
  { id: 'hard', label: 'Сложный', hint: '35% пройти', safeChance: 0.35, hitChance: 0.65 },
  { id: 'hardcore', label: 'Хардкор', hint: '25% пройти', safeChance: 0.25, hitChance: 0.75 },
]

export const JUMP_MODE_MAP: Record<JumpDifficulty, JumpModeDef> = Object.fromEntries(
  JUMP_MODES.map((mode) => [mode.id, mode]),
) as Record<JumpDifficulty, JumpModeDef>

export const JUMP_MAX_STEPS = 12
/** Вдвое выше лимита большинства игр: максимум ×500 от ставки. */
export const JUMP_MAX_WIN_MULT = 500
export const JUMP_HOUSE_EDGE = 0.04
/** Минимальная ставка: даже на первом шаге выигрыш покрывает самый дешёвый подарок. */
export const JUMP_MIN_STAKE = 500

export const JUMP_STAKE_PRESETS = [500, 1000, 2500, 5000, 10000]

function modeById(difficulty: JumpDifficulty): JumpModeDef {
  return JUMP_MODE_MAP[difficulty] ?? JUMP_MODES[0]
}

/**
 * Множитель шага: (1 − houseEdge) / safeChance^step, округлён вниз до сотых.
 * EV касс-аута на любом шаге ≈ 0.96 ставки; на высоких шагах режется лимитом ×500.
 */
export function jumpMultiplier(difficulty: JumpDifficulty, step: number): number {
  const safeStep = Math.min(JUMP_MAX_STEPS, Math.max(1, Math.floor(step)))
  const mode = modeById(difficulty)
  const raw = (1 - JUMP_HOUSE_EDGE) / Math.pow(mode.safeChance, safeStep)
  return Math.min(JUMP_MAX_WIN_MULT, Math.floor(raw * 100) / 100)
}

/** Сколько безопасных прыжков подряд выдержит игрок до машины (0..12). */
export function crashStepFromUnit(unit: number, safeChance: number): number {
  const safe = Math.min(0.999, Math.max(0.01, safeChance))
  const u = Math.min(0.999999999, Math.max(0, unit))
  const raw = Math.floor(Math.log(1 - u) / Math.log(safe))
  return Math.max(0, Math.min(JUMP_MAX_STEPS, raw))
}

/** Единичное число 0..1 из SHA-256(serverSeed:clientSeed:nonce). */
export function jumpUnit(serverSeed: string, clientSeed: string, nonce: number): number {
  const hex = sha256Hex(`${serverSeed}:${clientSeed}:${nonce}`)
  return Number.parseInt(hex.slice(0, 8), 16) / 0x1_0000_0000
}

export function jumpCrashStep(
  difficulty: JumpDifficulty,
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): number {
  return crashStepFromUnit(jumpUnit(serverSeed, clientSeed, nonce), modeById(difficulty).safeChance)
}

export function jumpCommit(serverSeed: string): string {
  return sha256Hex(serverSeed)
}

export function randomSeedHex(): string {
  const bytes = new Uint8Array(32)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export interface JumpSplit {
  total: number
  gift: Gift | null
  coins: number
}

/**
 * Выигрыш шага: подарок Telegram (самый дорогой из каталога, что помещается в сумму)
 * уходит в инвентарь, разница до общей суммы — на баланс. Если сумма меньше самого
 * дешёвого подарка, всё уходит на баланс.
 */
export function splitJumpWin(totalWin: number, gifts: Gift[]): JumpSplit {
  const total = Math.max(0, Math.floor(totalWin))
  let gift: Gift | null = null
  for (const item of gifts) {
    if (item.value <= total && (!gift || item.value > gift.value)) gift = item
  }
  return { total, gift, coins: total - (gift?.value ?? 0) }
}

export interface JumpFairRecord {
  id: number
  serverSeed: string
  serverHash: string
  clientSeed: string
  nonce: number
  difficulty: JumpDifficulty
  crashStep: number
  result: 'won' | 'lost'
  step: number
  stake: number
  payout: number
  giftId: string | null
}

/** Пересчёт раунда из раскрытых сидов: используется в разделе «Честная игра». */
export function verifyJumpRecord(record: JumpFairRecord): { unit: number; crashStep: number; ok: boolean } {
  const unit = jumpUnit(record.serverSeed, record.clientSeed, record.nonce)
  const crashStep = crashStepFromUnit(unit, modeById(record.difficulty).safeChance)
  return {
    unit,
    crashStep,
    ok: crashStep === record.crashStep && sha256Hex(record.serverSeed) === record.serverHash,
  }
}

export function shortHash(hash: string, head = 8, tail = 6): string {
  if (hash.length <= head + tail + 1) return hash
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`
}
