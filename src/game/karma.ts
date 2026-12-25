/**
 * DICE OF KARMA — правила рогалика с кубиками.
 * Чистые функции без React: их же использует состояние игры и e2e-проверки.
 */

export type KarmaTone = 'bone' | 'ember' | 'gold' | 'curse'

export interface SkullDef {
  id: string
  name: string
  tone: KarmaTone
  /** Короткая подпись эффекта для плитки */
  short: string
  description: string
  /** Круг, за прохождение которого открывается череп (0 — открыт сразу) */
  unlockStage: number
}

export const SKULLS: SkullDef[] = [
  {
    id: 'pilgrim',
    name: 'Путник',
    tone: 'bone',
    short: '+12 фишек',
    description: '+12 фишек к любой руке.',
    unlockStage: 0,
  },
  {
    id: 'six',
    name: 'Шестёрка',
    tone: 'ember',
    short: '+2× за каждую 6',
    description: '+2 к множителю за каждую кость с шестёркой.',
    unlockStage: 0,
  },
  {
    id: 'pair',
    name: 'Близнецы',
    tone: 'bone',
    short: 'Пары: +25 / +1×',
    description: 'Пара и две пары: +25 фишек и +1 к множителю.',
    unlockStage: 0,
  },
  {
    id: 'odd',
    name: 'Нечёт',
    tone: 'ember',
    short: '+6 за нечёт',
    description: '+6 фишек за каждую нечётную кость (1, 3, 5).',
    unlockStage: 1,
  },
  {
    id: 'gambler',
    name: 'Игрок',
    tone: 'gold',
    short: '+1 переброс',
    description: '+1 переброс в каждом круге.',
    unlockStage: 2,
  },
  {
    id: 'straight',
    name: 'Змей',
    tone: 'ember',
    short: 'Стрит ×2',
    description: 'Стрит: ×2 к множителю.',
    unlockStage: 2,
  },
  {
    id: 'low',
    name: 'Пустота',
    tone: 'curse',
    short: '+3× за каждую 1',
    description: '+3 к множителю за каждую единицу.',
    unlockStage: 3,
  },
  {
    id: 'full',
    name: 'Очаг',
    tone: 'gold',
    short: 'Фулл-хаус +50 / +2×',
    description: 'Фулл-хаус: +50 фишек и +2 к множителю.',
    unlockStage: 3,
  },
  {
    id: 'four',
    name: 'Владыка',
    tone: 'gold',
    short: 'Каре +60 / +3×',
    description: 'Каре и Кальма: +60 фишек и +3 к множителю.',
    unlockStage: 4,
  },
  {
    id: 'even',
    name: 'Чёт',
    tone: 'bone',
    short: '+2× за чёт',
    description: '+2 к множителю за каждую чётную кость (2, 4, 6).',
    unlockStage: 4,
  },
  {
    id: 'hand',
    name: 'Лишняя рука',
    tone: 'gold',
    short: '+1 рука',
    description: '+1 рука в каждом круге.',
    unlockStage: 5,
  },
  {
    id: 'mirror',
    name: 'Зеркало',
    tone: 'curse',
    short: '2+ пары: ×2',
    description: '×2 к множителю, если в руке две пары или больше.',
    unlockStage: 5,
  },
  {
    id: 'karma',
    name: 'Кальма',
    tone: 'ember',
    short: '×1,5 за пару',
    description: '×1,5 к множителю за каждую пару одинаковых костей. Сеты, каре и фулл-хаус растят множитель сильнее.',
    unlockStage: 6,
  },
  {
    id: 'gate',
    name: 'Врата',
    tone: 'gold',
    short: 'Первая рука ×2',
    description: '×2 к множителю на первой руке каждого круга.',
    unlockStage: 8,
  },
]

export const SKULL_MAP: Record<string, SkullDef> = Object.fromEntries(
  SKULLS.map((skull) => [skull.id, skull]),
)

export const STARTER_SKULLS = ['pilgrim', 'six', 'pair'] as const

export const SKULL_UNLOCK_LABEL = (skull: SkullDef): string =>
  skull.unlockStage <= 0 ? 'Открыт сразу' : `Откроется за круг ${skull.unlockStage}`

/** Черепа, которые открываются после прохождения круга. */
export function skullUnlocksAtClear(stage: number): string[] {
  return SKULLS.filter((skull) => skull.unlockStage === stage && stage > 0).map((skull) => skull.id)
}

export function validSkullIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return []
  const out: string[] = []
  for (const id of ids) {
    if (typeof id === 'string' && SKULL_MAP[id] && !out.includes(id)) out.push(id)
  }
  return out
}

export function ensureUnlocked(ids: unknown): string[] {
  const valid = validSkullIds(ids)
  for (const starter of STARTER_SKULLS) {
    if (!valid.includes(starter)) valid.push(starter)
  }
  return valid
}

/* ------------------------------------------------------------------ */
/*  Круги, руки, перебросы, награды                                    */
/* ------------------------------------------------------------------ */

export const KARMA_STAGES = 8
export const KARMA_DICE = 5
export const KARMA_BASE_HANDS = 3
export const KARMA_BASE_REROLLS = 2
export const KARMA_STAGE_BASE = 150
export const KARMA_STAGE_GROWTH = 1.42
export const KARMA_WIN_BONUS_COINS = 500
export const KARMA_WIN_BONUS_POINTS = 20

/** Цель круга: 150, 210, 300, 430, 610, 870, 1 230, 1 750. */
export function karmaStageTarget(stage: number): number {
  const safe = Math.max(1, Math.floor(stage))
  return Math.max(10, Math.round((KARMA_STAGE_BASE * Math.pow(KARMA_STAGE_GROWTH, safe - 1)) / 10) * 10)
}

/** Награда за пройденный круг: 75, 100, 125, … 250 монет. */
export function karmaStageCoins(stage: number): number {
  return 50 + 25 * Math.max(1, Math.floor(stage))
}

/** Очки клуба за пройденный круг: 5, 6, 7, … 12. */
export function karmaStagePoints(stage: number): number {
  return 4 + Math.max(1, Math.floor(stage))
}

export function karmaHandsFor(skulls: string[]): number {
  return KARMA_BASE_HANDS + skulls.filter((id) => id === 'hand').length
}

export function karmaRerollsFor(skulls: string[]): number {
  return KARMA_BASE_REROLLS + skulls.filter((id) => id === 'gambler').length
}

export type Rng = () => number

export function rollDice(rng: Rng = Math.random): number[] {
  return Array.from({ length: KARMA_DICE }, () => 1 + Math.floor(rng() * 6))
}

/* ------------------------------------------------------------------ */
/*  Комбинации и подсчёт очков                                         */
/* ------------------------------------------------------------------ */

export type HandId =
  | 'five'
  | 'four'
  | 'full'
  | 'straight'
  | 'three'
  | 'two_pair'
  | 'pair'
  | 'chance'

export const HAND_LABEL: Record<HandId, string> = {
  five: 'Кальма',
  four: 'Каре',
  full: 'Фулл-хаус',
  straight: 'Стрит',
  three: 'Сет',
  two_pair: 'Две пары',
  pair: 'Пара',
  chance: 'Шанс',
}

export const HAND_HINT: Record<HandId, string> = {
  five: 'Пять одинаковых костей',
  four: 'Четыре одинаковых кости',
  full: 'Три одинаковых и пара',
  straight: 'Пять костей подряд: 1–5 или 2–6',
  three: 'Три одинаковых кости',
  two_pair: 'Две разные пары',
  pair: 'Одна пара одинаковых костей',
  chance: 'Сумма всех костей',
}

interface HandBase {
  chips: number
  mult: number
}

const HAND_BASE: Record<HandId, HandBase> = {
  five: { chips: 120, mult: 12 },
  four: { chips: 60, mult: 7 },
  full: { chips: 40, mult: 4 },
  straight: { chips: 35, mult: 4 },
  three: { chips: 30, mult: 3 },
  two_pair: { chips: 20, mult: 2 },
  pair: { chips: 10, mult: 2 },
  chance: { chips: 0, mult: 1 },
}

export interface HandEval {
  handId: HandId
  label: string
  baseChips: number
  baseMult: number
  counts: Record<number, number>
  pairs: number
}

export function countFaces(dice: number[]): Record<number, number> {
  const counts: Record<number, number> = {}
  for (const die of dice) counts[die] = (counts[die] ?? 0) + 1
  return counts
}

/** Комбинация пяти костей по стандартным правилам покера. */
export function evaluateHand(dice: number[]): HandEval {
  const safe = dice.slice(0, KARMA_DICE)
  const counts = countFaces(safe)
  const values = Object.values(counts).sort((a, b) => b - a)
  const uniqueSorted = Object.keys(counts)
    .map(Number)
    .sort((a, b) => a - b)
  const isStraight =
    uniqueSorted.length === KARMA_DICE &&
    uniqueSorted.every((value, index) => index === 0 || value === uniqueSorted[index - 1] + 1)
  const pairs = Object.values(counts).reduce((acc, count) => acc + Math.floor(count / 2), 0)

  let handId: HandId = 'chance'
  if (values[0] === 5) handId = 'five'
  else if (values[0] === 4) handId = 'four'
  else if (values[0] === 3 && values[1] === 2) handId = 'full'
  else if (isStraight) handId = 'straight'
  else if (values[0] === 3) handId = 'three'
  else if (values[0] === 2 && values[1] === 2) handId = 'two_pair'
  else if (values[0] === 2) handId = 'pair'

  const base = HAND_BASE[handId]
  const baseChips = handId === 'chance' ? safe.reduce((acc, die) => acc + die, 0) : base.chips
  return {
    handId,
    label: HAND_LABEL[handId],
    baseChips,
    baseMult: base.mult,
    counts,
    pairs,
  }
}

export interface SkullNote {
  skullId: string
  name: string
  text: string
}

export interface KarmaScore {
  handId: HandId
  label: string
  hint: string
  dice: number[]
  baseChips: number
  baseMult: number
  chips: number
  mult: number
  xmult: number
  effectiveMult: number
  total: number
  notes: SkullNote[]
}

function trimNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace('.', ',').replace(/,?0+$/, '')
}

export function formatKarmaNumber(value: number): string {
  return trimNumber(value)
}

/**
 * Счёт руки: (базовые фишки + прибавки) × (базовый множитель + прибавки) × множители.
 * Прибавки складываются, множители (×) перемножаются.
 */
export function scoreHand(dice: number[], skullIds: string[], handInStage = 1): KarmaScore {
  const evaluation = evaluateHand(dice)
  let chips = evaluation.baseChips
  let mult = evaluation.baseMult
  let xmult = 1
  const notes: SkullNote[] = []

  const addNote = (skullId: string, text: string) => {
    notes.push({ skullId, name: SKULL_MAP[skullId]?.name ?? skullId, text })
  }
  const countOf = (face: number) => evaluation.counts[face] ?? 0

  for (const id of skullIds) {
    switch (id) {
      case 'pilgrim': {
        chips += 12
        addNote(id, '+12 фишек')
        break
      }
      case 'six': {
        const n = countOf(6)
        if (n > 0) {
          mult += 2 * n
          addNote(id, `+${2 * n} к множителю`)
        }
        break
      }
      case 'pair': {
        if (evaluation.handId === 'pair' || evaluation.handId === 'two_pair') {
          chips += 25
          mult += 1
          addNote(id, '+25 фишек, +1 к множителю')
        }
        break
      }
      case 'odd': {
        const n = dice.slice(0, KARMA_DICE).filter((die) => die % 2 === 1).length
        if (n > 0) {
          chips += 6 * n
          addNote(id, `+${6 * n} фишек`)
        }
        break
      }
      case 'even': {
        const n = dice.slice(0, KARMA_DICE).filter((die) => die % 2 === 0).length
        if (n > 0) {
          mult += 2 * n
          addNote(id, `+${2 * n} к множителю`)
        }
        break
      }
      case 'low': {
        const n = countOf(1)
        if (n > 0) {
          mult += 3 * n
          addNote(id, `+${3 * n} к множителю`)
        }
        break
      }
      case 'straight': {
        if (evaluation.handId === 'straight') {
          xmult *= 2
          addNote(id, '×2 множитель')
        }
        break
      }
      case 'full': {
        if (evaluation.handId === 'full') {
          chips += 50
          mult += 2
          addNote(id, '+50 фишек, +2 к множителю')
        }
        break
      }
      case 'four': {
        if (evaluation.handId === 'four' || evaluation.handId === 'five') {
          chips += 60
          mult += 3
          addNote(id, '+60 фишек, +3 к множителю')
        }
        break
      }
      case 'mirror': {
        if (evaluation.pairs >= 2) {
          xmult *= 2
          addNote(id, '×2 множитель')
        }
        break
      }
      case 'karma': {
        if (evaluation.pairs >= 1) {
          const factor = Math.pow(1.5, evaluation.pairs)
          xmult *= factor
          addNote(id, `×${trimNumber(factor)} множитель`)
        }
        break
      }
      case 'gate': {
        if (handInStage === 1) {
          xmult *= 2
          addNote(id, '×2 множитель на первой руке')
        }
        break
      }
      // gambler и hand работают на старте круга, в счёте руки не участвуют
      default:
        break
    }
  }

  const effectiveMult = mult * xmult
  const total = Math.floor(chips * effectiveMult)

  return {
    handId: evaluation.handId,
    label: evaluation.label,
    hint: HAND_HINT[evaluation.handId],
    dice: dice.slice(0, KARMA_DICE),
    baseChips: evaluation.baseChips,
    baseMult: evaluation.baseMult,
    chips,
    mult,
    xmult,
    effectiveMult,
    total,
    notes,
  }
}

/* ------------------------------------------------------------------ */
/*  Забег                                                              */
/* ------------------------------------------------------------------ */

export type KarmaPhase = 'playing' | 'chooseSkull' | 'lost' | 'won'

export interface KarmaRun {
  stage: number
  score: number
  target: number
  handsLeft: number
  rerollsLeft: number
  /** Номер руки в текущем круге (1-based) */
  handInStage: number
  dice: number[]
  /** true — кость отмечена «оставить», при перебросе она не меняется */
  kept: boolean[]
  skulls: string[]
  phase: KarmaPhase
  offer: string[]
  newlyUnlocked: string[]
  earnedCoins: number
  earnedPoints: number
  totalScore: number
  nonce: number
  clearedStage: number | null
  clearRewardCoins: number
  clearRewardPoints: number
}

export interface KarmaReward {
  cleared: boolean
  stage: number
  coins: number
  points: number
  won: boolean
  lost: boolean
  newlyUnlocked: string[]
}

const emptyKept = (): boolean[] => Array.from({ length: KARMA_DICE }, () => false)

function hasValidDice(dice: unknown): dice is number[] {
  return (
    Array.isArray(dice) &&
    dice.length === KARMA_DICE &&
    dice.every((die) => typeof die === 'number' && Number.isInteger(die) && die >= 1 && die <= 6)
  )
}

export function isValidKarmaRun(raw: unknown): raw is KarmaRun {
  if (!raw || typeof raw !== 'object') return false
  const run = raw as Partial<KarmaRun>
  return (
    typeof run.stage === 'number' &&
    run.stage >= 1 &&
    run.stage <= KARMA_STAGES &&
    typeof run.score === 'number' &&
    typeof run.target === 'number' &&
    typeof run.handsLeft === 'number' &&
    typeof run.rerollsLeft === 'number' &&
    typeof run.handInStage === 'number' &&
    hasValidDice(run.dice) &&
    Array.isArray(run.kept) &&
    run.kept.length === KARMA_DICE &&
    run.kept.every((value) => typeof value === 'boolean') &&
    Array.isArray(run.skulls) &&
    run.skulls.every((id) => typeof id === 'string' && Boolean(SKULL_MAP[id])) &&
    (run.phase === 'playing' || run.phase === 'chooseSkull' || run.phase === 'lost' || run.phase === 'won') &&
    Array.isArray(run.offer)
  )
}

function freshStage(stage: number, skulls: string[], rng: Rng, base: Partial<KarmaRun>): KarmaRun {
  return {
    stage,
    score: 0,
    target: karmaStageTarget(stage),
    handsLeft: karmaHandsFor(skulls),
    rerollsLeft: karmaRerollsFor(skulls),
    handInStage: 1,
    dice: rollDice(rng),
    kept: emptyKept(),
    skulls,
    phase: 'playing',
    offer: [],
    newlyUnlocked: [],
    earnedCoins: base.earnedCoins ?? 0,
    earnedPoints: base.earnedPoints ?? 0,
    totalScore: base.totalScore ?? 0,
    nonce: (base.nonce ?? 0) + 1,
    clearedStage: null,
    clearRewardCoins: 0,
    clearRewardPoints: 0,
  }
}

export function beginKarmaRun(rng: Rng = Math.random): KarmaRun {
  return freshStage(1, ['pilgrim', 'six'], rng, { nonce: 0 })
}

/** Три разных черепа из открытой коллекции. */
export function karmaOffer(unlockedPool: string[], rng: Rng = Math.random): string[] {
  const pool = ensureUnlocked(unlockedPool)
  const shuffled = [...pool]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  const offer: string[] = []
  for (const id of shuffled) {
    if (!offer.includes(id)) offer.push(id)
    if (offer.length === 3) break
  }
  let cursor = 0
  while (offer.length < 3 && cursor < pool.length * 3) {
    const id = pool[cursor % pool.length]
    if (!offer.includes(id)) offer.push(id)
    cursor++
  }
  return offer
}

export function karmaToggleKeep(run: KarmaRun, index: number): KarmaRun {
  if (run.phase !== 'playing' || index < 0 || index >= KARMA_DICE) return run
  const kept = run.kept.map((value, i) => (i === index ? !value : value))
  return { ...run, kept }
}

export function karmaReroll(run: KarmaRun, rng: Rng = Math.random): KarmaRun | null {
  if (run.phase !== 'playing' || run.rerollsLeft <= 0) return null
  const unkept = run.kept.filter((value) => !value).length
  if (unkept === 0) return null
  const dice = run.dice.map((die, index) => (run.kept[index] ? die : 1 + Math.floor(rng() * 6)))
  return {
    ...run,
    dice,
    kept: emptyKept(),
    rerollsLeft: run.rerollsLeft - 1,
    nonce: run.nonce + 1,
  }
}

export function karmaScoreHand(
  run: KarmaRun,
  unlockedPool: string[],
  rng: Rng = Math.random,
): { run: KarmaRun; reward: KarmaReward | null } {
  if (run.phase !== 'playing') return { run, reward: null }
  const scored = scoreHand(run.dice, run.skulls, run.handInStage)
  const score = run.score + scored.total
  const handsLeft = run.handsLeft - 1
  const totalScore = run.totalScore + scored.total

  if (score >= run.target) {
    const stage = run.stage
    const won = stage >= KARMA_STAGES
    const coins = karmaStageCoins(stage) + (won ? KARMA_WIN_BONUS_COINS : 0)
    const points = karmaStagePoints(stage) + (won ? KARMA_WIN_BONUS_POINTS : 0)
    const unlocked = ensureUnlocked(unlockedPool)
    const newlyUnlocked = skullUnlocksAtClear(stage).filter((id) => !unlocked.includes(id))
    const nextUnlocked = [...unlocked, ...newlyUnlocked]
    const nextRun: KarmaRun = {
      ...run,
      score,
      handsLeft,
      totalScore,
      kept: emptyKept(),
      earnedCoins: run.earnedCoins + coins,
      earnedPoints: run.earnedPoints + points,
      clearedStage: stage,
      clearRewardCoins: coins,
      clearRewardPoints: points,
      newlyUnlocked,
      phase: won ? 'won' : 'chooseSkull',
      offer: won ? [] : karmaOffer(nextUnlocked, rng),
    }
    return {
      run: nextRun,
      reward: { cleared: true, stage, coins, points, won, lost: false, newlyUnlocked },
    }
  }

  if (handsLeft <= 0) {
    return {
      run: {
        ...run,
        score,
        handsLeft,
        totalScore,
        kept: emptyKept(),
        phase: 'lost',
      },
      reward: { cleared: false, stage: run.stage, coins: 0, points: 0, won: false, lost: true, newlyUnlocked: [] },
    }
  }

  return {
    run: {
      ...run,
      score,
      handsLeft,
      totalScore,
      handInStage: run.handInStage + 1,
      dice: rollDice(rng),
      kept: emptyKept(),
      nonce: run.nonce + 1,
    },
    reward: null,
  }
}

/** Выбор черепа (или пропуск) и переход к следующему кругу. */
export function karmaAdvanceStage(
  run: KarmaRun,
  skullId: string | null,
  rng: Rng = Math.random,
): KarmaRun {
  if (run.phase !== 'chooseSkull') return run
  const skulls = [...run.skulls]
  if (skullId && run.offer.includes(skullId) && SKULL_MAP[skullId]) {
    skulls.push(skullId)
  }
  const nextStage = Math.min(KARMA_STAGES, run.stage + 1)
  return freshStage(nextStage, skulls, rng, {
    earnedCoins: run.earnedCoins,
    earnedPoints: run.earnedPoints,
    totalScore: run.totalScore,
    nonce: run.nonce,
  })
}

export function karmaAbandon(run: KarmaRun): KarmaRun {
  if (run.phase !== 'playing' && run.phase !== 'chooseSkull') return run
  return { ...run, phase: 'lost', offer: [], newlyUnlocked: [] }
}
