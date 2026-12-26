import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  Flame,
  ListFilter,
  Plus,
  RefreshCw,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  CASES,
  CASE_MAP,
  caseDrops,
  caseGiftDrops,
  casePointsChance,
  RARITY_LABEL,
  rollCase,
  rollMythicCraft,
  type CaseDef,
  type CaseDrop,
  type CaseRoll,
  type Gift,
} from '@/data/catalog'
import {
  casePoints,
  MYTHIC_CRAFT_COST,
  MYTHIC_CRAFT_GIFTS,
} from '@/data/economy'
import { useGame } from '@/state/GameContext'
import { fmt, giftWord, pct, plural } from '@/lib/format'
import { haptic, hapticNotify } from '@/lib/telegram'
import { prefersReducedMotion } from '@/lib/motion'
import { playTick, playWin } from '@/lib/sfx'
import { cn } from '@coss/ui/lib/utils'
import { ArtImage } from '@/components/ArtImage'
import { BalancePill } from '@/components/BalancePill'
import { CoinIcon } from '@/components/CoinIcon'
import { GiftArt } from '@/components/GiftArt'
import { GiftPickerSheet } from '@/components/GiftPickerSheet'
import { PhoneDialog } from '@/components/PhoneDialog'
import { RarityBadge } from '@/components/RarityBadge'
import { Segmented } from '@/components/ui/Segmented'
import { SubHeader } from '@/components/SubHeader'

type CaseView = 'cases' | 'craft'
type CssVars = CSSProperties & Record<`--${string}`, string | number>

/* ------------------------------------------------------------------ */
/*  Рулетка: геометрия и лента                                         */
/* ------------------------------------------------------------------ */

const ITEM_W = 82
const GAP = 8
const PAD = 8
const WIN_INDEX = 52
const STRIP_LEN = 60
const SPIN_MS = 4600
const START_INDEX = 2
/** Разъезд одной рулетки в несколько: длительность CSS-перехода и пауза между слотами. */
const FAN_MS = 560
const LANE_GAP = 6
/** Сколько кейсов можно открыть за одно нажатие: ×1–×5. */
const OPEN_COUNTS = [1, 2, 3, 4, 5] as const

type OpenCount = (typeof OPEN_COUNTS)[number]
type SpinPhase = 'idle' | 'merging' | 'spinning' | 'result'

interface RouletteLane {
  id: number
  strip: CaseRoll[]
  winner: CaseRoll | null
  /** Случайный сдвиг остановки, чтобы выигрыш не вставал пиксель в пиксель. */
  jitter: number
  /** Победный слот подсвечен и показывает результат. */
  won: boolean
}

interface RouletteGeom {
  /** Ширина одной дорожки после разъезда. */
  laneW: number
  itemW: number
  artW: number
  gap: number
  pad: number
  step: number
  /** Ширина растушёвки краёв в пикселях экрана (не масштабируется вместе с дорожкой). */
  fade: number
}

/**
 * Геометрия лент: одна широкая рулетка — штатные 82 px на айтем;
 * в мультирежиме айтемы и арт поджимаются под ширину дорожки, чтобы
 * даже три рулетки на 320 px оставались читаемыми.
 */
function geometryFor(stageW: number, count: OpenCount): RouletteGeom {
  const width = Math.max(220, stageW || 360)
  const single = count === 1
  const laneW = (width - LANE_GAP * (count - 1)) / count
  const itemW = single ? ITEM_W : Math.max(48, Math.min(ITEM_W, Math.floor(laneW - 4)))
  const gap = single ? GAP : 6
  const artW = single ? 52 : Math.max(34, Math.min(52, itemW - (itemW < 64 ? 16 : 14)))
  return {
    laneW,
    itemW,
    artW,
    gap,
    pad: PAD,
    step: itemW + gap,
    fade: single ? 28 : 12,
  }
}

const SINGLE_GEOM = geometryFor(360, 1)

/** Центр айтема idx относительно левого края трека (у трека padding 8). */
const centerOf = (idx: number, geom: RouletteGeom = SINGLE_GEOM) =>
  geom.pad + idx * geom.step + geom.itemW / 2

function buildStrip(caseDef: CaseDef, winner?: CaseRoll): CaseRoll[] {
  const strip = Array.from({ length: STRIP_LEN }, () => rollCase(caseDef))
  if (winner) strip[WIN_INDEX] = winner
  return strip
}

function buildIdleLane(caseDef: CaseDef, id: number): RouletteLane {
  return { id, strip: buildStrip(caseDef), winner: null, jitter: 0, won: false }
}

/** Короткая сводка для нескольких результатов: подарки, пустые исходы и все начисленные очки. */
function summarizeRolls(rolls: CaseRoll[], basePoints: number): string {
  let gifts = 0
  let pointsRolls = 0
  let bonusPoints = 0
  for (const roll of rolls) {
    if (roll.kind === 'gift') {
      gifts += 1
    } else {
      pointsRolls += 1
      bonusPoints += roll.points
    }
  }
  const totalPoints = basePoints * rolls.length + bonusPoints
  const pointsLabel = `+${fmt(totalPoints)} ${plural(totalPoints, ['очко', 'очка', 'очков'])}`
  if (gifts === 0) return `Без подарков · ${pointsLabel}`
  if (pointsRolls === 0) return `${gifts} ${giftWord(gifts)} в коллекции · ${pointsLabel}`
  const noGift = pointsRolls === 1 ? '1 без подарка' : `${pointsRolls} без подарков`
  return `${gifts} ${giftWord(gifts)} в коллекции, ${noGift} · ${pointsLabel}`
}

function rollKey(roll: CaseRoll, index: number): string {
  return roll.kind === 'gift' ? `${roll.gift.id}-${index}` : `points-${roll.points}-${index}`
}

const CONFETTI_COLORS = ['#E8B45A', '#F4F3EF', '#54D3A2', '#F23A55', '#62A9F5']

/** Плоские конфетти для редких дропов; позиции считаются один раз на результат. */
function Confetti({ seed }: { seed: string }) {
  const pieces = useMemo(() => {
    let state = 0
    for (let i = 0; i < seed.length; i++) state = (state * 31 + seed.charCodeAt(i)) >>> 0
    const next = () => {
      state = (state * 1664525 + 1013904223) >>> 0
      return state / 0xffffffff
    }
    return Array.from({ length: 20 }, (_, index) => ({
      key: index,
      color: CONFETTI_COLORS[Math.floor(next() * CONFETTI_COLORS.length)],
      x: Math.round((next() * 2 - 1) * 160),
      y: Math.round(-40 + next() * 190),
      r: Math.round((next() * 2 - 1) * 320),
      delay: Math.round(next() * 110),
    }))
  }, [seed])

  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((piece) => (
        <span
          key={piece.key}
          className="confetti__piece"
          style={
            {
              '--piece-color': piece.color,
              '--piece-x': `${piece.x}px`,
              '--piece-y': `${piece.y}px`,
              '--piece-r': `${piece.r}deg`,
              '--piece-delay': `${piece.delay}ms`,
            } as CssVars
          }
        />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Экран: список кейсов / крафт / детальный кейс                      */
/* ------------------------------------------------------------------ */

interface CasesScreenProps {
  openCaseId?: string | null
  onOpenCaseConsumed?: () => void
}

export function CasesScreen({ openCaseId, onOpenCaseConsumed }: CasesScreenProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    openCaseId && CASE_MAP[openCaseId] ? openCaseId : null,
  )
  const [view, setView] = useState<CaseView>('cases')

  useEffect(() => {
    if (openCaseId && CASE_MAP[openCaseId]) {
      setSelectedId(openCaseId)
      setView('cases')
      onOpenCaseConsumed?.()
    }
  }, [openCaseId, onOpenCaseConsumed])

  const selected = selectedId ? CASE_MAP[selectedId] : null
  if (selected) {
    return <CaseDetail caseDef={selected} onBack={() => setSelectedId(null)} />
  }
  if (view === 'craft') {
    return <CraftView view={view} onView={setView} />
  }
  return <CaseList view={view} onView={setView} onSelect={setSelectedId} />
}

function CasesTop({
  view,
  onView,
}: {
  view: CaseView
  onView: (view: CaseView) => void
}) {
  return (
    <>
      <header className="topbar">
        <div className="min-w-0">
          <h1 className="topbar__title">Кейсы</h1>
        </div>
        <BalancePill />
      </header>

      <Segmented<CaseView>
        ariaLabel="Раздел кейсов"
        value={view}
        onChange={(next) => {
          if (next === view) return
          haptic('light')
          onView(next)
        }}
        options={[
          { value: 'cases', label: 'Кейсы' },
          { value: 'craft', label: 'Мифический крафт', icon: <Flame size={14} /> },
        ]}
      />
    </>
  )
}

function CaseList({
  view,
  onView,
  onSelect,
}: {
  view: CaseView
  onView: (view: CaseView) => void
  onSelect: (id: string) => void
}) {
  return (
    <div className="screen cases-screen">
      <CasesTop view={view} onView={onView} />

      <div className="case-grid mt-3">
        {CASES.map((caseDef) => {
          const giftDrops = caseGiftDrops(caseDef)
          const topDrop = giftDrops[0]
          const risk = Math.round(casePointsChance(caseDef))
          const hero = caseDef.heroGiftId
          const small = caseDef.visualGiftIds.filter((id) => id !== hero)
          const tilt = caseDef.id === 'mythic' ? '-5deg' : caseDef.id === 'neon' ? '-4deg' : '4deg'
          const eager = caseDef.id === 'starter' || caseDef.id === 'neon'
          return (
            <button
              key={caseDef.id}
              type="button"
              className="case-tile"
              style={{ '--case-accent': caseDef.accent.color } as CssVars}
              onClick={() => {
                haptic('light')
                onSelect(caseDef.id)
              }}
              aria-label={`Кейс ${caseDef.name}: цена ${fmt(caseDef.price)} монет, риск только очков ${risk}%, ${giftDrops.length} ${giftWord(giftDrops.length)}`}
            >
              <span className="case-tile__cover">
                <ArtImage
                  kind="cases"
                  name={caseDef.id}
                  alt={`Кейс ${caseDef.name}`}
                  eager={eager}
                  fallback={
                    <span className="case-tile__fallback" aria-hidden="true">
                      <GiftArt
                        id={hero}
                        eager={eager}
                        className="case-tile__hero"
                        style={{ '--tilt': tilt } as CssVars}
                      />
                      {small[0] ? (
                        <GiftArt id={small[0]} className="case-tile__small case-tile__small--a" />
                      ) : null}
                      {small[1] ? (
                        <GiftArt id={small[1]} className="case-tile__small case-tile__small--b" />
                      ) : null}
                    </span>
                  }
                />
                <span className="case-tile__risk">Риск {risk}%</span>
              </span>

              <span className="case-tile__body">
                <span className="case-tile__name">{caseDef.name}</span>
                <span className="case-tile__meta">
                  до {fmt(topDrop.gift.value)} · {giftDrops.length} {giftWord(giftDrops.length)}
                </span>
                <span className="case-tile__price">
                  <CoinIcon size={13} />
                  <span className="t-num">{fmt(caseDef.price)}</span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Детальный экран кейса                                              */
/* ------------------------------------------------------------------ */

function DropOutcomeCard({ drop }: { drop: CaseDrop }) {
  if (drop.kind === 'points') {
    return (
      <div className="drop-card drop-card--points rarity-common">
        <div className="drop-card__top">
          <span className="drop-card__art drop-card__art--points" aria-hidden="true">
            <Star size={26} fill="currentColor" />
          </span>
          <span className="drop-card__chance">{pct(drop.chance)}</span>
        </div>
        <p className="drop-card__name">{fmt(drop.points)} очков</p>
        <div className="drop-card__meta">
          <span className="drop-card__value drop-card__value--muted">без подарка</span>
          <RarityBadge rarity="common" label="Очки" />
        </div>
      </div>
    )
  }
  return (
    <div className={`drop-card rarity-${drop.gift.rarity}`}>
      <div className="drop-card__top">
        <GiftArt id={drop.gift.id} alt={drop.gift.name} className="drop-card__art" />
        <span className="drop-card__chance">{pct(drop.chance)}</span>
      </div>
      <p className="drop-card__name">{drop.gift.name}</p>
      <div className="drop-card__meta">
        <span className="drop-card__value">
          <CoinIcon size={12} />
          <span className="t-num">{fmt(drop.gift.value)}</span>
        </span>
        <RarityBadge rarity={drop.gift.rarity} />
      </div>
    </div>
  )
}

/** Компактная карточка одного из нескольких выпавших исходов. */
function ResultMiniCard({ roll, index }: { roll: CaseRoll; index: number }) {
  const style = { '--result-index': index } as CssVars
  if (roll.kind === 'points') {
    return (
      <article className="result-card result-card--points" style={style}>
        <span className="result-card__art result-card__art--points" aria-hidden="true">
          <Star size={22} fill="currentColor" />
        </span>
        <p className="result-card__name">{fmt(roll.points)} очков</p>
        <span className="result-card__meta">
          <RarityBadge rarity="common" label="Очки" className="!px-1.5 !text-[10px]" />
        </span>
        <span className="result-card__value result-card__value--muted">без подарка</span>
      </article>
    )
  }
  const gift = roll.gift
  return (
    <article className={`result-card rarity-${gift.rarity}`} style={style}>
      <span className="result-card__art">
        <GiftArt id={gift.id} alt="" className="result-card__art-img" />
      </span>
      <p className="result-card__name">{gift.name}</p>
      <span className="result-card__meta">
        <RarityBadge rarity={gift.rarity} className="!px-1.5 !text-[10px]" />
      </span>
      <span className="result-card__value">
        <CoinIcon size={11} />
        <span className="t-num">{fmt(gift.value)}</span>
      </span>
    </article>
  )
}

function CaseDetail({ caseDef, onBack }: { caseDef: CaseDef; onBack: () => void }) {
  const { state, addCoins, addPoints, addGift, bumpStat, noteBestDrop, pushToast, ownedCount } =
    useGame()
  const [phase, setPhase] = useState<SpinPhase>('idle')
  const [count, setCount] = useState<OpenCount>(1)
  const [fanned, setFanned] = useState(false)
  const [lanes, setLanes] = useState<RouletteLane[]>(() => [buildIdleLane(caseDef, 0)])
  const [stageW, setStageW] = useState(0)
  const [contentsOpen, setContentsOpen] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const stageRef = useRef<HTMLDivElement>(null)
  const trackRefs = useRef<(HTMLDivElement | null)[]>([])
  const rafRef = useRef<number | null>(null)
  const fanRafRef = useRef<number | null>(null)
  const mergeTimerRef = useRef<number | null>(null)
  const laneIdRef = useRef(0)
  const soundRef = useRef(true)

  const spinning = phase === 'spinning' || phase === 'merging'
  const geom = useMemo(() => geometryFor(stageW || 360, count), [stageW, count])
  const results =
    phase === 'result'
      ? lanes.flatMap((lane) => (lane.winner ? [lane.winner] : []))
      : []

  useEffect(() => {
    soundRef.current = soundOn
  }, [soundOn])

  // Ширина сцены: от неё зависит, сколько места получит каждая дорожка после разъезда.
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const apply = () => setStageW(el.clientWidth)
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(el)
    window.addEventListener('resize', apply)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', apply)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
      if (fanRafRef.current) window.cancelAnimationFrame(fanRafRef.current)
      if (mergeTimerRef.current) window.clearTimeout(mergeTimerRef.current)
    }
  }, [])

  // В покое и после остановки ставим ленты так, чтобы победный слот был под маркером.
  // Во время вращения позицию ведёт rAF-цикл ниже.
  useLayoutEffect(() => {
    if (phase === 'spinning') return
    const width = stageRef.current?.clientWidth || stageW
    if (!width) return
    const base = width / 2 - centerOf(WIN_INDEX, geom)
    lanes.forEach((lane, index) => {
      const track = trackRefs.current[index]
      if (!track) return
      track.style.transform = `translate3d(${base + (lane.winner ? lane.jitter : 0)}px, 0, 0)`
    })
  }, [phase, lanes, geom, stageW])

  const drops = caseDrops(caseDef)
  const rareDrop = caseGiftDrops(caseDef)[0]
  const risk = Math.round(casePointsChance(caseDef))
  const price = caseDef.price
  const totalCost = price * count
  const basePoints = casePoints(price)
  const result = results.length === 1 ? results[0] : null
  const owned = result?.kind === 'gift' ? ownedCount(result.gift.id) : 0
  const showConfetti = results.some(
    (roll) =>
      roll.kind === 'gift' &&
      (roll.gift.rarity === 'epic' ||
        roll.gift.rarity === 'legendary' ||
        roll.gift.rarity === 'mythic'),
  )
  const resultSeed = results
    .map((roll) =>
      roll.kind === 'gift' ? `${roll.gift.id}-${roll.gift.value}` : `points-${roll.points}`,
    )
    .join('|')
  // Карточки результата идут в один ряд: 2 или 3 колонки.
  // Для четырёх результатов — сетка 2×2, для пяти — две строки 3+2 по центру (6 колонок).
  const resultCols = results.length === 4 ? 2 : results.length === 5 ? 6 : Math.max(1, results.length)

  const announce = (rolls: CaseRoll[]) => {
    if (rolls.length === 1) {
      const roll = rolls[0]
      if (roll.kind === 'points') {
        hapticNotify('warning')
        if (soundRef.current) playTick(0.5)
        pushToast(`Без подарка · +${fmt(roll.points)} очков сверху`, 'default')
        return
      }
      const gift = roll.gift
      hapticNotify(gift.rarity === 'common' ? 'warning' : 'success')
      if (soundRef.current) {
        if (gift.rarity === 'common') playTick(0.6)
        else playWin()
      }
      pushToast(
        `${gift.name} в коллекции · +${fmt(basePoints)} ${plural(basePoints, ['очко', 'очка', 'очков'])}`,
        gift.rarity === 'common' ? 'default' : 'success',
      )
      return
    }

    const hasRareGift = rolls.some(
      (roll) => roll.kind === 'gift' && roll.gift.rarity !== 'common',
    )
    hapticNotify(hasRareGift ? 'success' : 'warning')
    if (soundRef.current) {
      if (hasRareGift) playWin()
      else playTick(0.6)
    }
    // Сводка нескольких результатов живёт в самом result-deck, чтобы тост не перекрывал карточки.
  }

  const changeCount = (raw: string) => {
    const next = Number(raw) as OpenCount
    if (spinning || next === count) return
    haptic('light')
    if (mergeTimerRef.current) {
      window.clearTimeout(mergeTimerRef.current)
      mergeTimerRef.current = null
    }
    setCount(next)
    setPhase('idle')
    setFanned(false)
    setLanes([buildIdleLane(caseDef, ++laneIdRef.current)])
  }

  /** Запускает новое открытие: одна широкая рулетка разъезжается в count дорожек и все крутятся. */
  const executeSpin = () => {
    const measured = stageRef.current?.clientWidth || stageW || 360
    const spinGeom = geometryFor(measured, count)
    const winners = Array.from({ length: count }, () => rollCase(caseDef))
    const jitterLimit =
      count === 1 ? 24 : Math.max(10, Math.min(20, Math.round(spinGeom.itemW * 0.28)))
    const jitters = winners.map(() => Math.round((Math.random() * 2 - 1) * jitterLimit))
    const nextLanes: RouletteLane[] = winners.map((winner, index) => ({
      id: ++laneIdRef.current,
      strip: buildStrip(caseDef, winner),
      winner,
      jitter: jitters[index],
      won: false,
    }))

    addCoins(-totalCost)
    addPoints(basePoints * count)
    bumpStat('casesOpened', count)
    for (const winner of winners) {
      if (winner.kind === 'gift') {
        addGift(winner.gift.id, 1)
        noteBestDrop(winner.gift.id)
      } else {
        addPoints(winner.points)
      }
    }

    if (prefersReducedMotion()) {
      setFanned(count > 1)
      setLanes(nextLanes.map((lane) => ({ ...lane, won: true })))
      setPhase('result')
      announce(winners)
      return
    }

    setFanned(false)
    setLanes(nextLanes)
    setPhase('spinning')
  }

  const spin = () => {
    if (spinning) return
    if (state.balance < totalCost) {
      hapticNotify('error')
      pushToast(`Не хватает ${fmt(totalCost - state.balance)} монет`, 'error')
      return
    }
    haptic('medium')

    // Повторное открытие: сначала плавно собираем разъехавшиеся рулетки в одну,
    // затем снова разводим их уже с новыми лентами.
    if (count > 1 && fanned && !prefersReducedMotion()) {
      setPhase('merging')
      setFanned(false)
      mergeTimerRef.current = window.setTimeout(() => {
        mergeTimerRef.current = null
        executeSpin()
      }, FAN_MS)
      return
    }
    executeSpin()
  }

  // Один rAF-цикл ведёт все дорожки синхронно: старт из одной точки, общая деселерация,
  // остановка на выигрыше каждой ленты. Пока идёт разъезд, ленты уже вращаются.
  useEffect(() => {
    if (phase !== 'spinning') return
    const el = stageRef.current
    if (!el) return
    const width = el.clientWidth || stageW || 360
    const g = geometryFor(width, count)
    const snapshot = lanes.filter(
      (lane): lane is RouletteLane & { winner: CaseRoll } => lane.winner !== null,
    )
    if (snapshot.length === 0) return
    const start = width / 2 - centerOf(START_INDEX, g)
    const targets = snapshot.map(
      (lane) => width / 2 - centerOf(WIN_INDEX, g) + lane.jitter,
    )
    const place = (value: number, laneIndex: number) => {
      const track = trackRefs.current[laneIndex]
      if (track) track.style.transform = `translate3d(${value}px, 0, 0)`
    }
    snapshot.forEach((_, index) => place(start, index))

    if (snapshot.length > 1) {
      // Даём браузеру отрисовать сложенные ленты и только потом разводим их CSS-переходом.
      fanRafRef.current = window.requestAnimationFrame(() => {
        fanRafRef.current = window.requestAnimationFrame(() => {
          fanRafRef.current = null
          setFanned(true)
        })
      })
    }

    const t0 = performance.now()
    let lastIndex = START_INDEX
    let lastSound = 0
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / SPIN_MS)
      // Сильное замедление в конце: ленты быстро летят и плавно останавливаются.
      const eased = 1 - Math.pow(1 - t, 5)
      snapshot.forEach((_, index) =>
        place(start + (targets[index] - start) * eased, index),
      )
      const current = start + (targets[0] - start) * eased
      const itemIndex = Math.round(
        (width / 2 - current - g.pad - g.itemW / 2) / g.step,
      )
      if (itemIndex !== lastIndex && itemIndex >= 0 && itemIndex < STRIP_LEN) {
        lastIndex = itemIndex
        const intensity = Math.max(0.08, 1 - t)
        if (soundRef.current && now - lastSound > 34) {
          lastSound = now
          playTick(intensity)
        }
        if (t > 0.45) haptic('light')
      }

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(frame)
      } else {
        rafRef.current = null
        targets.forEach((target, index) => place(target, index))
        setLanes((prev) =>
          prev.map((lane) => ({ ...lane, won: lane.winner !== null })),
        )
        setPhase('result')
        announce(snapshot.map((lane) => lane.winner))
      }
    }
    rafRef.current = window.requestAnimationFrame(frame)
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      if (fanRafRef.current) {
        window.cancelAnimationFrame(fanRafRef.current)
        fanRafRef.current = null
      }
    }
    // Цикл запускается ровно один раз на переход phase → 'spinning'.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  return (
    <div className="screen case-detail-screen">
      <SubHeader
        title={caseDef.name}
        onBack={onBack}
        backDisabled={spinning}
      />

      <section
        className="case-panel"
        style={{ '--case-accent': caseDef.accent.color } as CssVars}
        aria-label={`Кейс ${caseDef.name}`}
      >
        {showConfetti ? <Confetti seed={resultSeed} /> : null}

        <div className="case-meta">
          <div className="case-meta__list">
            <span>
              Топ-дроп <b>{pct(rareDrop.chance)}</b>
            </span>
            <span>
              Риск <b>{risk}%</b>
            </span>
          </div>
          <span className="chip chip--gold">
            <CoinIcon size={13} />
            <span className="t-num">{fmt(price)}</span>
          </span>
        </div>

        <div className="case-qty">
          <div className="case-qty__head">
            <span className="case-qty__label">Кейсов за раз</span>
            <span className="case-qty__total">
              <span>Итого</span>
              <CoinIcon size={12} />
              <b className="t-num">{fmt(totalCost)}</b>
            </span>
          </div>
          <Segmented
            ariaLabel="Кейсов за раз"
            className="case-qty__seg"
            value={String(count)}
            onChange={changeCount}
            disabled={spinning}
            options={OPEN_COUNTS.map((n) => ({
              value: String(n),
              label: `×${n}`,
              ariaLabel: `Открыть ${n} ${plural(n, ['кейс', 'кейса', 'кейсов'])} за раз`,
            }))}
          />
        </div>

        <div
          className="roulette-stage"
          ref={stageRef}
          data-qty={count}
          data-phase={phase}
          data-fanned={fanned && count > 1 ? 'true' : undefined}
          style={
            {
              '--ritem-w': `${geom.itemW}px`,
              '--ritem-art': `${geom.artW}px`,
              '--ritem-gap': `${geom.gap}px`,
              '--ritem-pad': `${geom.pad}px`,
            } as CssVars
          }
        >
          {lanes.map((lane, laneIndex) => {
            const isFannedLane = count > 1 && fanned && lanes.length > 1
            const stageWidth = stageW || 360
            const scale = isFannedLane ? geom.laneW / stageWidth : 1
            const inv = 1 / scale
            const dx = isFannedLane
              ? (laneIndex - (lanes.length - 1) / 2) * (geom.laneW + LANE_GAP)
              : 0
            return (
              <div
                key={lane.id}
                className="roulette-window roulette-lane"
                data-lane={laneIndex}
                data-lane-won={lane.won ? 'true' : undefined}
                style={
                  {
                    transform: `translate3d(${dx}px, 0, 0) scaleX(${scale})`,
                    // Компенсируем масштаб: после scaleX радиус и боковые рамки остаются
                    // ровно 14 px и 1 px, как у одиночной рулетки.
                    borderRadius: `${14 * inv}px / 14px`,
                    borderLeftWidth: `${inv}px`,
                    borderRightWidth: `${inv}px`,
                    '--roulette-fade': `${geom.fade * inv}px`,
                  } as CssVars
                }
              >
                <div
                  className="roulette-lane__content"
                  style={{ transform: `scaleX(${inv})` }}
                >
                  <div
                    className="roulette-track"
                    ref={(el) => {
                      trackRefs.current[laneIndex] = el
                    }}
                  >
                    {lane.strip.map((roll, index) => {
                      const isWinner = index === WIN_INDEX && lane.won && lane.winner !== null
                      if (roll.kind === 'points') {
                        return (
                          <div
                            key={rollKey(roll, index)}
                            className={cn(
                              'roulette-item',
                              'roulette-item--points',
                              isWinner && 'roulette-item--win-flash',
                            )}
                            data-won={isWinner ? 'true' : undefined}
                          >
                            <span className="roulette-item__points" aria-hidden="true">
                              <Star size={20} fill="currentColor" />
                            </span>
                            <span className="roulette-item__name">{fmt(roll.points)} очков</span>
                            <span className="roulette-item__value roulette-item__value--points">без подарка</span>
                          </div>
                        )
                      }
                      const gift = roll.gift
                      return (
                        <div
                          key={rollKey(roll, index)}
                          className={cn(
                            'roulette-item',
                            `rarity-${gift.rarity}`,
                            isWinner && 'roulette-item--win-flash',
                          )}
                          data-won={isWinner ? 'true' : undefined}
                        >
                          <GiftArt id={gift.id} alt={gift.name} className="roulette-item__art" />
                          <span className="roulette-item__name">{gift.name}</span>
                          <span className="roulette-item__value">
                            <CoinIcon size={10} />
                            <span className="t-num">{fmt(gift.value)}</span>
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="roulette-marker" aria-hidden="true" />
                </div>
              </div>
            )
          })}
        </div>

        {results.length === 1 && result ? (
          result.kind === 'gift' ? (
            <div className="result-banner" data-tone="win" role="status">
              <span className={`result-banner__icon rarity-${result.gift.rarity}`}>
                <GiftArt id={result.gift.id} alt={result.gift.name} className="h-7 w-7" />
              </span>
              <div className="result-banner__body">
                <p className="result-banner__title">Вам выпал {result.gift.name}</p>
                <p className="result-banner__text">
                  {RARITY_LABEL[result.gift.rarity]} · +{fmt(basePoints)}{' '}
                  {plural(basePoints, ['очко', 'очка', 'очков'])} · в коллекции ×{owned}
                </p>
              </div>
              <span className="result-banner__delta">+{fmt(result.gift.value)}</span>
            </div>
          ) : (
            <div className="result-banner" data-tone="lose" role="status">
              <span className="result-banner__icon result-banner__icon--points" aria-hidden="true">
                <Star size={18} fill="currentColor" />
              </span>
              <div className="result-banner__body">
                <p className="result-banner__title">Без подарка</p>
                <p className="result-banner__text">
                  +{fmt(basePoints + result.points)}{' '}
                  {plural(basePoints + result.points, ['очко', 'очка', 'очков'])} ·{' '}
                  {fmt(result.points)} сверху
                </p>
              </div>
              <span className="result-banner__delta result-banner__delta--loss">
                −{fmt(price)}
              </span>
            </div>
          )
        ) : results.length > 1 ? (
          <div className="result-deck" role="status" aria-live="polite">
            <p className="result-deck__summary">{summarizeRolls(results, basePoints)}</p>
            <div
              className="result-deck__grid"
              data-count={results.length}
              style={{ '--result-cols': resultCols } as CssVars}
              aria-hidden="true"
            >
              {results.map((roll, index) => (
                <ResultMiniCard
                  key={`${index}-${roll.kind === 'gift' ? roll.gift.id : `points-${roll.points}`}`}
                  roll={roll}
                  index={index}
                />
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <div className="case-actions">
        <button type="button" className="btn btn-primary btn-block" disabled={spinning} onClick={spin}>
          {spinning ? (
            'Крутим…'
          ) : (
            <>
              {results.length > 0
                ? count > 1
                  ? `Открыть ещё ${count} ${plural(count, ['кейс', 'кейса', 'кейсов'])}`
                  : 'Открыть ещё'
                : count > 1
                  ? `Открыть ${count} ${plural(count, ['кейс', 'кейса', 'кейсов'])}`
                  : 'Открыть кейс'}
              <span className="inline-flex items-center gap-1 opacity-90">
                <CoinIcon size={15} />
                <span className="t-num">{fmt(totalCost)}</span>
              </span>
            </>
          )}
        </button>
        {!spinning && state.balance < totalCost ? (
          <p className="case-actions__note case-actions__note--warn">
            Не хватает {fmt(totalCost - state.balance)} монет —{' '}
            {count > 1 ? 'уменьшите количество или заберите доход в лобби' : 'заберите доход в лобби'}
          </p>
        ) : null}
      </div>

      <div className="case-foot">
        <button
          type="button"
          className="section-link case-odds-link case-foot__btn"
          onClick={() => setContentsOpen(true)}
        >
          <ListFilter size={14} /> Состав и шансы
        </button>
        <button
          type="button"
          className="case-foot__btn"
          aria-label={soundOn ? 'Выключить звук рулетки' : 'Включить звук рулетки'}
          aria-pressed={soundOn}
          onClick={() => setSoundOn((prev) => !prev)}
        >
          {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
          {soundOn ? 'Звук вкл' : 'Звук выкл'}
        </button>
      </div>

      <CaseContentsSheet
        open={contentsOpen}
        onOpenChange={setContentsOpen}
        caseDef={caseDef}
        drops={drops}
      />
    </div>
  )
}

function CaseContentsSheet({
  open,
  onOpenChange,
  caseDef,
  drops,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  caseDef: CaseDef
  drops: CaseDrop[]
}) {
  const titleId = useId()
  const giftCount = drops.filter((drop) => drop.kind === 'gift').length
  const pointsCount = drops.length - giftCount
  // Сначала показываем рискованные исходы «только очки», затем подарки по убыванию цены.
  const orderedDrops = [
    ...drops.filter((drop) => drop.kind === 'points'),
    ...drops.filter((drop) => drop.kind === 'gift'),
  ]
  return (
    <PhoneDialog
      open={open}
      onOpenChange={onOpenChange}
      className="max-h-[86%]"
      labelledBy={titleId}
    >
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title" id={titleId}>
            {caseDef.name} · состав
          </h2>
          <p className="sheet-subtitle">
            {giftCount} {giftWord(giftCount)} · {pointsCount} {plural(pointsCount, ['исход с очками', 'исхода с очками', 'исходов с очками'])} · шанс за открытие
          </p>
        </div>
        <button
          type="button"
          className="icon-btn shrink-0"
          onClick={() => onOpenChange(false)}
          aria-label="Закрыть"
        >
          <X size={18} />
        </button>
      </div>
      <div className="sheet-body">
        <div className="drops-grid">
          {orderedDrops.map((drop) => (
            <DropOutcomeCard key={drop.id} drop={drop} />
          ))}
        </div>
      </div>
    </PhoneDialog>
  )
}

/* ------------------------------------------------------------------ */
/*  Мифический крафт: 3 любых подарка + 15 000 → 1 из 119              */
/* ------------------------------------------------------------------ */

interface SlotPick {
  key: string
  gift: Gift
  level: number
}

type CraftPhase = 'idle' | 'melting' | 'reveal'

function CraftView({ view, onView }: { view: CaseView; onView: (view: CaseView) => void }) {
  const {
    state,
    ownedGifts,
    addCoins,
    addGift,
    removeGift,
    bumpStat,
    noteBestDrop,
    pushToast,
  } = useGame()
  const [slots, setSlots] = useState<(SlotPick | null)[]>([null, null, null])
  const [melt, setMelt] = useState<SlotPick[] | null>(null)
  const [phase, setPhase] = useState<CraftPhase>('idle')
  const [result, setResult] = useState<Gift | null>(null)
  const [pickerSlot, setPickerSlot] = useState<number | null>(null)
  const timeoutRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current)
    }
  }, [])

  const usedByKey = new Map<string, number>()
  for (const slot of slots) {
    if (!slot) continue
    usedByKey.set(slot.key, (usedByKey.get(slot.key) ?? 0) + 1)
  }

  const items = ownedGifts.map((stack) => {
    const remaining = stack.count - (usedByKey.get(stack.key) ?? 0)
    return {
      id: stack.key,
      gift: stack.gift,
      badge: `×${Math.max(0, remaining)}`,
      hint: stack.level > 1 ? `Ур. ${stack.level} · ${fmt(stack.gift.value)}` : fmt(stack.gift.value),
      disabled: remaining <= 0,
    }
  })

  const filled = slots.filter((slot): slot is SlotPick => slot !== null)
  const full = filled.length === MYTHIC_CRAFT_GIFTS
  const canCraft = full && state.balance >= MYTHIC_CRAFT_COST && phase === 'idle'

  const announce = (gift: Gift) => {
    const rare = gift.rarity !== 'common'
    hapticNotify(rare ? 'success' : 'warning')
    if (rare) playWin()
    else playTick(0.6)
    pushToast(
      `${gift.name} создан из трёх подарков`,
      rare ? 'success' : 'default',
    )
  }

  const finishCraft = (winner: Gift) => {
    setPhase('reveal')
    setResult(winner)
    announce(winner)
  }

  const startCraft = () => {
    if (phase !== 'idle') return
    if (!full) {
      pushToast('Заполните все три слота', 'error')
      return
    }
    if (state.balance < MYTHIC_CRAFT_COST) {
      hapticNotify('error')
      pushToast(`Не хватает ${fmt(MYTHIC_CRAFT_COST - state.balance)} монет`, 'error')
      return
    }
    const picks = filled
    const winner = rollMythicCraft()

    addCoins(-MYTHIC_CRAFT_COST)
    for (const pick of picks) removeGift(pick.gift.id, 1, pick.level)
    addGift(winner.id, 1)
    bumpStat('craftsDone')
    noteBestDrop(winner.id)

    haptic('medium')
    playTick(1)
    setMelt(picks)
    setSlots([null, null, null])
    setResult(null)

    if (prefersReducedMotion()) {
      finishCraft(winner)
      return
    }

    setPhase('melting')
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null
      finishCraft(winner)
    }, 980)
  }

  const resetCraft = () => {
    haptic('light')
    setPhase('idle')
    setResult(null)
    setMelt(null)
    setSlots([null, null, null])
  }

  const removeSlot = (index: number) => {
    haptic('light')
    setSlots((prev) => prev.map((slot, i) => (i === index ? null : slot)))
  }

  const pickForSlot = (itemId?: string) => {
    if (pickerSlot === null) return
    const stack = ownedGifts.find((entry) => entry.key === itemId)
    if (!stack) return
    haptic('light')
    setSlots((prev) =>
      prev.map((slot, i) =>
        i === pickerSlot ? { key: stack.key, gift: stack.gift, level: stack.level } : slot,
      ),
    )
  }

  const showConfetti =
    phase === 'reveal' &&
    result !== null &&
    (result.rarity === 'epic' || result.rarity === 'legendary' || result.rarity === 'mythic')

  return (
    <div className="screen craft-screen">
      <CasesTop view={view} onView={onView} />

      <section className="craft-panel mt-3" aria-label="Мифический крафт">
        {showConfetti && result ? <Confetti seed={`craft-${result.id}-${result.value}`} /> : null}

        <div className="game-panel__top">
          <span className="t-label inline-flex items-center gap-1.5">
            <Flame size={13} /> Плавка подарков
          </span>
          <span className="chip chip--accent">3 подарка + {fmt(MYTHIC_CRAFT_COST)}</span>
        </div>

        {phase === 'reveal' && result ? (
          <div className="craft-stage">
            <div className={`craft-reveal rarity-${result.rarity}`}>
              <GiftArt id={result.id} alt={result.name} className="craft-reveal__art" />
              <p className="craft-reveal__name">{result.name}</p>
              <div className="craft-reveal__meta">
                <RarityBadge rarity={result.rarity} />
                <span className="craft-reveal__value">
                  <CoinIcon size={13} />
                  <span className="t-num">{fmt(result.value)}</span>
                </span>
              </div>
            </div>
            <span className="craft-stamp">Готово</span>
          </div>
        ) : (
          <>
            <div className="craft-slots">
              {[0, 1, 2].map((index) => {
                const melting = phase === 'melting'
                const pick = melting && melt ? melt[index] : slots[index]
                if (!pick) {
                  return (
                    <button
                      key={index}
                      type="button"
                      className="craft-slot"
                      disabled={phase !== 'idle'}
                      onClick={() => {
                        haptic('light')
                        setPickerSlot(index)
                      }}
                      aria-label={`Добавить подарок в слот ${index + 1}`}
                    >
                      <span className="craft-slot__index">{String(index + 1).padStart(2, '0')}</span>
                      <span className="craft-slot__plus">
                        <Plus size={18} />
                      </span>
                      <span className="craft-slot__empty-label">Добавить</span>
                    </button>
                  )
                }
                return (
                  <div
                    key={index}
                    className={cn(
                      'craft-slot',
                      `rarity-${pick.gift.rarity}`,
                      melting && 'craft-slot--melting',
                    )}
                    data-filled="true"
                    style={melting ? ({ '--melt-delay': `${index * 110}ms` } as CssVars) : undefined}
                  >
                    <span className="craft-slot__index">{String(index + 1).padStart(2, '0')}</span>
                    {!melting ? (
                      <button
                        type="button"
                        className="craft-slot__remove"
                        onClick={() => removeSlot(index)}
                        aria-label={`Убрать ${pick.gift.name} из слота ${index + 1}`}
                      >
                        <X size={13} />
                      </button>
                    ) : null}
                    <GiftArt id={pick.gift.id} alt={pick.gift.name} className="craft-slot__art" />
                    <span className="craft-slot__name">{pick.gift.name}</span>
                    <span className="craft-slot__meta">
                      {pick.level > 1 ? `Ур. ${pick.level} · ` : ''}
                      {fmt(pick.gift.value)}
                    </span>
                  </div>
                )
              })}
            </div>
            {phase === 'melting' ? (
              <p className="craft-melting-note" role="status">
                Плавим подарки…
              </p>
            ) : null}
          </>
        )}

        <div className="craft-actions">
          {phase === 'reveal' ? (
            <button type="button" className="btn btn-primary btn-block" onClick={resetCraft}>
              <RefreshCw size={16} /> Сплавить ещё
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={!canCraft}
              onClick={startCraft}
            >
              <Flame size={17} />
              {phase === 'melting' ? 'Плавим…' : 'Сплавить в мифический'}
              {phase === 'idle' ? (
                <span className="inline-flex items-center gap-1 opacity-90">
                  <CoinIcon size={14} />
                  <span className="t-num">{fmt(MYTHIC_CRAFT_COST)}</span>
                </span>
              ) : null}
            </button>
          )}
          {phase === 'idle' && full && state.balance < MYTHIC_CRAFT_COST ? (
            <p className="case-actions__note case-actions__note--warn">
              Не хватает {fmt(MYTHIC_CRAFT_COST - state.balance)} монет
            </p>
          ) : null}
        </div>
      </section>

      <GiftPickerSheet
        open={pickerSlot !== null}
        onOpenChange={(open) => {
          if (!open) setPickerSlot(null)
        }}
        title="Подарок в плавку"
        items={items}
        onSelect={(_gift, item) => pickForSlot(item.id)}
      />
    </div>
  )
}
