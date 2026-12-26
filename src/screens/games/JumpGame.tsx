import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, Check, ChevronDown, ChevronUp, ShieldCheck, Sparkles, X } from 'lucide-react'
import { GIFTS } from '@/data/catalog'
import {
  JUMP_MAX_STEPS,
  JUMP_MAX_WIN_MULT,
  JUMP_MIN_STAKE,
  JUMP_MODES,
  JUMP_MODE_MAP,
  JUMP_STAKE_PRESETS,
  jumpCommit,
  jumpCrashStep,
  jumpMultiplier,
  shortHash,
  splitJumpWin,
  verifyJumpRecord,
  type JumpDifficulty,
  type JumpFairRecord,
  type JumpSplit,
} from '@/game/jump'
import { useGame } from '@/state/GameContext'
import { fmt, fmtSigned, pct } from '@/lib/format'
import { haptic, hapticNotify } from '@/lib/telegram'
import { prefersReducedMotion } from '@/lib/motion'
import { playLose, playTick, playWin } from '@/lib/sfx'
import { cn } from '@coss/ui/lib/utils'
import { BalancePill } from '@/components/BalancePill'
import { CoinIcon } from '@/components/CoinIcon'
import { GiftArt } from '@/components/GiftArt'
import { KarmaSkullCharacter } from '@/components/GameCrests'
import { PhoneDialog } from '@/components/PhoneDialog'

type JumpPhase = 'idle' | 'active' | 'won' | 'lost'

interface JumpRoundMeta {
  id: number
  serverSeed: string
  serverHash: string
  clientSeed: string
  nonce: number
  difficulty: JumpDifficulty
  crashStep: number
  stake: number
}

interface JumpResult {
  win: boolean
  stake: number
  total: number
  step: number
  stepMult: number
  gift: JumpSplit['gift']
  coins: number
  loss: number
}

const GIFTS_SORTED = [...GIFTS].sort((a, b) => b.value - a.value)

/** Вертикальные линии-разделители полос: от старта до шага 12 плюс запас справа. */
const LANE_STRIPES = Array.from({ length: JUMP_MAX_STEPS + 7 }, (_, index) => index)

/** Фоновый трафик: большие машины в полосу ездят по свободным полосам, пока идёт ставка. */
const TRAFFIC = [
  { id: 'a', tone: 'blue', slot: 1, dir: 'down', delay: '0s', duration: '4.8s' },
  { id: 'b', tone: 'amber', slot: 2, dir: 'up', delay: '-1.9s', duration: '5.4s' },
  { id: 'c', tone: 'violet', slot: 3, dir: 'down', delay: '-3.2s', duration: '5.1s' },
] as const

function createServerSeed(): string {
  const forced = (window as unknown as { __jumpServerSeed?: unknown }).__jumpServerSeed
  if (typeof forced === 'string' && /^[0-9a-fA-F]{64}$/.test(forced)) return forced.toLowerCase()
  return Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
}

/** Компактный формат множителя: ×1.37, ×15.4, ×246, ×500. */
function fmtMult(value: number): string {
  if (value >= 100) return `×${Math.round(value)}`
  if (value >= 10) return `×${value.toFixed(1).replace(/\.0$/, '')}`
  return `×${value.toFixed(2).replace(/0$/, '').replace(/\.$/, '')}`
}

/** Машина сверху: едет по вертикальной полосе, фары сверху. */
function TopCar({ tone = 'amber' }: { tone?: 'amber' | 'blue' | 'violet' | 'crash' }) {
  return (
    <svg viewBox="0 0 72 124" className={`jump-topcar jump-topcar--${tone}`} aria-hidden="true">
      <ellipse cx="36" cy="117" rx="30" ry="6" fill="#000" opacity="0.42" />
      {/* колёса по бокам */}
      <rect x="2" y="22" width="10" height="22" rx="4.5" fill="#0a0d14" />
      <rect x="60" y="22" width="10" height="22" rx="4.5" fill="#0a0d14" />
      <rect x="2" y="82" width="10" height="22" rx="4.5" fill="#0a0d14" />
      <rect x="60" y="82" width="10" height="22" rx="4.5" fill="#0a0d14" />
      {/* зеркала */}
      <rect x="2" y="50" width="10" height="6" rx="3" fill="var(--car-body, #f2c14e)" />
      <rect x="60" y="50" width="10" height="6" rx="3" fill="var(--car-body, #f2c14e)" />
      {/* кузов */}
      <rect
        x="8"
        y="6"
        width="56"
        height="110"
        rx="20"
        fill="var(--car-body, #f2c14e)"
        stroke="rgba(0,0,0,0.28)"
        strokeWidth="2"
      />
      {/* блик на капоте и тень сзади */}
      <path d="M14 22c2-8 9-12 22-12s20 4 22 12v10H14Z" fill="rgba(255,255,255,0.22)" />
      <rect x="8" y="86" width="56" height="26" rx="14" fill="rgba(0,0,0,0.1)" />
      {/* мультяшные фары-глаза */}
      <ellipse cx="21" cy="20" rx="7" ry="5.5" fill="#FFF7C2" stroke="rgba(0,0,0,0.12)" strokeWidth="1.2" />
      <ellipse cx="51" cy="20" rx="7" ry="5.5" fill="#FFF7C2" stroke="rgba(0,0,0,0.12)" strokeWidth="1.2" />
      <circle cx="21" cy="20" r="2.2" fill="#fff" />
      <circle cx="51" cy="20" r="2.2" fill="#fff" />
      <rect x="33" y="10" width="6" height="24" rx="3" fill="rgba(255,255,255,0.35)" />
      {/* лобовое стекло */}
      <path d="M19 40 Q36 33 53 40 L49 58 Q36 63 23 58 Z" fill="#9FDCFF" stroke="rgba(0,0,0,0.12)" strokeWidth="1.4" />
      <path d="M25 43 Q36 39 45 42" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="2.6" strokeLinecap="round" />
      {/* крыша */}
      <rect x="22" y="62" width="28" height="24" rx="9" fill="rgba(0,0,0,0.17)" />
      <rect x="33" y="62" width="6" height="24" rx="3" fill="rgba(255,255,255,0.22)" />
      {/* заднее стекло */}
      <path d="M24 89 Q36 93 48 89 L51 99 Q36 104 21 99 Z" fill="#9FDCFF" opacity="0.72" stroke="rgba(0,0,0,0.1)" strokeWidth="1.2" />
      {/* задние фонари */}
      <rect x="14" y="108" width="11" height="5" rx="2.5" fill="#FF5A5A" />
      <rect x="47" y="108" width="11" height="5" rx="2.5" fill="#FF5A5A" />
    </svg>
  )
}

/** Ночной город на горизонте: узкая полоса домов над дорогой. */
function JumpSkyline() {
  return (
    <svg viewBox="0 0 440 120" preserveAspectRatio="xMidYMax slice" className="jump-skyline" aria-hidden="true">
      <path
        d="M0 120V86h22V66h26v20h18V58h30v28h22V70h26v16h20V62h30v24h24V74h26v12h24V60h28v26h26V70h28v16h26V64h30v22h24V74h24v46Z"
        fill="#0c1326"
        opacity="0.92"
      />
      <g>
        <rect x="6" y="74" width="74" height="46" fill="#1b2439" />
        <path d="M0 78 43 38l43 40Z" fill="#2a3859" />
        <rect x="18" y="84" width="16" height="17" rx="2.5" fill="#ffd27a" className="jump-window" />
        <rect x="46" y="84" width="16" height="17" rx="2.5" fill="#ffd27a" opacity="0.55" className="jump-window jump-window--late" />
        <rect x="31" y="102" width="24" height="18" rx="3" fill="#111829" />
      </g>
      <g>
        <rect x="90" y="64" width="64" height="56" fill="#261f3f" />
        <path d="M82 68 122 24l40 44Z" fill="#3c2f63" />
        <circle cx="122" cy="86" r="9" fill="#ffd27a" opacity="0.85" className="jump-window" />
        <rect x="102" y="100" width="15" height="14" rx="2.5" fill="#ffd27a" opacity="0.6" className="jump-window jump-window--late" />
        <rect x="114" y="104" width="20" height="16" rx="3" fill="#15122b" />
      </g>
      <g>
        <rect x="176" y="78" width="68" height="42" fill="#15303b" />
        <path d="M168 82 210 44l42 38Z" fill="#224b5a" />
        <rect x="188" y="88" width="16" height="17" rx="2.5" fill="#ffd27a" className="jump-window" />
        <rect x="216" y="88" width="16" height="17" rx="2.5" fill="#ffd27a" opacity="0.5" className="jump-window jump-window--late" />
        <rect x="198" y="104" width="22" height="16" rx="3" fill="#0e222b" />
      </g>
      <g>
        <rect x="262" y="70" width="64" height="50" fill="#30213b" />
        <path d="M254 74 294 32l40 42Z" fill="#4a325a" />
        <rect x="274" y="80" width="15" height="16" rx="2.5" fill="#ffd27a" opacity="0.55" className="jump-window jump-window--late" />
        <rect x="296" y="80" width="15" height="16" rx="2.5" fill="#ffd27a" className="jump-window" />
        <rect x="284" y="104" width="20" height="16" rx="3" fill="#1d1327" />
      </g>
      <g>
        <rect x="348" y="76" width="70" height="44" fill="#1a263c" />
        <path d="M340 80 383 40l43 40Z" fill="#2b3d5e" />
        <rect x="360" y="86" width="16" height="17" rx="2.5" fill="#ffd27a" className="jump-window" />
        <rect x="388" y="86" width="16" height="17" rx="2.5" fill="#ffd27a" opacity="0.55" className="jump-window jump-window--late" />
        <rect x="372" y="104" width="22" height="16" rx="3" fill="#111b2e" />
      </g>
      <g>
        <circle cx="166" cy="112" r="11" fill="#143a33" />
        <circle cx="175" cy="116" r="8" fill="#0f2d29" />
        <circle cx="338" cy="112" r="11" fill="#173f38" />
        <circle cx="330" cy="116" r="8" fill="#0f2d29" />
      </g>
      <g>
        <rect x="214" y="52" width="3" height="68" rx="1.5" fill="#2e3850" />
        <circle cx="215.5" cy="50" r="5" fill="#ffe2a0" />
        <circle cx="215.5" cy="50" r="13" fill="#ffd27a" opacity="0.16" />
      </g>
    </svg>
  )
}

/**
 * «Прыжок Кальмы» — полноэкранная мини-игра. Черепок идёт вправо поперёк вертикальных
 * полос дороги: в каждой колонке свой люк, множитель и подарок. Камера сдвигает дорогу
 * на ширину полосы за шаг, а машина сверху может сбить на любом шаге.
 * Честность раунда — commit/reveal SHA-256.
 */
export function JumpGame({ onBack }: { onBack: () => void }) {
  const { state, addCoins, addGift, bumpStat, noteBestDrop, pushToast } = useGame()
  const [phase, setPhase] = useState<JumpPhase>('idle')
  const [difficulty, setDifficulty] = useState<JumpDifficulty>('easy')
  const [stake, setStake] = useState(1000)
  const [autoEnabled, setAutoEnabled] = useState(false)
  const [autoTarget, setAutoTarget] = useState(3)
  const [serverSeed, setServerSeed] = useState(createServerSeed)
  const [clientSeed, setClientSeed] = useState('giftrush-demo')
  const [nonce, setNonce] = useState(1)
  const [history, setHistory] = useState<JumpFairRecord[]>([])
  const [revealedSeed, setRevealedSeed] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  const [camStep, setCamStep] = useState(0)
  const [animating, setAnimating] = useState(false)
  const [jumping, setJumping] = useState(false)
  const [hit, setHit] = useState(false)
  const [crashDir, setCrashDir] = useState<'left' | 'right' | null>(null)
  const [roundMeta, setRoundMeta] = useState<JumpRoundMeta | null>(null)
  const [result, setResult] = useState<JumpResult | null>(null)
  const [fairOpen, setFairOpen] = useState(false)
  const timersRef = useRef<number[]>([])
  const roundIdRef = useRef(0)
  const attemptRef = useRef<() => void>(() => {})
  const cashOutRef = useRef<() => void>(() => {})

  const commit = useMemo(() => jumpCommit(serverSeed), [serverSeed])
  const mode = JUMP_MODE_MAP[difficulty]
  const activeMeta = roundMeta
  const activeMode = activeMeta ? JUMP_MODE_MAP[activeMeta.difficulty] : mode
  const activeStake = activeMeta?.stake ?? stake
  const balance = Math.floor(state.balance)
  const canStart = phase === 'idle' && stake >= JUMP_MIN_STAKE && stake <= balance

  /* Колонки на дороге: текущая (только что пройденная) и до шести впереди. */
  const columns = useMemo(() => {
    const list: { step: number; mult: number; total: number; split: JumpSplit }[] = []
    const from = Math.max(1, phase === 'idle' ? 1 : step)
    const to = Math.min(JUMP_MAX_STEPS, step + 6)
    for (let k = from; k <= to; k++) {
      const mult = jumpMultiplier(activeMode.id, k)
      const total = Math.floor(activeStake * mult)
      list.push({ step: k, mult, total, split: splitJumpWin(total, GIFTS_SORTED) })
    }
    return list
  }, [phase, step, activeMode.id, activeStake])

  const clearTimers = () => {
    for (const timer of timersRef.current) window.clearTimeout(timer)
    timersRef.current = []
  }

  useEffect(() => clearTimers, [])

  const finalize = (
    meta: JumpRoundMeta,
    outcome: 'won' | 'lost',
    finalStep: number,
    payout: number,
    split: JumpSplit | null,
  ) => {
    const record: JumpFairRecord = {
      id: meta.id,
      serverSeed: meta.serverSeed,
      serverHash: meta.serverHash,
      clientSeed: meta.clientSeed,
      nonce: meta.nonce,
      difficulty: meta.difficulty,
      crashStep: meta.crashStep,
      result: outcome,
      step: finalStep,
      stake: meta.stake,
      payout,
      giftId: split?.gift?.id ?? null,
    }
    setHistory((prev) => [record, ...prev].slice(0, 8))
    setRevealedSeed(meta.serverSeed)
    setServerSeed(createServerSeed())
    setNonce((value) => value + 1)
    setAnimating(false)
    setJumping(false)
    setPhase(outcome)
  }

  const attemptJump = () => {
    if (phase !== 'active' || animating || !roundMeta) return
    const next = step + 1
    if (next > JUMP_MAX_STEPS) return
    setAnimating(true)
    setJumping(true)
    setStep(next)
    const crashed = next > roundMeta.crashStep
    if (crashed) {
      hapticNotify('error')
      setCamStep(next)
      setCrashDir(next % 2 === 1 ? 'left' : 'right')
      const reduced = prefersReducedMotion()
      /* Машина выезжает из-за горизонта по полосе черепка; удар — когда она доехала. */
      timersRef.current.push(
        window.setTimeout(() => {
          setHit(true)
          haptic('heavy')
          playLose()
        }, reduced ? 0 : 640),
        window.setTimeout(() => {
          setResult({
            win: false,
            stake: roundMeta.stake,
            total: 0,
            step: next,
            stepMult: jumpMultiplier(roundMeta.difficulty, next),
            gift: null,
            coins: 0,
            loss: roundMeta.stake,
          })
          bumpStat('jumpsLost')
          pushToast(`Машина сбила черепок · ставка ${fmt(roundMeta.stake)} сгорела`, 'error')
          finalize(roundMeta, 'lost', next, 0, null)
        }, reduced ? 80 : 1240),
      )
      return
    }
    haptic('light')
    playTick(0.75)
    setCamStep(next)
    timersRef.current.push(
      window.setTimeout(() => {
        setJumping(false)
        setAnimating(false)
      }, prefersReducedMotion() ? 0 : 580),
    )
  }

  const cashOut = () => {
    if (phase !== 'active' || animating || !roundMeta || step < 1) return
    const stepMult = jumpMultiplier(roundMeta.difficulty, step)
    const total = Math.max(0, Math.floor(roundMeta.stake * stepMult))
    const split = splitJumpWin(total, GIFTS_SORTED)
    if (split.gift) {
      addGift(split.gift.id, 1)
      noteBestDrop(split.gift.id)
    }
    if (split.coins > 0) addCoins(split.coins)
    bumpStat('jumpsWon')
    hapticNotify('success')
    playWin()
    setResult({
      win: true,
      stake: roundMeta.stake,
      total,
      step,
      stepMult,
      gift: split.gift,
      coins: split.coins,
      loss: 0,
    })
    pushToast(
      split.gift
        ? `${split.gift.name} в инвентаре · +${fmt(split.coins)} на баланс`
        : `+${fmt(total)} на баланс`,
      'success',
    )
    finalize(roundMeta, 'won', step, total, split)
  }

  useEffect(() => {
    attemptRef.current = attemptJump
    cashOutRef.current = cashOut
  })

  /* Автоигра: сама прыгает до выбранного шага (1–12) и забирает выигрыш. */
  useEffect(() => {
    if (phase !== 'active' || animating || !roundMeta || !autoEnabled) return
    const target = Math.min(JUMP_MAX_STEPS, Math.max(1, autoTarget))
    if (step >= target) {
      const timer = window.setTimeout(() => {
        if (step >= 1) cashOutRef.current()
      }, prefersReducedMotion() ? 40 : 340)
      return () => window.clearTimeout(timer)
    }
    const timer = window.setTimeout(() => attemptRef.current(), step === 0 ? 600 : 620)
    return () => window.clearTimeout(timer)
  }, [phase, animating, step, roundMeta, autoEnabled, autoTarget])

  const startRound = () => {
    if (!canStart) {
      if (stake > balance) pushToast(`Не хватает ${fmt(stake - balance)} монет`, 'error')
      else pushToast(`Минимальная ставка — ${fmt(JUMP_MIN_STAKE)} монет`, 'error')
      hapticNotify('error')
      return
    }
    clearTimers()
    const amount = Math.floor(stake)
    const client = clientSeed.trim() || 'client'
    const crashStep = jumpCrashStep(difficulty, serverSeed, client, nonce)
    const meta: JumpRoundMeta = {
      id: ++roundIdRef.current,
      serverSeed,
      serverHash: commit,
      clientSeed: client,
      nonce,
      difficulty,
      crashStep,
      stake: amount,
    }
    addCoins(-amount)
    setRoundMeta(meta)
    setResult(null)
    setStep(0)
    setCamStep(0)
    setAnimating(false)
    setJumping(false)
    setHit(false)
    setCrashDir(null)
    setPhase('active')
    haptic('medium')
    playTick(1)
  }

  const resetRound = () => {
    clearTimers()
    setPhase('idle')
    setStep(0)
    setCamStep(0)
    setAnimating(false)
    setJumping(false)
    setHit(false)
    setCrashDir(null)
    setRoundMeta(null)
    setResult(null)
    haptic('light')
  }

  const handleBack = () => {
    clearTimers()
    if (phase === 'active' && roundMeta) {
      bumpStat('jumpsLost')
      pushToast('Раунд прерван — ставка сгорела', 'error')
    }
    onBack()
  }

  const changeStake = (next: number) => {
    if (phase !== 'idle') return
    haptic('light')
    setStake(Math.max(JUMP_MIN_STAKE, Math.floor(next)))
  }

  const activeMult = activeMeta
    ? jumpMultiplier(activeMeta.difficulty, Math.max(1, step))
    : jumpMultiplier(difficulty, 1)
  const activeTotal = Math.floor(activeStake * activeMult)
  const activeSplit = splitJumpWin(activeTotal, GIFTS_SORTED)
  const nextPreview = activeMeta && step < JUMP_MAX_STEPS
    ? jumpMultiplier(activeMeta.difficulty, step + 1)
    : null
  const sceneStyle = { '--jump-cam': camStep } as CSSProperties

  const nextColumn = columns.find((column) => column.step === step + 1) ?? null
  const prizeSplit = step === 0 ? nextColumn?.split : activeSplit
  const prizeGift = prizeSplit?.gift ?? null
  const showNextHint = phase === 'idle' || phase === 'active'

  return (
    <div
      className="screen jump-screen"
      data-phase={phase}
      data-step={step}
      data-mode={difficulty}
      data-auto={autoEnabled ? 'true' : undefined}
    >
      <div className="jump-scene" style={sceneStyle} data-crash={hit ? 'true' : undefined}>
        <div className="jump-sky" aria-hidden="true" />
        <div className="jump-moon" aria-hidden="true" />
        <div className="jump-skyline-wrap" aria-hidden="true">
          <JumpSkyline />
        </div>

        <div className="jump-traffic" data-idle={phase === 'idle' ? 'true' : undefined} aria-hidden="true">
          {TRAFFIC.map((car) => (
            <span
              key={car.id}
              className={`jump-traffic__car jump-traffic__car--slot${car.slot} jump-traffic__car--${car.dir}`}
              style={{ animationDelay: car.delay, animationDuration: car.duration }}
            >
              <TopCar tone={car.tone} />
            </span>
          ))}
        </div>

        <div className="jump-world" aria-hidden="true">
          {LANE_STRIPES.map((index) => (
            <span key={index} className="jump-lane" style={{ '--lane': index } as CSSProperties} />
          ))}

          {columns.map((column) => {
            const k = column.step
            const state = k < step || phase === 'won' ? 'past' : k === step ? 'current' : 'next'
            const gift = column.split.gift
            return (
              <div
                key={k}
                className={cn(
                  'jump-col',
                  showNextHint && k === step + 1 && 'jump-col--next',
                  k === step && phase === 'active' && 'jump-col--current',
                )}
                data-state={state}
                style={{ '--col': k } as CSSProperties}
              >
                <div className="jump-col__gift">
                  <span className={cn('jump-gift-bubble', !gift && 'jump-gift-bubble--coins')}>
                    <span className="jump-gift-bubble__art">
                      {gift ? (
                        <GiftArt id={gift.id} alt="" className="jump-gift-bubble__img" />
                      ) : (
                        <CoinIcon size={24} />
                      )}
                    </span>
                    <span className="jump-gift-bubble__sum">
                      <CoinIcon size={10} /> {fmt(column.total)}
                    </span>
                  </span>
                </div>
                <span className="jump-col__manhole">
                  <span className="jump-manhole">
                    <i />
                  </span>
                </span>
                <span className="jump-col__mult">{fmtMult(column.mult)}</span>
              </div>
            )
          })}

          <span
            className="jump-mascot"
            data-jumping={jumping ? 'true' : undefined}
            data-hit={hit ? 'true' : undefined}
            style={{ '--mascot-step': step } as CSSProperties}
          >
            <span className="jump-mascot__figure">
              <KarmaSkullCharacter className="jump-mascot__svg" hit={hit} />
            </span>
            <span className="jump-mascot__shadow" />
          </span>
        </div>

        {phase === 'active' ? (
          <button
            type="button"
            className="jump-tap-zone"
            onClick={attemptJump}
            disabled={animating || autoEnabled || step >= JUMP_MAX_STEPS}
            aria-label="Прыгнуть: нажмите на черепок или рядом с ним"
          >
            <span className="jump-tap-zone__ring" aria-hidden="true" />
          </button>
        ) : null}

        {crashDir ? (
          <span className="jump-crash-layer" aria-hidden="true">
            <span className={`jump-crash-car jump-crash-car--${crashDir}`}>
              <TopCar tone="crash" />
            </span>
          </span>
        ) : null}
        {phase === 'lost' ? <span className="jump-flash" aria-hidden="true" /> : null}

        <header className="jump-top">
          <button type="button" className="jump-back" onClick={handleBack} aria-label="Назад в игры">
            <ArrowLeft size={18} />
          </button>
          <div className="jump-top__title">
            <span className="jump-title">Прыжок Кальмы</span>
            <span className="jump-subtitle">
              {activeMode.label} · {pct(activeMode.safeChance * 100)} пройти
            </span>
          </div>
          <BalancePill />
        </header>
      </div>

      <section className="jump-panel" aria-label="Управление игрой">
        {phase === 'idle' ? (
          <>
            <div className="jump-panel__top">
              <div className="jump-panel__heading">
                <span className="jump-panel__title">Люки и машины</span>
                <span className="jump-panel__sub">Мин. ставка {fmt(JUMP_MIN_STAKE)} · лимит ×{JUMP_MAX_WIN_MULT}</span>
              </div>
              <button type="button" className="jump-fair-btn" onClick={() => setFairOpen(true)}>
                <ShieldCheck size={14} /> Честная игра
              </button>
            </div>

            <div className="jump-field">
              <div className="jump-field__head">
                <span>Ставка</span>
                <b>
                  <CoinIcon size={14} /> {fmt(stake)}
                </b>
              </div>
              <div className="jump-chips" role="group" aria-label="Ставка">
                {JUMP_STAKE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="jump-chip"
                    data-active={stake === preset ? 'true' : undefined}
                    aria-pressed={stake === preset}
                    disabled={preset > balance}
                    onClick={() => changeStake(preset)}
                  >
                    {fmt(preset)}
                  </button>
                ))}
                <button
                  type="button"
                  className="jump-chip jump-chip--max"
                  data-active={stake === balance && !JUMP_STAKE_PRESETS.includes(stake) ? 'true' : undefined}
                  disabled={balance < JUMP_MIN_STAKE}
                  onClick={() => changeStake(Math.min(balance, 50000))}
                >
                  Макс
                </button>
              </div>
            </div>

            <div className="jump-field">
              <div className="jump-field__head">
                <span>Сложность</span>
                <b>
                  {fmtMult(jumpMultiplier(difficulty, 1))} → {fmtMult(jumpMultiplier(difficulty, 2))} → {fmtMult(jumpMultiplier(difficulty, 3))}
                </b>
              </div>
              <div className="jump-modes" role="group" aria-label="Сложность">
                {JUMP_MODES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="jump-mode"
                    data-active={difficulty === item.id ? 'true' : undefined}
                    aria-pressed={difficulty === item.id}
                    onClick={() => {
                      haptic('light')
                      setDifficulty(item.id)
                    }}
                  >
                    <b>{item.label}</b>
                    <span>{Math.round(item.safeChance * 100)}% пройти</span>
                    <small>машина {Math.round(item.hitChance * 100)}%</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="jump-auto-row">
              <button
                type="button"
                className="jump-switch"
                role="switch"
                aria-checked={autoEnabled}
                aria-label="Автоигра"
                onClick={() => {
                  haptic('light')
                  setAutoEnabled((value) => !value)
                }}
              >
                <i />
              </button>
              <span className="jump-auto-row__label">Автоигра</span>
              {autoEnabled ? (
                <div className="jump-stepper" role="group" aria-label="Шагов до автоматического забора">
                  <button type="button" aria-label="Меньше шагов" onClick={() => setAutoTarget((v) => Math.max(1, v - 1))}>
                    <ChevronDown size={15} />
                  </button>
                  <b>{autoTarget}</b>
                  <button type="button" aria-label="Больше шагов" onClick={() => setAutoTarget((v) => Math.min(JUMP_MAX_STEPS, v + 1))}>
                    <ChevronUp size={15} />
                  </button>
                  <span>шаг</span>
                </div>
              ) : (
                <span className="jump-auto-row__hint">вручную: прыжок и «Забрать»</span>
              )}
            </div>

            <button type="button" className="jump-primary" disabled={!canStart} onClick={startRound}>
              {balance < JUMP_MIN_STAKE ? (
                'Недостаточно монет'
              ) : (
                <>
                  Начать прыжок <CoinIcon size={17} /> <span>{fmt(stake)}</span>
                </>
              )}
            </button>
            {balance < JUMP_MIN_STAKE ? (
              <p className="jump-warn">Заберите доход коллекции в лобби, чтобы играть</p>
            ) : null}
          </>
        ) : null}

        {phase === 'active' && activeMeta ? (
          <>
            <div className="jump-hud">
              <div className="jump-hud__step">
                <span className="jump-hud__kicker">
                  {step === 0 ? 'Готов к прыжку' : `Шаг ${step} из ${JUMP_MAX_STEPS}`}
                </span>
                <span className="jump-hud__mult">{fmtMult(step === 0 ? jumpMultiplier(activeMeta.difficulty, 1) : activeMult)}</span>
              </div>
              <div className="jump-hud__sum">
                <CoinIcon size={18} />
                <b>{fmt(step === 0 ? 0 : activeTotal)}</b>
                <small>
                  {step === 0
                    ? `ставка ${fmt(activeStake)}`
                    : `${fmt(activeStake)} × ${activeMult}`}
                </small>
              </div>
            </div>

            <div className="jump-prize">
              {prizeGift ? (
                <>
                  <GiftArt id={prizeGift.id} alt="" className="jump-prize__art" />
                  <div className="jump-prize__body">
                    <b>{prizeGift.name}</b>
                    <span>в инвентарь · на баланс +{fmt(prizeSplit?.coins ?? 0)}</span>
                  </div>
                </>
              ) : (
                <div className="jump-prize__body">
                  <b>{step === 0 ? 'Первый люк впереди' : 'Подарок не помещается'}</b>
                  <span>на баланс +{fmt(step === 0 ? stake : activeTotal)}</span>
                </div>
              )}
              {nextPreview !== null ? (
                <span className="jump-prize__next">далее {fmtMult(nextPreview)}</span>
              ) : null}
            </div>

            <div className="jump-ladder">
              <div className="jump-ladder__head">
                <span>Лестница шагов</span>
                <small>машина сбивает — ставка сгорает</small>
              </div>
              <div className="jump-ladder__grid">
                {Array.from({ length: JUMP_MAX_STEPS }, (_, index) => {
                  const k = index + 1
                  const cellState = k < step ? 'done' : k === step ? 'current' : 'next'
                  return (
                    <span key={k} className="jump-ladder__cell" data-state={cellState}>
                      <small>{k}</small>
                      <b>{fmtMult(jumpMultiplier(activeMeta.difficulty, k))}</b>
                    </span>
                  )
                })}
              </div>
            </div>

            {autoEnabled ? (
              <p className="jump-auto-status">
                <Sparkles size={13} /> Авто до шага {Math.min(JUMP_MAX_STEPS, autoTarget)} — заберёт само
              </p>
            ) : null}

            <div className="jump-actions">
              <button
                type="button"
                className="jump-jump"
                disabled={animating || autoEnabled || step >= JUMP_MAX_STEPS}
                onClick={attemptJump}
              >
                {step >= JUMP_MAX_STEPS ? 'Максимум' : animating ? 'Прыжок…' : 'Прыгнуть'}
              </button>
              <button
                type="button"
                className="jump-cash"
                disabled={animating || step < 1}
                onClick={cashOut}
              >
                Забрать {step >= 1 ? fmt(activeTotal) : ''}
              </button>
            </div>
          </>
        ) : null}

        {phase === 'won' && result ? (
          <>
            <div className="jump-result jump-result--win" role="status">
              <span className="jump-result__badge">
                <Check size={18} strokeWidth={2.8} />
              </span>
              <div className="jump-result__body">
                <span className="jump-result__kicker">Шаг {result.step} · {fmtMult(result.stepMult)}</span>
                <h2 className="jump-result__title">Забрано!</h2>
                <p className="jump-result__text">
                  +{fmt(result.total)} <small>({fmtSigned(result.total - result.stake)})</small>
                </p>
              </div>
              {result.gift ? (
                <div className="jump-result__gift">
                  <GiftArt id={result.gift.id} alt="" className="jump-result__gift-art" />
                  <span>
                    <b>{result.gift.name}</b>
                    <small>в инвентарь · на баланс +{fmt(result.coins)}</small>
                  </span>
                </div>
              ) : (
                <p className="jump-result__note">Вся сумма ушла на баланс</p>
              )}
            </div>
            <button type="button" className="jump-primary" onClick={resetRound}>
              Прыгнуть ещё
            </button>
            <button type="button" className="jump-link" onClick={() => setFairOpen(true)}>
              <ShieldCheck size={13} /> Сид раскрыт — проверить раунд
            </button>
          </>
        ) : null}

        {phase === 'lost' && result ? (
          <>
            <div className="jump-result jump-result--lose" role="status">
              <span className="jump-result__badge jump-result__badge--lose">
                <X size={18} strokeWidth={2.8} />
              </span>
              <div className="jump-result__body">
                <span className="jump-result__kicker">Шаг {result.step} · {fmtMult(result.stepMult)}</span>
                <h2 className="jump-result__title">Сбила машина</h2>
                <p className="jump-result__text jump-result__text--loss">
                  {fmtSigned(-result.loss)} <small>ставка сгорела</small>
                </p>
              </div>
            </div>
            <button type="button" className="jump-primary" onClick={resetRound}>
              Попробовать снова
            </button>
            <button type="button" className="jump-link" onClick={() => setFairOpen(true)}>
              <ShieldCheck size={13} /> Сид раскрыт — проверить раунд
            </button>
          </>
        ) : null}
      </section>

      <PhoneDialog open={fairOpen} onOpenChange={setFairOpen} className="max-h-[88%]" labelledBy="jump-fair-title">
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title" id="jump-fair-title">
              Честная игра
            </h2>
            <p className="sheet-subtitle">commit / reveal · SHA-256</p>
          </div>
          <button type="button" className="icon-btn shrink-0" onClick={() => setFairOpen(false)} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>
        <div className="sheet-body jump-fair">
          <div className="jump-fair__card">
            <span className="jump-fair__label">Хеш сервера (commit) на следующий раунд</span>
            <code>{commit}</code>
            <p>Сид сервера скрыт до конца раунда и раскрывается после него. Хеш виден заранее.</p>
          </div>

          <label className="jump-fair__field">
            <span>Ваш сид клиента</span>
            <input
              type="text"
              value={clientSeed}
              maxLength={40}
              disabled={phase !== 'idle'}
              onChange={(event) => setClientSeed(event.target.value)}
              aria-label="Сид клиента"
            />
          </label>

          <div className="jump-fair__meta">
            <span>Нонс следующего раунда: <b>{nonce}</b></span>
            {phase === 'idle' ? (
              <button
                type="button"
                className="jump-link jump-link--inline"
                onClick={() => {
                  haptic('light')
                  setServerSeed(createServerSeed())
                }}
              >
                Сменить сид
              </button>
            ) : null}
          </div>

          {revealedSeed ? (
            <div className="jump-fair__card jump-fair__card--seed">
              <span className="jump-fair__label">Последний раскрытый сид сервера</span>
              <code>{revealedSeed}</code>
            </div>
          ) : null}

          <h3 className="jump-fair__title">История раундов</h3>
          {history.length === 0 ? (
            <p className="jump-fair__empty">Сыграйте раунд — здесь появится раскрытый сид и проверка.</p>
          ) : (
            <div className="jump-fair__history">
              {history.map((record) => {
                const check = verifyJumpRecord(record)
                const recordMode = JUMP_MODE_MAP[record.difficulty]
                return (
                  <div key={record.id} className="jump-fair__round">
                    <div className="jump-fair__round-top">
                      <b>
                        #{record.id} · {recordMode.label} · {record.result === 'won' ? 'забрано' : 'сбита'}
                      </b>
                      <span className={check.ok ? 'jump-verify jump-verify--ok' : 'jump-verify jump-verify--bad'}>
                        {check.ok ? '✓ проверено' : '✗ не совпало'}
                      </span>
                    </div>
                    <span>
                      шаг {record.step} · машина на шаге {record.crashStep + 1} · ставка {fmt(record.stake)} · выигрыш {fmt(record.payout)}
                    </span>
                    <code>server: {record.serverSeed}</code>
                    <code>client: {record.clientSeed} · nonce {record.nonce} · sha256(server) = {shortHash(record.serverHash, 10, 8)}</code>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </PhoneDialog>
    </div>
  )
}
