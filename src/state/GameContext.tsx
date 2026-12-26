import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { GIFT_MAP, type Gift, type GiftFinish } from '@/data/catalog'
import {
  DEMO_TIME_SCALE,
  GIFT_MAX_LEVEL,
  INCOME_CAP_HOURS,
  START_POINTS,
  giftLevelIncomeMultiplier,
  giftUpgradeCost,
} from '@/data/economy'
import {
  DEFAULT_PROFILE_ACCENT,
  DEFAULT_PROFILE_BG,
  GIFT_FINISHES,
  MAX_FEATURED_GIFTS,
  PROFILE_ACCENTS,
  PROFILE_BACKGROUNDS,
  backgroundById,
  designIndexOrNull,
  isBackgroundUnlocked,
} from '@/data/profileThemes'
import { fmt } from '@/lib/format'
import {
  SKULL_MAP,
  STARTER_SKULLS,
  beginKarmaRun,
  ensureUnlocked,
  isValidKarmaRun,
  karmaAbandon,
  karmaAdvanceStage,
  karmaOffer,
  karmaReroll as karmaRerollRun,
  karmaScoreHand as karmaScoreHandPure,
  karmaToggleKeep as karmaToggleKeepRun,
  type KarmaRun,
} from '@/game/karma'

export { INCOME_CAP_HOURS }
export const START_BALANCE = 64_450
const STORAGE_KEY = 'giftrush-demo-v2'
const LEGACY_KEY = 'giftrush-demo-v1'

export function stackKey(id: string, level = 1): string {
  const safeLevel = Math.min(GIFT_MAX_LEVEL, Math.max(1, Math.floor(level)))
  return safeLevel <= 1 ? id : `${id}@${safeLevel}`
}

export function parseStackKey(key: string): { id: string; level: number } {
  const [id, rawLevel] = key.split('@')
  const level = rawLevel ? Number.parseInt(rawLevel, 10) : 1
  return {
    id,
    level: Number.isFinite(level) ? Math.min(GIFT_MAX_LEVEL, Math.max(1, level)) : 1,
  }
}

export interface GameStats {
  casesOpened: number
  upgradesWon: number
  upgradesLost: number
  duelsWon: number
  duelsLost: number
  karmaWins: number
  karmaLosses: number
  minesWon: number
  craftsDone: number
  giftsUpgraded: number
  jumpsWon: number
  jumpsLost: number
  bestDropId: string | null
}

export interface ProfileConfig {
  /** id подарков, закреплённых на витрине профиля (до 3) */
  featured: string[]
  bgId: string
  accentId: string
  /** Дизайн 3D-карты (0..8): WebGL-шейдер, который выбрал игрок. */
  designIndex: number
  /** Отделки подарков, которые игрок когда-либо получал: открывают фоны-подарки. */
  unlockedFinishes: GiftFinish[]
}

/** Метод-прогресс Dice of Karma: открытые черепа и рекорд. */
export interface KarmaMeta {
  unlocked: string[]
  bestStage: number
  runs: number
  wins: number
  /** Обучение при первом входе пройдено (или пропущено) */
  tutorialSeen: boolean
}

export interface KarmaState extends KarmaMeta {
  run: KarmaRun | null
}

export interface GameState {
  balance: number
  /** Свободные очки: тратятся на улучшение подарков */
  points: number
  /** Все заработанные очки: считаются в рейтинге и не уменьшаются от трат */
  pointsEarned: number
  /** Ключ стека (id или id@level) → количество копий */
  inventory: Record<string, number>
  bankedIncome: number
  stats: GameStats
  profile: ProfileConfig
  karma: KarmaState
}

export interface OwnedGift {
  key: string
  gift: Gift
  level: number
  count: number
  /** Доход одной копии в час */
  incomePerHour: number
  /** Стоимость следующего уровня в очках; null — максимальный уровень */
  nextLevelCost: number | null
}

export type ToastTone = 'default' | 'success' | 'error'

export interface ToastItem {
  id: number
  text: string
  tone: ToastTone
  leaving?: boolean
}

const INITIAL_INVENTORY: Record<string, number> = {
  heart_locket: 1,
  scared_cat: 1,
  loot_bag: 1,
  toy_bear: 1,
  eternal_rose: 1,
  crystal_ball: 1,
  berry_box: 1,
  bday_candle: 2,
  jester_hat: 3,
}

function initialStats(): GameStats {
  return {
    casesOpened: 0,
    upgradesWon: 0,
    upgradesLost: 0,
    duelsWon: 0,
    duelsLost: 0,
    karmaWins: 0,
    karmaLosses: 0,
    minesWon: 0,
    craftsDone: 0,
    giftsUpgraded: 0,
    jumpsWon: 0,
    jumpsLost: 0,
    bestDropId: null,
  }
}

export function createInitialState(): GameState {
  return {
    balance: START_BALANCE,
    points: START_POINTS,
    pointsEarned: START_POINTS,
    inventory: { ...INITIAL_INVENTORY },
    bankedIncome: 4_680,
    stats: initialStats(),
    profile: {
      featured: ['heart_locket', 'scared_cat', 'loot_bag'],
      bgId: DEFAULT_PROFILE_BG,
      accentId: DEFAULT_PROFILE_ACCENT,
      designIndex: backgroundById(DEFAULT_PROFILE_BG).shader,
      unlockedFinishes: [],
    },
    karma: {
      unlocked: [...STARTER_SKULLS],
      bestStage: 0,
      runs: 0,
      wins: 0,
      tutorialSeen: false,
      run: null,
    },
  }
}

function upgradeLevelsFor(inventory: Record<string, number>): number {
  let levels = 0
  for (const [key, count] of Object.entries(inventory)) {
    if (count <= 0) continue
    const { level } = parseStackKey(key)
    levels += Math.max(0, level - 1)
  }
  return levels
}

function sanitizeInventory(raw: unknown): Record<string, number> {
  const inventory: Record<string, number> = {}
  if (!raw || typeof raw !== 'object') return inventory
  for (const [key, count] of Object.entries(raw as Record<string, unknown>)) {
    const numeric = Number(count)
    if (!Number.isFinite(numeric) || numeric <= 0) continue
    const { id, level } = parseStackKey(key)
    if (!GIFT_MAP[id]) continue
    const canonical = stackKey(id, level)
    inventory[canonical] = (inventory[canonical] ?? 0) + Math.floor(numeric)
  }
  return inventory
}

function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY)
    if (!raw) return createInitialState()
    const parsed = JSON.parse(raw) as Partial<GameState>
    const base = createInitialState()

    const inventory = parsed.inventory ? sanitizeInventory(parsed.inventory) : base.inventory
    const hasInventory = Object.keys(inventory).length > 0

    const pointsEarnedCandidate =
      typeof parsed.pointsEarned === 'number' && Number.isFinite(parsed.pointsEarned)
        ? Math.max(0, Math.floor(parsed.pointsEarned))
        : START_POINTS
    const pointsCandidate =
      typeof parsed.points === 'number' && Number.isFinite(parsed.points)
        ? Math.max(0, Math.floor(parsed.points))
        : pointsEarnedCandidate

    const levels = upgradeLevelsFor(inventory)
    const rawProfile = (parsed.profile ?? {}) as Partial<ProfileConfig>
    let featured: string[] = []
    if (Array.isArray(rawProfile.featured)) {
      const seen = new Set<string>()
      for (const item of rawProfile.featured) {
        if (typeof item === 'string' && GIFT_MAP[item] && !seen.has(item)) {
          seen.add(item)
          featured.push(item)
        }
      }
      featured = featured.slice(0, MAX_FEATURED_GIFTS)
    } else {
      featured = [...base.profile.featured]
    }
    // Отделки копятся навсегда: даже если подарок-вариант потрачен в крафте,
    // открытый им фон карты остаётся в коллекции.
    const unlockedSet = new Set<GiftFinish>()
    for (const key of Object.keys(inventory)) {
      const gift = GIFT_MAP[parseStackKey(key).id]
      if (gift?.finish) unlockedSet.add(gift.finish)
    }
    if (Array.isArray(rawProfile.unlockedFinishes)) {
      for (const item of rawProfile.unlockedFinishes) {
        if (typeof item === 'string' && GIFT_FINISHES.includes(item as GiftFinish)) {
          unlockedSet.add(item as GiftFinish)
        }
      }
    }
    const unlockedFinishes = GIFT_FINISHES.filter((finish) => unlockedSet.has(finish))
    let bgId =
      typeof rawProfile.bgId === 'string' &&
      PROFILE_BACKGROUNDS.some((item) => item.id === rawProfile.bgId)
        ? rawProfile.bgId
        : DEFAULT_PROFILE_BG
    if (!isBackgroundUnlocked(backgroundById(bgId), levels, unlockedFinishes)) {
      bgId = DEFAULT_PROFILE_BG
    }
    const accentId =
      typeof rawProfile.accentId === 'string' &&
      PROFILE_ACCENTS.some((item) => item.id === rawProfile.accentId)
        ? rawProfile.accentId
        : DEFAULT_PROFILE_ACCENT
    // Старые сохранения без designIndex получают дизайн, привязанный к выбранному фону.
    const designIndex = designIndexOrNull(rawProfile.designIndex) ?? backgroundById(bgId).shader

    const rawKarma = (parsed.karma ?? {}) as Partial<KarmaState>
    const karmaUnlocked = ensureUnlocked(rawKarma.unlocked)
    const bestCandidate = Number(rawKarma.bestStage)
    const karmaBestStage = Number.isFinite(bestCandidate)
      ? Math.min(8, Math.max(0, Math.floor(bestCandidate)))
      : 0
    const runsCandidate = Number(rawKarma.runs)
    const karmaRuns = Number.isFinite(runsCandidate) ? Math.max(0, Math.floor(runsCandidate)) : 0
    const winsCandidate = Number(rawKarma.wins)
    const karmaWins = Number.isFinite(winsCandidate) ? Math.max(0, Math.floor(winsCandidate)) : 0
    let karmaRun: KarmaRun | null = isValidKarmaRun(rawKarma.run)
      ? {
          ...rawKarma.run,
          skulls: rawKarma.run.skulls.filter((id) => Boolean(SKULL_MAP[id])),
          offer: rawKarma.run.offer.filter((id) => typeof id === 'string' && Boolean(SKULL_MAP[id])),
        }
      : null
    if (karmaRun && karmaRun.phase === 'chooseSkull' && karmaRun.offer.length === 0) {
      karmaRun = { ...karmaRun, offer: karmaOffer(karmaUnlocked, Math.random) }
    }

    return {
      balance:
        typeof parsed.balance === 'number' && Number.isFinite(parsed.balance)
          ? Math.max(0, parsed.balance)
          : base.balance,
      points: Math.min(pointsCandidate, pointsEarnedCandidate),
      pointsEarned: pointsEarnedCandidate,
      inventory: hasInventory || parsed.inventory ? inventory : base.inventory,
      bankedIncome:
        typeof parsed.bankedIncome === 'number' && Number.isFinite(parsed.bankedIncome)
          ? Math.max(0, parsed.bankedIncome)
          : base.bankedIncome,
      stats: { ...initialStats(), ...(parsed.stats ?? {}) },
      profile: { featured, bgId, accentId, designIndex, unlockedFinishes },
      karma: {
        unlocked: karmaUnlocked,
        bestStage: karmaBestStage,
        runs: karmaRuns,
        wins: karmaWins,
        tutorialSeen: rawKarma.tutorialSeen === true,
        run: karmaRun,
      },
    }
  } catch {
    return createInitialState()
  }
}

function incomeForInventory(inventory: Record<string, number>): number {
  let rate = 0
  for (const [key, count] of Object.entries(inventory)) {
    if (count <= 0) continue
    const { id, level } = parseStackKey(key)
    const gift = GIFT_MAP[id]
    if (!gift) continue
    rate += gift.income * giftLevelIncomeMultiplier(level) * count
  }
  return rate
}

interface UpgradeResult {
  ok: boolean
  cost?: number
  shortfall?: number
  level?: number
  reason?: 'missing' | 'max' | 'points'
}

interface GameContextValue {
  state: GameState
  /** Стеки подарков (подарок + уровень + количество копий) */
  ownedGifts: OwnedGift[]
  /** До трёх закреплённых подарков для профиля и шаринга (лучший уровень каждого) */
  featuredStacks: OwnedGift[]
  /** Сколько всего уровней прокачано (для открытия фонов профиля) */
  upgradeLevels: number
  incomeRate: number
  incomeCap: number
  totalGifts: number
  collectionValue: number
  ownedCount: (id: string) => number
  ownedAt: (id: string, level: number) => number
  addCoins: (delta: number) => void
  addPoints: (delta: number) => void
  addGift: (id: string, count?: number, level?: number) => void
  removeGift: (id: string, count?: number, level?: number) => void
  upgradeStack: (key: string) => UpgradeResult
  claimIncome: () => number
  noteBestDrop: (id: string) => void
  bumpStat: (key: keyof Omit<GameStats, 'bestDropId'>, by?: number) => void
  updateProfile: (patch: Partial<ProfileConfig>) => void
  /** DICE OF KARMA: начать забег */
  startKarmaRun: () => void
  /** Отметить кость «оставить» / снять отметку */
  karmaToggleKeep: (index: number) => void
  /** Перебросить неотмеченные кости (тратит переброс) */
  karmaReroll: () => void
  /** Засчитать текущую руку */
  karmaScoreHand: () => void
  /** Выбрать череп из предложенных (или null — пропустить) и перейти к следующему кругу */
  karmaChooseSkull: (skullId: string | null) => void
  /** Сдать текущий забег */
  abandonKarmaRun: () => void
  /** Закрыть обучение при первом входе (пройдено или пропущено) */
  completeKarmaTutorial: () => void
  resetDemo: () => void
  pushToast: (text: string, tone?: ToastTone) => void
  toasts: ToastItem[]
  dismissToast: (id: number) => void
  portalEl: HTMLElement | null
  setPortalEl: (el: HTMLElement | null) => void
}

const GameContext = createContext<GameContextValue | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(() => loadState())
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [portalEl, setPortalEl] = useState<HTMLElement | null>(null)
  const toastId = useRef(0)
  /** Зеркало открытых отделок для синхронной проверки в батчевых addGift. */
  const unlockedFinishesRef = useRef<GiftFinish[]>(state.profile.unlockedFinishes)

  useEffect(() => {
    unlockedFinishesRef.current = state.profile.unlockedFinishes
  }, [state.profile.unlockedFinishes])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* noop */
    }
  }, [state])

  // Накопление дохода коллекции: до 24 игровых часов, демо-время ускорено ×60.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setState((prev) => {
        const rate = incomeForInventory(prev.inventory)
        if (rate <= 0) return prev
        const cap = rate * INCOME_CAP_HOURS
        if (prev.bankedIncome >= cap) return prev
        const next = Math.min(cap, prev.bankedIncome + (rate * DEMO_TIME_SCALE) / 3600)
        return next === prev.bankedIncome ? prev : { ...prev, bankedIncome: next }
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const ownedGifts = useMemo<OwnedGift[]>(() => {
    return Object.entries(state.inventory)
      .flatMap(([key, count]) => {
        if (count <= 0) return []
        const { id, level } = parseStackKey(key)
        const gift = GIFT_MAP[id]
        if (!gift) return []
        return [
          {
            key,
            gift,
            level,
            count,
            incomePerHour: gift.income * giftLevelIncomeMultiplier(level),
            nextLevelCost:
              level < GIFT_MAX_LEVEL ? giftUpgradeCost(gift.rarity, level + 1) : null,
          },
        ]
      })
      .sort((a, b) => b.gift.value - a.gift.value || b.level - a.level || a.gift.name.localeCompare(b.gift.name))
  }, [state.inventory])

  const featuredStacks = useMemo<OwnedGift[]>(() => {
    const result: OwnedGift[] = []
    for (const id of state.profile.featured) {
      const candidates = ownedGifts.filter((item) => item.gift.id === id)
      if (candidates.length === 0) continue
      result.push(candidates[0])
      if (result.length >= MAX_FEATURED_GIFTS) break
    }
    return result
  }, [ownedGifts, state.profile.featured])

  const upgradeLevels = useMemo(() => upgradeLevelsFor(state.inventory), [state.inventory])
  const incomeRate = useMemo(() => incomeForInventory(state.inventory), [state.inventory])
  const incomeCap = incomeRate * INCOME_CAP_HOURS
  const totalGifts = useMemo(
    () => Object.values(state.inventory).reduce((acc, count) => acc + count, 0),
    [state.inventory],
  )
  const collectionValue = useMemo(
    () => ownedGifts.reduce((acc, item) => acc + item.gift.value * item.count, 0),
    [ownedGifts],
  )

  const ownedCount = useCallback(
    (id: string) =>
      Object.entries(state.inventory).reduce((acc, [key, count]) => {
        if (parseStackKey(key).id === id) return acc + count
        return acc
      }, 0),
    [state.inventory],
  )

  const ownedAt = useCallback(
    (id: string, level: number) => state.inventory[stackKey(id, level)] ?? 0,
    [state.inventory],
  )

  const pushToast = useCallback(
    (text: string, tone: ToastTone = 'default') => {
      const id = ++toastId.current
      // Ошибки остаются на экране дольше, чтобы их успели прочитать.
      const lifetime = tone === 'error' ? 4200 : 2400
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }])
      window.setTimeout(() => {
        setToasts((prev) =>
          prev.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)),
        )
      }, lifetime)
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id))
      }, lifetime + 320)
    },
    [],
  )

  const addCoins = useCallback((delta: number) => {
    setState((prev) => ({ ...prev, balance: Math.max(0, prev.balance + delta) }))
  }, [])

  const addPoints = useCallback((delta: number) => {
    if (!Number.isFinite(delta) || delta === 0) return
    setState((prev) => {
      if (delta > 0) {
        return {
          ...prev,
          points: prev.points + delta,
          pointsEarned: prev.pointsEarned + delta,
        }
      }
      return { ...prev, points: Math.max(0, prev.points + delta) }
    })
  }, [])

  const addGift = useCallback(
    (id: string, count = 1, level = 1) => {
      const gift = GIFT_MAP[id]
      if (!gift || count <= 0) return
      const key = stackKey(id, level)
      const finish = gift.finish

      // Подарок с фоном (Neon / Gilded / Onyx / Royal) навсегда открывает свой фон карты.
      let newlyUnlocked = false
      if (finish && !unlockedFinishesRef.current.includes(finish)) {
        unlockedFinishesRef.current = [...unlockedFinishesRef.current, finish]
        newlyUnlocked = true
      }

      setState((prev) => {
        const hasFinish =
          finish !== undefined && !prev.profile.unlockedFinishes.includes(finish)
        return {
          ...prev,
          inventory: { ...prev.inventory, [key]: (prev.inventory[key] ?? 0) + count },
          profile:
            hasFinish && finish
              ? {
                  ...prev.profile,
                  unlockedFinishes: [...prev.profile.unlockedFinishes, finish],
                }
              : prev.profile,
        }
      })

      if (newlyUnlocked && finish) {
        pushToast(
          `Новый фон карты «${backgroundById(finish).name}» — доступен в оформлении профиля`,
          'success',
        )
      }
    },
    [pushToast],
  )

  const removeGift = useCallback((id: string, count = 1, level = 1) => {
    const key = stackKey(id, level)
    setState((prev) => {
      const current = prev.inventory[key] ?? 0
      const next = current - count
      if (next <= 0) {
        const inventory = { ...prev.inventory }
        delete inventory[key]
        return { ...prev, inventory }
      }
      return { ...prev, inventory: { ...prev.inventory, [key]: next } }
    })
  }, [])

  const upgradeStack = useCallback(
    (key: string): UpgradeResult => {
      const { id, level } = parseStackKey(key)
      const gift = GIFT_MAP[id]
      const canonical = stackKey(id, level)
      if (!gift || (state.inventory[canonical] ?? 0) < 1) {
        return { ok: false, reason: 'missing' }
      }
      if (level >= GIFT_MAX_LEVEL) return { ok: false, reason: 'max' }
      const cost = giftUpgradeCost(gift.rarity, level + 1)
      if (state.points < cost) {
        return { ok: false, reason: 'points', cost, shortfall: cost - state.points }
      }
      setState((prev) => {
        const have = prev.inventory[canonical] ?? 0
        if (have < 1 || prev.points < cost) return prev
        const inventory = { ...prev.inventory }
        if (have === 1) delete inventory[canonical]
        else inventory[canonical] = have - 1
        const nextKey = stackKey(id, level + 1)
        inventory[nextKey] = (inventory[nextKey] ?? 0) + 1
        return {
          ...prev,
          points: prev.points - cost,
          inventory,
          stats: { ...prev.stats, giftsUpgraded: prev.stats.giftsUpgraded + 1 },
        }
      })
      return { ok: true, cost, level: level + 1 }
    },
    [state.inventory, state.points],
  )

  const claimIncome = useCallback((): number => {
    const amount = Math.floor(state.bankedIncome)
    if (amount <= 0) return 0
    setState((prev) => {
      const value = Math.floor(prev.bankedIncome)
      if (value <= 0) return prev
      return { ...prev, balance: prev.balance + value, bankedIncome: prev.bankedIncome - value }
    })
    return amount
  }, [state.bankedIncome])

  const noteBestDrop = useCallback((id: string) => {
    setState((prev) => {
      const gift = GIFT_MAP[id]
      if (!gift) return prev
      const currentBest = prev.stats.bestDropId ? GIFT_MAP[prev.stats.bestDropId] : undefined
      if (currentBest && currentBest.value >= gift.value) return prev
      return { ...prev, stats: { ...prev.stats, bestDropId: id } }
    })
  }, [])

  const bumpStat = useCallback((key: keyof Omit<GameStats, 'bestDropId'>, by = 1) => {
    setState((prev) => ({ ...prev, stats: { ...prev.stats, [key]: prev.stats[key] + by } }))
  }, [])

  const updateProfile = useCallback((patch: Partial<ProfileConfig>) => {
    setState((prev) => {
      const next: ProfileConfig = { ...prev.profile }
      if (patch.featured) {
        const seen = new Set<string>()
        const clean: string[] = []
        for (const id of patch.featured) {
          if (GIFT_MAP[id] && !seen.has(id)) {
            seen.add(id)
            clean.push(id)
          }
        }
        next.featured = clean.slice(0, MAX_FEATURED_GIFTS)
      }
      const candidateBg = patch.bgId
        ? PROFILE_BACKGROUNDS.find((item) => item.id === patch.bgId)
        : undefined
      if (candidateBg) {
        const levels = upgradeLevelsFor(prev.inventory)
        const allowed = isBackgroundUnlocked(candidateBg, levels, next.unlockedFinishes)
        if (allowed) {
          next.bgId = candidateBg.id
          // Новый фон — новый характер карты: показываем шейдер, закреплённый за фоном.
          if (patch.designIndex === undefined) next.designIndex = candidateBg.shader
        } else if (prev.profile.bgId === candidateBg.id) {
          // Текущий фон мог остаться выбранным только до сброса — не даём выбрать закрытый.
          next.bgId = DEFAULT_PROFILE_BG
        }
      }
      if (patch.accentId && PROFILE_ACCENTS.some((item) => item.id === patch.accentId)) {
        next.accentId = patch.accentId
      }
      const designIndex = designIndexOrNull(patch.designIndex)
      if (designIndex !== null) next.designIndex = designIndex
      return { ...prev, profile: next }
    })
  }, [])

  /* ---------- DICE OF KARMA: рогалик с кубиками и черепами ---------- */

  const startKarmaRun = useCallback(() => {
    // Кубики бросаются до setState: обновление состояния должно оставаться чистым.
    const run = beginKarmaRun(Math.random)
    setState((prev) => {
      const unlocked = ensureUnlocked(prev.karma.unlocked)
      return {
        ...prev,
        karma: {
          ...prev.karma,
          unlocked,
          runs: prev.karma.runs + 1,
          run,
        },
      }
    })
  }, [])

  const karmaToggleKeep = useCallback((index: number) => {
    setState((prev) => {
      if (!prev.karma.run) return prev
      const run = karmaToggleKeepRun(prev.karma.run, index)
      if (run === prev.karma.run) return prev
      return { ...prev, karma: { ...prev.karma, run } }
    })
  }, [])

  const karmaReroll = useCallback(() => {
    const runNow = state.karma.run
    if (!runNow) return
    const nextRun = karmaRerollRun(runNow, Math.random)
    if (!nextRun) return
    setState((prev) => {
      const prevRun = prev.karma.run
      if (
        !prevRun ||
        prevRun.phase !== 'playing' ||
        prevRun.nonce !== runNow.nonce ||
        prevRun.rerollsLeft !== runNow.rerollsLeft
      ) {
        return prev
      }
      return { ...prev, karma: { ...prev.karma, run: nextRun } }
    })
  }, [state.karma.run])

  const resetDemo = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY)
      localStorage.removeItem(LEGACY_KEY)
    } catch {
      /* noop */
    }
    unlockedFinishesRef.current = []
    setState(createInitialState())
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }, [])

  const karmaScoreHand = useCallback(() => {
    const currentKarma = state.karma
    const runNow = currentKarma.run
    if (!runNow || runNow.phase !== 'playing') return
    const result = karmaScoreHandPure(runNow, currentKarma.unlocked, Math.random)
    const reward = result.reward
    if (!reward && result.run === runNow) return

    const unlockedNext =
      reward && reward.newlyUnlocked.length > 0
        ? [
            ...currentKarma.unlocked,
            ...reward.newlyUnlocked.filter((id) => !currentKarma.unlocked.includes(id)),
          ]
        : currentKarma.unlocked

    setState((prev) => {
      const prevRun = prev.karma.run
      if (
        !prevRun ||
        prevRun.phase !== 'playing' ||
        prevRun.nonce !== runNow.nonce ||
        prevRun.handInStage !== runNow.handInStage ||
        prevRun.score !== runNow.score
      ) {
        return prev
      }
      return {
        ...prev,
        balance: prev.balance + (reward?.coins ?? 0),
        points: prev.points + (reward?.points ?? 0),
        pointsEarned: prev.pointsEarned + (reward?.points ?? 0),
        stats: {
          ...prev.stats,
          karmaWins: prev.stats.karmaWins + (reward?.won ? 1 : 0),
          karmaLosses: prev.stats.karmaLosses + (reward?.lost ? 1 : 0),
        },
        karma: {
          ...prev.karma,
          unlocked: unlockedNext,
          bestStage: reward?.cleared
            ? Math.max(prev.karma.bestStage, reward.stage)
            : prev.karma.bestStage,
          runs: prev.karma.runs,
          wins: prev.karma.wins + (reward?.won ? 1 : 0),
          run: result.run,
        },
      }
    })

    if (reward?.cleared) {
      pushToast(
        reward.won
          ? `Побег удался! +${fmt(reward.coins)} монет и +${reward.points} очков`
          : `Круг ${reward.stage} пройден · +${fmt(reward.coins)} монет, +${reward.points} очков`,
        'success',
      )
    } else if (reward?.lost) {
      pushToast(`Круг ${reward.stage} не пройден: Кальма забрала забег`, 'error')
    }
  }, [state.karma, pushToast])

  const karmaChooseSkull = useCallback(
    (skullId: string | null) => {
      const currentKarma = state.karma
      const runNow = currentKarma.run
      if (!runNow || runNow.phase !== 'chooseSkull') return
      const nextRun = karmaAdvanceStage(runNow, skullId, Math.random)
      setState((prev) => {
        const prevRun = prev.karma.run
        if (
          !prevRun ||
          prevRun.phase !== 'chooseSkull' ||
          prevRun.stage !== runNow.stage ||
          prevRun.nonce !== runNow.nonce
        ) {
          return prev
        }
        return { ...prev, karma: { ...prev.karma, run: nextRun } }
      })
      if (skullId && SKULL_MAP[skullId]) {
        pushToast(`${SKULL_MAP[skullId].name} в колоде черепов`, 'success')
      }
    },
    [state.karma, pushToast],
  )

  const completeKarmaTutorial = useCallback(() => {
    setState((prev) =>
      prev.karma.tutorialSeen
        ? prev
        : { ...prev, karma: { ...prev.karma, tutorialSeen: true } },
    )
  }, [])

  const abandonKarmaRun = useCallback(() => {
    setState((prev) => {
      const run = prev.karma.run
      if (!run || (run.phase !== 'playing' && run.phase !== 'chooseSkull')) return prev
      return {
        ...prev,
        stats: { ...prev.stats, karmaLosses: prev.stats.karmaLosses + 1 },
        karma: { ...prev.karma, run: karmaAbandon(run) },
      }
    })
    pushToast('Забег сдан: Кальма довольна', 'error')
  }, [pushToast])

  const value = useMemo<GameContextValue>(
    () => ({
      state,
      ownedGifts,
      featuredStacks,
      upgradeLevels,
      incomeRate,
      incomeCap,
      totalGifts,
      collectionValue,
      ownedCount,
      ownedAt,
      addCoins,
      addPoints,
      addGift,
      removeGift,
      upgradeStack,
      claimIncome,
      noteBestDrop,
      bumpStat,
      updateProfile,
      startKarmaRun,
      karmaToggleKeep,
      karmaReroll,
      karmaScoreHand,
      karmaChooseSkull,
      abandonKarmaRun,
      completeKarmaTutorial,
      resetDemo,
      pushToast,
      toasts,
      dismissToast,
      portalEl,
      setPortalEl,
    }),
    [
      state,
      ownedGifts,
      featuredStacks,
      upgradeLevels,
      incomeRate,
      incomeCap,
      totalGifts,
      collectionValue,
      ownedCount,
      ownedAt,
      addCoins,
      addPoints,
      addGift,
      removeGift,
      upgradeStack,
      claimIncome,
      noteBestDrop,
      bumpStat,
      updateProfile,
      startKarmaRun,
      karmaToggleKeep,
      karmaReroll,
      karmaScoreHand,
      karmaChooseSkull,
      abandonKarmaRun,
      completeKarmaTutorial,
      resetDemo,
      pushToast,
      toasts,
      dismissToast,
      portalEl,
    ],
  )

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext)
  if (!ctx) throw new Error('useGame must be used within GameProvider')
  return ctx
}
