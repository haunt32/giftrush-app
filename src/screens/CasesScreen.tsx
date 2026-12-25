import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  Flame,
  Info,
  ListFilter,
  Plus,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  CASES,
  CASE_MAP,
  caseDrops,
  caseExpectedValue,
  getGift,
  RARITY_GENITIVE_PLURAL,
  RARITY_LABEL,
  rollCase,
  rollMythicCraft,
  type CaseDef,
  type Gift,
} from '@/data/catalog'
import {
  casePoints,
  MYTHIC_CRAFT_AVERAGE_VALUE,
  MYTHIC_CRAFT_COST,
  MYTHIC_CRAFT_GIFTS,
  MYTHIC_CRAFT_SINGLE_CHANCE,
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
import { SubHeader } from '@/components/SubHeader'

type CaseView = 'cases' | 'craft'
type CssVars = CSSProperties & Record<`--${string}`, string | number>

/* ------------------------------------------------------------------ */
/*  Рулетка: геометрия и лента                                         */
/* ------------------------------------------------------------------ */

const ITEM_W = 82
const GAP = 8
const PAD = 8
const STEP = ITEM_W + GAP
const WIN_INDEX = 52
const STRIP_LEN = 60
const SPIN_MS = 4600
const START_INDEX = 2

/** Центр айтема idx относительно левого края трека (у трека padding 8). */
const centerOf = (idx: number) => PAD + idx * STEP + ITEM_W / 2

function buildStrip(caseDef: CaseDef, winner?: Gift): Gift[] {
  const strip = Array.from({ length: STRIP_LEN }, () => rollCase(caseDef))
  if (winner) strip[WIN_INDEX] = winner
  return strip
}

function rtpOf(caseDef: CaseDef): number {
  return Math.round((caseExpectedValue(caseDef) / caseDef.price) * 1000) / 10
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

function ComboArt({ ids }: { ids: string[] }) {
  return (
    <span className="combo-art" aria-hidden="true">
      {ids.slice(0, 3).map((id) => (
        <span key={id} className="combo-art__item">
          <GiftArt id={id} className="h-[26px] w-[26px]" />
        </span>
      ))}
    </span>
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
  subtitle,
  view,
  onView,
}: {
  subtitle: string
  view: CaseView
  onView: (view: CaseView) => void
}) {
  return (
    <>
      <header className="topbar">
        <div className="min-w-0">
          <h1 className="topbar__title">Кейсы</h1>
          <p className="topbar__sub">{subtitle}</p>
        </div>
        <BalancePill />
      </header>

      <div className="seg seg--full" role="group" aria-label="Раздел кейсов">
        <button
          type="button"
          className="seg-btn"
          aria-pressed={view === 'cases'}
          onClick={() => {
            haptic('light')
            onView('cases')
          }}
        >
          Кейсы
        </button>
        <button
          type="button"
          className="seg-btn"
          aria-pressed={view === 'craft'}
          onClick={() => {
            haptic('light')
            onView('craft')
          }}
        >
          <Flame size={14} /> Мифический крафт
        </button>
      </div>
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
    <div className="screen">
      <CasesTop subtitle="Четыре кейса и крафт" view={view} onView={onView} />

      <div className="case-grid mt-3">
        {CASES.map((caseDef) => {
          const drops = caseDrops(caseDef)
          const topDrop = drops[0]
          const hero = caseDef.heroGiftId
          const small = caseDef.visualGiftIds.filter((id) => id !== hero)
          const tilt = caseDef.id === 'mythic' ? '-5deg' : caseDef.id === 'neon' ? '-4deg' : '4deg'
          const rtp = rtpOf(caseDef)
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
              aria-label={`Кейс ${caseDef.name}: от ${fmt(caseDef.price)} монет, RTP ${rtp}%, ${drops.length} ${giftWord(drops.length)}`}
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
                <span className="case-tile__rtp">RTP {rtp}%</span>
              </span>

              <span className="case-tile__body">
                <span className="case-tile__name">{caseDef.name}</span>
                <span className="case-tile__meta">
                  до {fmt(topDrop.gift.value)} · {drops.length} {giftWord(drops.length)}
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

      <div className="notice">
        <Info size={14} />
        <span>
          Шансы всех подарков открыты внутри кейса. Выпавший подарок сразу попадает в коллекцию и
          начинает приносить монеты.
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Детальный экран кейса                                              */
/* ------------------------------------------------------------------ */

function groupSummary(caseDef: CaseDef) {
  return caseDef.groups.map((group) => {
    const values = group.giftIds.map((id) => getGift(id).value)
    return {
      key: group.key,
      rarity: group.rarity,
      rarityLabel: RARITY_LABEL[group.rarity],
      weight: group.weight,
      giftIds: group.giftIds,
      minValue: Math.min(...values),
      maxValue: Math.max(...values),
    }
  })
}

function CaseDetail({ caseDef, onBack }: { caseDef: CaseDef; onBack: () => void }) {
  const { state, addCoins, addPoints, addGift, bumpStat, noteBestDrop, pushToast, ownedCount } =
    useGame()
  const [strip, setStrip] = useState<Gift[]>(() => buildStrip(caseDef))
  const [offset, setOffset] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState<Gift | null>(null)
  const [contentsOpen, setContentsOpen] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const windowRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const spinningRef = useRef(false)
  const soundRef = useRef(true)

  useEffect(() => {
    soundRef.current = soundOn
  }, [soundOn])

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
    }
  }, [])

  // Ставим ленту так, чтобы центр окна совпадал с центром победного слота.
  useLayoutEffect(() => {
    const el = windowRef.current
    if (!el) return
    const apply = () => {
      const width = el.clientWidth
      if (!spinningRef.current) setOffset(width / 2 - centerOf(WIN_INDEX))
    }
    apply()
    window.addEventListener('resize', apply)
    return () => window.removeEventListener('resize', apply)
  }, [])

  const drops = caseDrops(caseDef)
  const groups = groupSummary(caseDef)
  const rareDrop = drops[0]
  const rtp = rtpOf(caseDef)
  const ev = caseExpectedValue(caseDef)
  const price = caseDef.price
  const points = casePoints(price)
  const owned = result ? ownedCount(result.id) : 0
  const showConfetti =
    result !== null && (result.rarity === 'epic' || result.rarity === 'legendary' || result.rarity === 'mythic')

  const announce = (gift: Gift) => {
    hapticNotify(gift.rarity === 'common' ? 'warning' : 'success')
    if (soundRef.current) {
      if (gift.rarity === 'common') playTick(0.6)
      else playWin()
    }
    pushToast(
      `${gift.name} в коллекции · +${fmt(points)} ${plural(points, ['очко', 'очка', 'очков'])}`,
      gift.rarity === 'common' ? 'default' : 'success',
    )
  }

  const finish = (winner: Gift) => {
    spinningRef.current = false
    setSpinning(false)
    setResult(winner)
    announce(winner)
  }

  const spin = () => {
    if (spinning) return
    if (state.balance < price) {
      hapticNotify('error')
      pushToast(`Не хватает ${fmt(price - state.balance)} монет`, 'error')
      return
    }
    const el = windowRef.current
    const width = el?.clientWidth ?? 360
    haptic('medium')

    const winner = rollCase(caseDef)
    const nextStrip = buildStrip(caseDef, winner)
    const jitter = Math.round((Math.random() * 2 - 1) * 24)
    const start = width / 2 - centerOf(START_INDEX)
    const target = width / 2 - centerOf(WIN_INDEX) + jitter

    addCoins(-price)
    addPoints(points)
    addGift(winner.id, 1)
    bumpStat('casesOpened')
    noteBestDrop(winner.id)

    setResult(null)
    setStrip(nextStrip)
    setOffset(start)
    spinningRef.current = true
    setSpinning(true)

    if (prefersReducedMotion()) {
      setOffset(target)
      finish(winner)
      return
    }

    const t0 = performance.now()
    let lastIndex = START_INDEX
    let lastSound = 0
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / SPIN_MS)
      // Сильное замедление в конце: лента быстро летит и плавно останавливается.
      const eased = 1 - Math.pow(1 - t, 5)
      const current = start + (target - start) * eased
      setOffset(current)

      const index = Math.round((width / 2 - current - PAD - ITEM_W / 2) / STEP)
      if (index !== lastIndex && index >= 0 && index < STRIP_LEN) {
        lastIndex = index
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
        setOffset(target)
        finish(winner)
      }
    }
    rafRef.current = window.requestAnimationFrame(frame)
  }

  return (
    <div className="screen">
      <SubHeader
        title={caseDef.name}
        subtitle={caseDef.tagline}
        onBack={onBack}
        backDisabled={spinning}
      />

      <section
        className="case-panel"
        style={{ '--case-accent': caseDef.accent.color } as CssVars}
        aria-label={`Кейс ${caseDef.name}`}
      >
        {showConfetti && result ? <Confetti seed={`${result.id}-${result.value}`} /> : null}

        <div className="case-meta">
          <div className="case-meta__list">
            <span>
              RTP <b>{rtp}%</b>
            </span>
            <span>
              EV <b>{fmt(ev)}</b>
            </span>
            <span>
              Топ-дроп <b>{pct(rareDrop.chance)}</b>
            </span>
          </div>
          <span className="chip chip--gold">
            <CoinIcon size={13} />
            <span className="t-num">{fmt(price)}</span>
          </span>
        </div>

        <p className="mt-1.5 text-[12px] leading-snug text-[var(--muted)]">
          {groups.map((g) => `${pct(g.weight)} ${RARITY_GENITIVE_PLURAL[g.rarity]}`).join(' · ')}
        </p>

        <div className="roulette-window" ref={windowRef}>
          <div
            className="roulette-track"
            style={{ transform: `translate3d(${offset}px, 0, 0)` }}
          >
            {strip.map((gift, index) => {
              const isWinner = index === WIN_INDEX && result !== null
              return (
                <div
                  key={`${gift.id}-${index}`}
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
          <div className="roulette-tools" style={{ right: 34 }}>
            <button
              type="button"
              className="roulette-tool"
              aria-label={soundOn ? 'Выключить звук рулетки' : 'Включить звук рулетки'}
              aria-pressed={soundOn}
              onClick={() => setSoundOn((prev) => !prev)}
            >
              {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <button
              type="button"
              className="roulette-tool"
              aria-label="Содержимое и шансы кейса"
              onClick={() => setContentsOpen(true)}
            >
              <ListFilter size={15} />
            </button>
          </div>
        </div>

        {result ? (
          <div className="result-banner" data-tone="win" role="status">
            <span className={`result-banner__icon rarity-${result.rarity}`}>
              <GiftArt id={result.id} alt={result.name} className="h-7 w-7" />
            </span>
            <div className="result-banner__body">
              <p className="result-banner__title">Вам выпал {result.name}</p>
              <p className="result-banner__text">
                {RARITY_LABEL[result.rarity]} · +{fmt(points)}{' '}
                {plural(points, ['очко', 'очка', 'очков'])} · в коллекции ×{owned}
              </p>
            </div>
            <span className="result-banner__delta">+{fmt(result.value)}</span>
          </div>
        ) : (
          <p className="hint-line">
            {spinning ? (
              'Крутим рулетку…'
            ) : (
              <>
                Топ-дроп: <b>{rareDrop.gift.name}</b>, {pct(rareDrop.chance)}
              </>
            )}
          </p>
        )}
      </section>

      <div className="case-actions">
        <button type="button" className="btn btn-primary btn-block" disabled={spinning} onClick={spin}>
          {spinning ? (
            'Крутим…'
          ) : (
            <>
              {result ? 'Открыть ещё' : 'Открыть кейс'}
              <span className="inline-flex items-center gap-1 opacity-90">
                <CoinIcon size={15} />
                <span className="t-num">{fmt(price)}</span>
              </span>
            </>
          )}
        </button>
        {!spinning && state.balance < price ? (
          <p className="case-actions__note case-actions__note--warn">
            Не хватает {fmt(price - state.balance)} монет. Заберите доход коллекции в лобби
          </p>
        ) : (
          <p className="case-actions__note">
            За открытие: +{fmt(points)} {plural(points, ['очко', 'очка', 'очков'])} клуба
          </p>
        )}
      </div>

      {/* Шансы по редкости */}
      <div className="section-head">
        <h2 className="section-title">Шансы по редкости</h2>
        <button type="button" className="section-link" onClick={() => setContentsOpen(true)}>
          <ListFilter size={13} /> Всё содержимое
        </button>
      </div>
      <section className="card overflow-hidden">
        {groups.map((group) => (
          <div key={group.key} className="group-row">
            <ComboArt ids={group.giftIds} />
            <div className="group-row__body">
              <RarityBadge rarity={group.rarity} label={group.rarityLabel} />
              <p className="group-row__note">
                {group.giftIds.length} {giftWord(group.giftIds.length)} · от{' '}
                {fmt(group.minValue)} до {fmt(group.maxValue)}
              </p>
            </div>
            <span className="group-row__weight">{pct(group.weight)}</span>
          </div>
        ))}
      </section>

      {/* Самые ценные подарки */}
      <div className="section-head">
        <h2 className="section-title">Самые ценные</h2>
        <span className="section-meta">шанс за открытие</span>
      </div>
      <div className="drops-grid">
        {drops.slice(0, 4).map((drop) => (
          <div key={drop.gift.id} className={`drop-card rarity-${drop.gift.rarity}`}>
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
        ))}
      </div>

      <p className="footer-note">
        <Sparkles size={12} />
        EV кейса {fmt(ev)} монет · RTP {rtp}%
      </p>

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
  drops: ReturnType<typeof caseDrops>
}) {
  return (
    <PhoneDialog open={open} onOpenChange={onOpenChange} className="max-h-[86%]">
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title">Содержимое · {caseDef.name}</h2>
          <p className="sheet-subtitle">
            {drops.length} {giftWord(drops.length)} · шанс за одно открытие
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
          {drops.map((drop) => (
            <div key={drop.gift.id} className={`drop-card rarity-${drop.gift.rarity}`}>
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
  const avgValue = Math.round(MYTHIC_CRAFT_AVERAGE_VALUE)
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
    <div className="screen">
      <CasesTop subtitle="3 подарка → 1 из 119" view={view} onView={onView} />

      <section className="craft-panel mt-3" aria-label="Мифический крафт">
        {showConfetti && result ? <Confetti seed={`craft-${result.id}-${result.value}`} /> : null}

        <div className="game-panel__top">
          <span className="t-label inline-flex items-center gap-1.5">
            <Flame size={13} /> Плавка подарков
          </span>
          <span className="chip chip--accent">1 из 119</span>
        </div>

        <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--muted)]">
          Любые три подарка и {fmt(MYTHIC_CRAFT_COST)} монет → один случайный из 119. Шанс
          каждого: {pct(MYTHIC_CRAFT_SINGLE_CHANCE)}, редкость и уровень не важны. Подарки и
          монеты списываются при запуске.
        </p>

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
          {phase === 'idle' && !full ? (
            <p className="case-actions__note">Выберите три подарка из коллекции</p>
          ) : null}
          {phase === 'idle' && full && state.balance < MYTHIC_CRAFT_COST ? (
            <p className="case-actions__note case-actions__note--warn">
              Не хватает {fmt(MYTHIC_CRAFT_COST - state.balance)} монет
            </p>
          ) : null}
          {phase === 'reveal' && result ? (
            <p className="case-actions__note">
              Шанс любого подарка: {pct(MYTHIC_CRAFT_SINGLE_CHANCE)}
            </p>
          ) : null}
        </div>

        <div className="craft-ledger ledger">
          <div className="ledger-row">
            <span>Средняя стоимость подарка из 119</span>
            <span className="ledger-val">{fmt(avgValue)}</span>
          </div>
        </div>
      </section>

      <GiftPickerSheet
        open={pickerSlot !== null}
        onOpenChange={(open) => {
          if (!open) setPickerSlot(null)
        }}
        title="Подарок в плавку"
        subtitle="Три любых подарка: редкость и уровень не важны"
        items={items}
        onSelect={(_gift, item) => pickForSlot(item.id)}
      />
    </div>
  )
}
