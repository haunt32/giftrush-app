import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Plus, RefreshCw, Search, X } from 'lucide-react'
import { getGift, upgradeChance, upgradeTargetsFor, type Gift } from '@/data/catalog'
import { winPoints } from '@/data/economy'
import { useGame, type OwnedGift } from '@/state/GameContext'
import { fmt, fmtSigned, plural } from '@/lib/format'
import { haptic, hapticNotify } from '@/lib/telegram'
import { prefersReducedMotion } from '@/lib/motion'
import { useTween } from '@/lib/useTween'
import { playLose, playTick, playWin } from '@/lib/sfx'
import { cn } from '@coss/ui/lib/utils'
import { BalancePill } from '@/components/BalancePill'
import { CoinIcon } from '@/components/CoinIcon'
import { GiftArt } from '@/components/GiftArt'
import { Button } from '@/components/ui/Button'

type Phase = 'idle' | 'spinning' | 'done'

const SPIN_MS = 3400
const CHANCE_PRESETS = [10, 25, 50, 75, 89] as const
/** Указатель стоит снизу, поэтому центрируем выигрышный сектор вокруг 180°. */
const POINTER_DEG = 180

interface UpgradeResult {
  win: boolean
  chance: number
  stakeGift: Gift
  targetGift: Gift
  points: number
}

/** Пара для первого показа: цель ≥ ×1,5 и ≥ 10 000, максимальный шанс → Loot Bag → Scared Cat (50%). */
function pickDefaultPair(owned: OwnedGift[]): { stakeKey: string; targetId: string; chance: number } | null {
  const candidates: { stakeKey: string; targetId: string; chance: number }[] = []
  for (const stack of owned) {
    const threshold = Math.max(10_000, Math.ceil(stack.gift.value * 1.5))
    const target = upgradeTargetsFor(stack.gift.value).find((item) => item.value >= threshold)
    if (!target) continue
    candidates.push({
      stakeKey: stack.key,
      targetId: target.id,
      chance: upgradeChance(stack.gift.value, target.value),
    })
  }
  if (candidates.length === 0) return null
  candidates.sort((a, b) => b.chance - a.chance)
  return candidates[0]
}

function firstTargetId(stakeValue: number): string | null {
  return upgradeTargetsFor(stakeValue)[0]?.id ?? null
}

function targetForPreset(stakeValue: number, preset: number): Gift | null {
  const targets = upgradeTargetsFor(stakeValue)
  if (targets.length === 0) return null
  let best = targets[0]
  let bestDiff = Math.abs(upgradeChance(stakeValue, best.value) - preset)
  for (const gift of targets) {
    const diff = Math.abs(upgradeChance(stakeValue, gift.value) - preset)
    if (diff < bestDiff) {
      best = gift
      bestDiff = diff
    }
  }
  return best
}

const WHEEL_CX = 98
const WHEEL_CY = 98
const WHEEL_OUTER = 88
const WHEEL_INNER = 62

function wheelPoint(radius: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180
  return [WHEEL_CX + radius * Math.cos(rad), WHEEL_CY + radius * Math.sin(rad)]
}

/** Полное кольцо-донат: дорожка колеса между внешним и внутренним радиусом. */
function ringPath(): string {
  const [o1x, o1y] = wheelPoint(WHEEL_OUTER, 0)
  const [o2x, o2y] = wheelPoint(WHEEL_OUTER, 180)
  const [i1x, i1y] = wheelPoint(WHEEL_INNER, 0)
  const [i2x, i2y] = wheelPoint(WHEEL_INNER, 180)
  return [
    `M ${o1x} ${o1y}`,
    `A ${WHEEL_OUTER} ${WHEEL_OUTER} 0 1 1 ${o2x} ${o2y}`,
    `A ${WHEEL_OUTER} ${WHEEL_OUTER} 0 1 1 ${o1x} ${o1y} Z`,
    `M ${i1x} ${i1y}`,
    `A ${WHEEL_INNER} ${WHEEL_INNER} 0 1 0 ${i2x} ${i2y}`,
    `A ${WHEEL_INNER} ${WHEEL_INNER} 0 1 0 ${i1x} ${i1y} Z`,
  ].join(' ')
}

const WHEEL_RING = ringPath()

/** Сектор выигрыша в виде дуги кольца — не заходит под центральный хаб. */
function sectorPath(deg: number): string {
  if (deg >= 359.99) return WHEEL_RING
  const safe = Math.max(0.6, deg)
  const [osx, osy] = wheelPoint(WHEEL_OUTER, 0)
  const [oex, oey] = wheelPoint(WHEEL_OUTER, safe)
  const [iex, iey] = wheelPoint(WHEEL_INNER, safe)
  const [isx, isy] = wheelPoint(WHEEL_INNER, 0)
  const large = safe > 180 ? 1 : 0
  return [
    `M ${osx} ${osy}`,
    `A ${WHEEL_OUTER} ${WHEEL_OUTER} 0 ${large} 1 ${oex} ${oey}`,
    `L ${iex} ${iey}`,
    `A ${WHEEL_INNER} ${WHEEL_INNER} 0 ${large} 0 ${isx} ${isy} Z`,
  ].join(' ')
}

function scrollToBlock(el: HTMLElement | null, block: ScrollLogicalPosition = 'start') {
  el?.scrollIntoView({ block, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

/**
 * Апгрейд в духе референса: два предмета по бокам колеса, указатель снизу,
 * крупный шанс в центре, пресеты и одна кнопка. Ниже — «Мои предметы» и
 * «Выберите цель» прямо на экране, без промежуточных шитов и лишнего текста.
 */
export function UpgradeScreen({ onBack }: { onBack: () => void }) {
  const {
    ownedGifts,
    addGift,
    removeGift,
    addPoints,
    bumpStat,
    noteBestDrop,
    pushToast,
  } = useGame()

  const [initialPair] = useState(() => pickDefaultPair(ownedGifts))
  const [stakeKey, setStakeKey] = useState<string | null>(initialPair?.stakeKey ?? null)
  const [targetGiftId, setTargetGiftId] = useState<string | null>(initialPair?.targetId ?? null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [result, setResult] = useState<UpgradeResult | null>(null)
  const [rotation, setRotation] = useState(
    () => POINTER_DEG - (Math.max(0.6, (initialPair?.chance ?? 0) * 3.6) / 2),
  )
  const [query, setQuery] = useState('')
  const timeoutRef = useRef<number | null>(null)
  const tickRef = useRef<number | null>(null)
  const panelRef = useRef<HTMLElement>(null)
  const ownRef = useRef<HTMLElement>(null)
  const targetRef = useRef<HTMLElement>(null)
  const bannerRef = useRef<HTMLDivElement>(null)

  const clearTimers = () => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current)
    if (tickRef.current) window.clearInterval(tickRef.current)
    timeoutRef.current = null
    tickRef.current = null
  }

  useEffect(() => clearTimers, [])

  const stakeStack = ownedGifts.find((stack) => stack.key === stakeKey) ?? null
  const stakeGift = stakeStack?.gift ?? null
  const targetGift = targetGiftId ? getGift(targetGiftId) : null
  const chance =
    stakeGift && targetGift && targetGift.value > stakeGift.value
      ? upgradeChance(stakeGift.value, targetGift.value)
      : 0

  const shownStake = result && phase !== 'idle' ? result.stakeGift : stakeGift
  const shownTarget = result && phase !== 'idle' ? result.targetGift : targetGift
  const shownChance = result && phase !== 'idle' ? result.chance : chance

  const spinning = phase === 'spinning'
  const finished = phase === 'done' && result !== null
  const canSpin = !spinning && stakeGift !== null && targetGift !== null && chance > 0
  const targetOptions = stakeGift ? upgradeTargetsFor(stakeGift.value) : []
  const normalizedQuery = query.trim().toLowerCase()
  const visibleTargets = normalizedQuery
    ? targetOptions.filter((gift) => gift.name.toLowerCase().includes(normalizedQuery))
    : targetOptions

  const activePreset = CHANCE_PRESETS.reduce((best, preset) =>
    Math.abs(preset - shownChance) < Math.abs(best - shownChance) ? preset : best,
  )

  /* В покое выигрышный сектор всегда стоит под нижним указателем. */
  useEffect(() => {
    if (phase !== 'idle') return
    const targetMod = POINTER_DEG - Math.max(0.6, chance * 3.6) / 2
    setRotation((prev) => {
      const prevMod = ((prev % 360) + 360) % 360
      let delta = targetMod - prevMod
      if (delta > 180) delta -= 360
      if (delta < -180) delta += 360
      return Math.abs(delta) < 0.01 ? prev : prev + delta
    })
  }, [phase, chance])

  const changeStake = (stack: OwnedGift, revealArena: boolean) => {
    if (spinning) return
    haptic('light')
    setStakeKey(stack.key)
    const currentTarget = targetGiftId ? getGift(targetGiftId) : null
    if (!currentTarget || upgradeChance(stack.gift.value, currentTarget.value) <= 0) {
      setTargetGiftId(firstTargetId(stack.gift.value))
    }
    setResult(null)
    setPhase('idle')
    if (revealArena) window.requestAnimationFrame(() => scrollToBlock(panelRef.current))
  }

  const chooseTarget = (gift: Gift) => {
    if (spinning) return
    haptic('light')
    setTargetGiftId(gift.id)
    setResult(null)
    setPhase('idle')
    window.requestAnimationFrame(() => scrollToBlock(panelRef.current))
  }

  const choosePreset = (preset: number) => {
    if (spinning || !stakeGift) return
    const target = targetForPreset(stakeGift.value, preset)
    if (!target) return
    haptic('light')
    setTargetGiftId(target.id)
    setResult(null)
    setPhase('idle')
  }

  const revealFromCard = (which: 'stake' | 'target') => {
    if (spinning) return
    haptic('light')
    const el = which === 'stake' ? ownRef.current : targetRef.current
    window.requestAnimationFrame(() => scrollToBlock(el))
  }

  const announce = (win: boolean, snapshot: UpgradeResult) => {
    hapticNotify(win ? 'success' : 'error')
    if (win) playWin()
    else playLose()
    pushToast(
      win
        ? `${snapshot.targetGift.name} в коллекции · +${fmt(snapshot.points)} ${plural(snapshot.points, ['очко', 'очка', 'очков'])}`
        : `${snapshot.stakeGift.name} сгорел`,
      win ? 'success' : 'error',
    )
  }

  const revealBanner = () => {
    window.setTimeout(() => {
      bannerRef.current?.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      })
    }, 60)
  }

  const spin = () => {
    if (phase === 'spinning') return
    if (!stakeStack || !stakeGift || !targetGift || chance <= 0) {
      pushToast('Выберите подарок и цель', 'error')
      return
    }

    const win = Math.random() * 100 < chance
    const winDeg = chance * 3.6
    const margin = Math.min(10, Math.max(1.5, chance * 0.16)) * 3.6
    const readAngle = win
      ? winDeg > margin * 2 + 4
        ? margin + Math.random() * (winDeg - margin * 2)
        : winDeg / 2 + (Math.random() - 0.5) * Math.max(0, winDeg * 0.3)
      : winDeg + 4 + Math.random() * Math.max(1, 360 - winDeg - 10)

    // Указатель снизу: после поворота сектор [R, R + winDeg] должен накрыть 180°.
    const targetMod = (((POINTER_DEG - readAngle) % 360) + 360) % 360
    const currentMod = ((rotation % 360) + 360) % 360
    const deltaToTarget = ((targetMod - currentMod) + 360) % 360
    const nextRotation = rotation + 360 * 5 + deltaToTarget
    const points = win ? winPoints(stakeGift.value) : 0
    const snapshot: UpgradeResult = { win, chance, stakeGift, targetGift, points }

    removeGift(stakeGift.id, 1, stakeStack.level)
    if (win) {
      addGift(targetGift.id, 1)
      addPoints(points)
      bumpStat('upgradesWon')
      noteBestDrop(targetGift.id)
    } else {
      bumpStat('upgradesLost')
    }

    clearTimers()
    setResult(snapshot)
    setRotation(nextRotation)
    haptic('medium')

    if (prefersReducedMotion()) {
      setPhase('done')
      announce(win, snapshot)
      revealBanner()
      return
    }

    setPhase('spinning')
    playTick(1)
    tickRef.current = window.setInterval(() => playTick(0.5), 170)
    timeoutRef.current = window.setTimeout(() => {
      clearTimers()
      setPhase('done')
      announce(win, snapshot)
      revealBanner()
    }, SPIN_MS)
  }

  const nextRound = () => {
    setPhase('idle')
    setResult(null)
    window.requestAnimationFrame(() => scrollToBlock(panelRef.current))
    const stillHasStake = stakeKey !== null && ownedGifts.some((stack) => stack.key === stakeKey)
    if (!stillHasStake) {
      const pair = pickDefaultPair(ownedGifts)
      setStakeKey(pair?.stakeKey ?? null)
      setTargetGiftId(pair?.targetId ?? null)
      return
    }
    const currentTarget = targetGiftId ? getGift(targetGiftId) : null
    if (!stakeGift || !currentTarget || upgradeChance(stakeGift.value, currentTarget.value) <= 0) {
      setTargetGiftId(stakeGift ? firstTargetId(stakeGift.value) : null)
    }
  }

  // Дуга шанса плавно перетекает к новому значению, пока игрок выбирает цель или пресет.
  const sweepChance = useTween(shownChance, spinning ? 0 : 280)
  const winDeg = Math.max(0.6, sweepChance * 3.6)
  const sector = sectorPath(winDeg)

  return (
    <div className="screen upgrade-screen">
      <header className="topbar upgrade-top">
        <div className="flex min-w-0 items-center gap-2.5">
          <button type="button" className="back-btn shrink-0" onClick={onBack} aria-label="Назад">
            <ArrowLeft size={18} />
          </button>
          <h1 className="topbar__title">Апгрейд</h1>
        </div>
        <BalancePill />
      </header>

      <section ref={panelRef} className="upgrade-panel upgrade-arena" aria-label="Колесо апгрейда">
        <div className="upgrade-arena__stage">
          <button
            type="button"
            className={cn('upgrade-card', `rarity-${shownStake?.rarity ?? 'common'}`)}
            aria-label={
              shownStake ? `Ваш подарок: ${shownStake.name}. Изменить` : 'Выбрать подарок'
            }
            data-result={finished ? 'lose' : undefined}
            data-shaking={spinning ? 'true' : undefined}
            disabled={spinning}
            onClick={() => revealFromCard('stake')}
          >
            <span className="upgrade-card__tag">Ставка</span>
            {shownStake ? (
              <>
                <span className="upgrade-card__art">
                  <GiftArt id={shownStake.id} alt={shownStake.name} className="h-full w-full" />
                </span>
                <span className="upgrade-card__name">{shownStake.name}</span>
                <span className="upgrade-card__value">
                  <CoinIcon size={11} />
                  <span className="t-num">{fmt(shownStake.value)}</span>
                </span>
              </>
            ) : (
              <span className="upgrade-card__empty">
                <span className="upgrade-card__empty-icon">
                  <Plus size={18} />
                </span>
                Выберите предмет
              </span>
            )}
          </button>

          <div className="upgrade-wheel-wrap">
            <div className="upgrade-wheel">
              <span className="upgrade-wheel__pointer" aria-hidden="true">
                <svg width="16" height="10" viewBox="0 0 16 10" fill="none">
                  <path d="M8 0L16 10H0L8 0Z" fill="currentColor" />
                </svg>
              </span>
              <div
                className="upgrade-wheel__disc"
                data-spinning={spinning ? 'true' : undefined}
                style={{ transform: `rotate(${rotation}deg)` }}
                aria-hidden="true"
              >
                <svg viewBox="0 0 196 196">
                  <circle cx={WHEEL_CX} cy={WHEEL_CY} r="94" fill="#0D0F11" stroke="var(--line)" />
                  <path d={WHEEL_RING} fill="#1C1F23" fillRule="evenodd" />
                  <path d={sector} fill="var(--accent)" />
                  <circle cx={WHEEL_CX} cy={WHEEL_CY} r={WHEEL_OUTER} fill="none" stroke="rgba(255,255,255,0.08)" />
                  <circle cx={WHEEL_CX} cy={WHEEL_CY} r={WHEEL_INNER} fill="none" stroke="rgba(255,255,255,0.08)" />
                </svg>
              </div>
              <div
                className="upgrade-wheel__hub"
                data-state={finished ? (result.win ? 'win' : 'lose') : spinning ? 'spinning' : 'idle'}
                aria-live="polite"
              >
                {finished && result ? (
                  <span className="upgrade-wheel__stamp">{result.win ? 'Успех' : 'Мимо'}</span>
                ) : spinning ? (
                  <span className="upgrade-wheel__spinning">…</span>
                ) : (
                  <div>
                    <span className="upgrade-wheel__chance num-pop" key={shownChance}>
                      {shownChance}%
                    </span>
                    <span className="upgrade-wheel__hub-label block">шанс</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            className={cn('upgrade-card', `rarity-${shownTarget?.rarity ?? 'common'}`)}
            aria-label={
              shownTarget ? `Цель апгрейда: ${shownTarget.name}. Изменить` : 'Выбрать цель'
            }
            data-result={finished ? (result.win ? 'win' : 'lose') : undefined}
            data-shaking={spinning ? 'true' : undefined}
            disabled={spinning}
            onClick={() => revealFromCard('target')}
          >
            <span className="upgrade-card__tag">Цель</span>
            {shownTarget ? (
              <>
                <span className="upgrade-card__art">
                  <GiftArt id={shownTarget.id} alt={shownTarget.name} className="h-full w-full" />
                </span>
                <span className="upgrade-card__name">{shownTarget.name}</span>
                <span className="upgrade-card__value">
                  <CoinIcon size={11} />
                  <span className="t-num">{fmt(shownTarget.value)}</span>
                </span>
              </>
            ) : (
              <span className="upgrade-card__empty">
                <span className="upgrade-card__empty-icon">
                  <Plus size={18} />
                </span>
                Нет цели
              </span>
            )}
          </button>
        </div>

        {finished && result ? (
          <div
            ref={bannerRef}
            className="result-banner upgrade-result"
            data-tone={result.win ? 'win' : 'lose'}
            role="status"
          >
            <span className="result-banner__icon">
              {result.win ? <Check size={18} strokeWidth={2.6} /> : <X size={18} strokeWidth={2.6} />}
            </span>
            <div className="result-banner__body">
              <p className="result-banner__title">
                {result.win ? `${result.targetGift.name} в коллекции` : 'Мимо'}
              </p>
              <p className="result-banner__text">
                {result.win
                  ? `+${fmt(result.points)} ${plural(result.points, ['очко', 'очка', 'очков'])}`
                  : `${result.stakeGift.name} сгорел`}
              </p>
            </div>
            <span className="result-banner__delta">
              {fmtSigned(
                result.win
                  ? result.targetGift.value - result.stakeGift.value
                  : -result.stakeGift.value,
              )}
            </span>
          </div>
        ) : null}

        <div className="case-actions upgrade-cta">
          {finished ? (
            <Button
              variant="default"
              size="lg"
              className="btn-block"
              leftIcon={<RefreshCw size={16} />}
              onClick={nextRound}
            >
              Апгрейднуть ещё
            </Button>
          ) : (
            <Button
              variant="default"
              size="lg"
              className="btn-block"
              disabled={!canSpin}
              onClick={spin}
            >
              {spinning ? 'Крутим…' : 'Улучшить'}
              {!spinning && shownStake ? (
                <span className="inline-flex items-center gap-1 opacity-80">
                  <CoinIcon size={14} />
                  <span className="t-num">{fmt(shownStake.value)}</span>
                </span>
              ) : null}
            </Button>
          )}
        </div>

        <div className="chance-presets" role="group" aria-label="Желаемый шанс апгрейда">
          {CHANCE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="chance-preset"
              data-active={activePreset === preset ? 'true' : undefined}
              aria-pressed={activePreset === preset}
              disabled={spinning || !stakeGift || targetOptions.length === 0}
              onClick={() => choosePreset(preset)}
            >
              {preset}%
            </button>
          ))}
        </div>
      </section>

      <section
        ref={ownRef}
        className="upgrade-panel upgrade-collection"
        aria-labelledby="upgrade-own-title"
      >
        <div className="upgrade-section-head">
          <h2 id="upgrade-own-title">Мои предметы</h2>
          <span className="upgrade-section-head__meta">{ownedGifts.length}</span>
        </div>
        {ownedGifts.length === 0 ? (
          <div className="picker-empty">Коллекция пуста — откройте кейс или сыграйте</div>
        ) : (
          <div className="upgrade-items-grid" role="group" aria-label="Подарок для ставки">
            {ownedGifts.map((stack) => {
              const active = stakeKey === stack.key
              const badge = `${stack.level > 1 ? `Ур.${stack.level}` : ''}${
                stack.level > 1 && stack.count > 1 ? ' ' : ''
              }${stack.count > 1 ? `×${stack.count}` : ''}`
              return (
                <button
                  key={stack.key}
                  type="button"
                  className={cn('quick-gift upgrade-item', `rarity-${stack.gift.rarity}`)}
                  data-active={active ? 'true' : undefined}
                  aria-pressed={active}
                  aria-label={`Ставка: ${stack.gift.name}${stack.level > 1 ? `, уровень ${stack.level}` : ''}, ${fmt(stack.gift.value)} монет`}
                  disabled={spinning}
                  onClick={() => changeStake(stack, true)}
                >
                  {badge ? <span className="upgrade-item__badge">{badge}</span> : null}
                  {active ? (
                    <span className="upgrade-item__check" aria-hidden="true">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  ) : null}
                  <span className="upgrade-item__art">
                    <GiftArt id={stack.gift.id} alt="" className="quick-gift__art" />
                  </span>
                  <span className="upgrade-item__name">{stack.gift.name}</span>
                  <span className="upgrade-item__value">
                    <CoinIcon size={10} />
                    <span className="t-num">{fmt(stack.gift.value)}</span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <section
        ref={targetRef}
        className="upgrade-panel upgrade-targets"
        aria-labelledby="upgrade-target-title"
      >
        <div className="upgrade-section-head">
          <h2 id="upgrade-target-title">Выберите цель</h2>
          <span className="upgrade-section-head__meta">
            {normalizedQuery ? `${visibleTargets.length} из ${targetOptions.length}` : targetOptions.length}
          </span>
        </div>

        <div className="upgrade-search" role="search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск цели"
            aria-label="Поиск цели"
            autoComplete="off"
            spellCheck={false}
            disabled={spinning || targetOptions.length === 0}
          />
          {query ? (
            <button
              type="button"
              className="upgrade-search__clear"
              aria-label="Очистить поиск"
              onClick={() => setQuery('')}
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        {targetOptions.length === 0 ? (
          <div className="upgrade-empty">
            {stakeGift ? 'Этот подарок уже самый дорогой' : 'Сначала выберите предмет для ставки'}
          </div>
        ) : visibleTargets.length === 0 ? (
          <div className="upgrade-empty">Ничего не найдено</div>
        ) : (
          <div className="upgrade-targets__scroll">
            <div className="upgrade-target-grid" role="group" aria-label="Цели апгрейда">
              {visibleTargets.map((gift) => {
                const targetChance = stakeGift ? upgradeChance(stakeGift.value, gift.value) : 0
                const active = targetGiftId === gift.id
                return (
                  <button
                    key={gift.id}
                    type="button"
                    className={cn('target-tile', `rarity-${gift.rarity}`)}
                    data-active={active ? 'true' : undefined}
                    aria-pressed={active}
                    aria-label={`Цель: ${gift.name}, шанс ${targetChance}%, ${fmt(gift.value)} монет`}
                    disabled={spinning}
                    onClick={() => chooseTarget(gift)}
                  >
                    <span className="target-tile__chance">{targetChance}%</span>
                    <span className="target-tile__art">
                      <GiftArt id={gift.id} alt="" className="target-tile__img" />
                    </span>
                    <span className="target-tile__name">{gift.name}</span>
                    <span className="target-tile__value">
                      <CoinIcon size={10} />
                      <span className="t-num">{fmt(gift.value)}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
