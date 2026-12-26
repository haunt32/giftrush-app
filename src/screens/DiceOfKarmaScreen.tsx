import { useEffect, useId, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Dices,
  DoorOpen,
  Lock,
  RefreshCw,
  RotateCcw,
  Skull,
  Sparkles,
  X,
} from 'lucide-react'
import { useGame } from '@/state/GameContext'
import {
  KARMA_DICE,
  KARMA_STAGES,
  SKULLS,
  SKULL_MAP,
  SKULL_UNLOCK_LABEL,
  formatKarmaNumber,
  scoreHand,
  type KarmaRun,
  type KarmaTone,
} from '@/game/karma'
import { fmt } from '@/lib/format'
import { haptic, hapticNotify } from '@/lib/telegram'
import { prefersReducedMotion } from '@/lib/motion'
import { playLose, playTick, playWin } from '@/lib/sfx'
import { cn } from '@coss/ui/lib/utils'
import { BalancePill } from '@/components/BalancePill'
import { CoinIcon } from '@/components/CoinIcon'
import { Dice } from '@/components/Dice'
import { GameCover } from '@/components/GameCover'
import { PhoneDialog } from '@/components/PhoneDialog'
import { SkullSigil } from '@/components/SkullSigil'
import { Button } from '@/components/ui/Button'
import {
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyState,
  EmptyTitle,
} from '@/components/ui/EmptyState'

const TONE_LABEL: Record<KarmaTone, string> = {
  bone: 'костяной',
  ember: 'багровый',
  gold: 'золотой',
  curse: 'проклятый',
}

const KARMA_GUIDE_STEPS = [
  {
    kicker: 'Цель',
    title: 'Восемь кругов до Врат',
    lead: 'Наберите цель круга и откройте Врата Подземелья.',
  },
  {
    kicker: 'Кубики',
    title: 'Оставляйте лучшее',
    lead: 'Отметьте кости, которые сохраняете, и перебросьте остальные. На круг: 3 руки и 2 переброса.',
  },
  {
    kicker: 'Комбинации',
    title: 'Фишки × множитель',
    lead: 'Покерные комбинации от пары до Кальмы приносят очки.',
  },
  {
    kicker: 'Черепа и награда',
    title: 'Выбирайте череп',
    lead: 'После круга: 1 из 3 черепов. Награда: 75–250 монет и 5–12 очков за круг, +500 и +20 за побег.',
  },
] as const

const GUIDE_DICE = [2, 2, 4, 5, 6] as const
const GUIDE_COMBO_DICE = [2, 2, 2, 6, 6] as const
const GUIDE_SKULLS = [
  { id: 'pilgrim', name: 'Путник' },
  { id: 'six', name: 'Шестёрка' },
  { id: 'odd', name: 'Нечёт' },
] as const

const ROLL_FRAMES: number[][] = [
  [2, 5, 1, 6, 3],
  [6, 3, 2, 5, 4],
  [4, 1, 6, 2, 5],
  [5, 6, 3, 1, 4],
]

const pad2 = (value: number) => String(value).padStart(2, '0')

function skullCounts(skulls: string[]): { id: string; count: number }[] {
  const out: { id: string; count: number }[] = []
  for (const id of skulls) {
    const existing = out.find((item) => item.id === id)
    if (existing) existing.count += 1
    else out.push({ id, count: 1 })
  }
  return out
}

function KarmaTop({ onBack }: { onBack?: () => void }) {
  return (
    <header className="topbar karma-top">
      <div className="flex min-w-0 items-center gap-2.5">
        {onBack ? (
          <>
            <button type="button" className="back-btn shrink-0" onClick={onBack} aria-label="Назад">
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="karma-top__title">Dice of Karma</h1>
              <p className="karma-top__sub">Рогалик с кубиками</p>
            </div>
          </>
        ) : (
          <div className="karma-brand">
            <span className="karma-brand__mark" aria-hidden="true">
              <Skull size={16} strokeWidth={2.2} />
            </span>
            <span className="karma-brand__word">
              DICE <em>OF KARMA</em>
            </span>
          </div>
        )}
      </div>
      <BalancePill />
    </header>
  )
}

export function DiceOfKarmaScreen({ onBack }: { onBack?: () => void }) {
  const {
    state,
    startKarmaRun,
    karmaToggleKeep,
    karmaReroll,
    karmaScoreHand,
    karmaChooseSkull,
    abandonKarmaRun,
    completeKarmaTutorial,
  } = useGame()
  const karma = state.karma
  const run = karma.run
  const [deckOpen, setDeckOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(() => !karma.tutorialSeen && karma.run === null)
  const [rolling, setRolling] = useState(false)
  const [rollFaces, setRollFaces] = useState<number[]>([2, 5, 1, 6, 3])
  const prevNonce = useRef<number | null>(run?.nonce ?? null)

  // Анимация броска при каждой новой раздаче (без Math.random, чтобы не сбивать кубики).
  useEffect(() => {
    if (!run) {
      prevNonce.current = null
      setRolling(false)
      return
    }
    if (run.phase !== 'playing') {
      prevNonce.current = run.nonce
      setRolling(false)
      return
    }
    if (prevNonce.current === run.nonce) return
    prevNonce.current = run.nonce
    if (prefersReducedMotion()) {
      setRolling(false)
      return
    }
    setRolling(true)
    let frame = 0
    const faceTimer = window.setInterval(() => {
      frame = (frame + 1) % ROLL_FRAMES.length
      setRollFaces(ROLL_FRAMES[frame])
      playTick(0.45)
    }, 85)
    const endTimer = window.setTimeout(() => {
      window.clearInterval(faceTimer)
      setRolling(false)
    }, 560)
    return () => {
      window.clearInterval(faceTimer)
      window.clearTimeout(endTimer)
    }
  }, [run])

  const live = run && run.phase === 'playing' ? scoreHand(run.dice, run.skulls, run.handInStage) : null

  const handleStart = () => {
    haptic('medium')
    playTick(1)
    setDeckOpen(false)
    startKarmaRun()
  }

  const finishGuide = (startRun: boolean) => {
    completeKarmaTutorial()
    setGuideOpen(false)
    if (startRun) handleStart()
  }

  const handleReroll = () => {
    if (!run || rolling) return
    haptic('light')
    playTick(1)
    karmaReroll()
  }

  const handleScore = () => {
    if (!run || rolling || run.phase !== 'playing') return
    const scored = scoreHand(run.dice, run.skulls, run.handInStage)
    const willClear = run.score + scored.total >= run.target
    const lastHand = run.handsLeft <= 1
    haptic('medium')
    playTick(1)
    karmaScoreHand()
    if (willClear) {
      hapticNotify('success')
      playWin()
    } else if (lastHand) {
      hapticNotify('error')
      playLose()
    }
  }

  const handleChooseSkull = (skullId: string | null) => {
    haptic('light')
    playTick(1)
    karmaChooseSkull(skullId)
  }

  return (
    <div
      className={cn('screen', 'karma-screen')}
      data-view={!run ? (guideOpen ? 'guide' : 'start') : run.phase}
    >
      <KarmaTop onBack={onBack} />

      {!run && guideOpen ? (
        <KarmaOnboarding onSkip={() => finishGuide(false)} onFinish={() => finishGuide(true)} />
      ) : null}

      {!run && !guideOpen ? (
        <KarmaStart
          meta={karma}
          onStart={handleStart}
          onOpenDeck={() => setDeckOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
        />
      ) : null}

      {run && run.phase === 'playing' ? (
        <div className="karma-stage">
          <div className="karma-head">
            <div>
              <p className="karma-head__round">
                Круг {pad2(run.stage)} <span>/ {KARMA_STAGES}</span>
              </p>
              <p className="karma-head__goal">Цель круга · {fmt(run.target)}</p>
            </div>
            <p className="karma-head__record">
              {karma.bestStage > 0 ? `Рекорд: круг ${karma.bestStage}` : 'Первый забег'}
            </p>
          </div>

          <div className="karma-score">
            <div className="karma-score__row">
              <span className="karma-score__now">{fmt(run.score)}</span>
              <span className="karma-score__target">/ {fmt(run.target)}</span>
              <span className="karma-score__left">
                {run.score >= run.target ? 'Цель взята' : `ещё ${fmt(Math.max(0, run.target - run.score))}`}
              </span>
            </div>
            <div
              className="bar karma-score__bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={run.target}
              aria-valuenow={Math.min(run.score, run.target)}
              aria-label="Счёт круга"
            >
              <span
                className="bar__fill"
                style={{ width: `${Math.min(100, (run.score / run.target) * 100)}%` }}
              />
            </div>
          </div>

          <div className="karma-stats">
            <div className="karma-stat">
              <span className="karma-stat__value">
                <Dices size={16} />
                <span className="t-num">{run.handsLeft}</span>
              </span>
              <span className="karma-stat__label">Руки</span>
            </div>
            <div className="karma-stat">
              <span className="karma-stat__value">
                <RefreshCw size={15} />
                <span className="t-num">{run.rerollsLeft}</span>
              </span>
              <span className="karma-stat__label">Перебросы</span>
            </div>
            <button
              type="button"
              className="karma-stat karma-stat--button"
              onClick={() => setDeckOpen(true)}
              aria-label={`Черепа: ${run.skulls.length}. Открыть колоду`}
            >
              <span className="karma-stat__value">
                <Skull size={16} />
                <span className="t-num">{run.skulls.length}</span>
              </span>
              <span className="karma-stat__label">Черепа</span>
            </button>
          </div>

          <div className="karma-tray">
            <div className="karma-dice" role="group" aria-label="Пять кубиков">
              {run.dice.slice(0, KARMA_DICE).map((die, index) => {
                const kept = Boolean(run.kept[index])
                return (
                  <button
                    key={index}
                    type="button"
                    className="karma-die"
                    data-kept={kept ? 'true' : undefined}
                    aria-pressed={kept}
                    disabled={rolling}
                    aria-label={`Кость ${index + 1}: ${rolling ? 'катится' : die}${kept ? ', оставлена' : ''}`}
                    onClick={() => {
                      haptic('light')
                      karmaToggleKeep(index)
                    }}
                  >
                    <Dice
                      value={rolling ? (rollFaces[index] ?? 1) : die}
                      size={58}
                      rolling={rolling}
                      tone={rolling ? 'dim' : 'neutral'}
                    />
                    {kept && !rolling ? (
                      <span className="karma-die__mark" aria-hidden="true">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
            <p className="karma-tray__hint">
              {rolling
                ? 'Кости катятся…'
                : run.rerollsLeft > 0
                  ? 'Отметьте кости, которые оставляете'
                  : 'Перебросы закончились'}
            </p>
          </div>

          <div className="karma-calc" aria-live="polite">
            {rolling || !live ? (
              <p className="karma-calc__rolling">Считаем комбинацию…</p>
            ) : (
              <>
                <div className="karma-calc__head">
                  <div className="min-w-0">
                    <span className="karma-calc__label">Комбинация</span>
                    <span className="karma-calc__name">{live.label}</span>
                  </div>
                  <div className="karma-calc__formula" aria-label={`${live.label}: ${live.chips} умножить на ${formatKarmaNumber(live.effectiveMult)} равно ${live.total}`}>
                    <span>{fmt(live.chips)}</span>
                    <i>×</i>
                    <span>{formatKarmaNumber(live.effectiveMult)}</span>
                    <i>=</i>
                    <strong>{fmt(live.total)}</strong>
                  </div>
                </div>
                {live.notes.length > 0 ? (
                  <div className="karma-notes">
                    {live.notes.slice(0, 4).map((note, index) => (
                      <span key={index} className="karma-note">
                        {note.name}: {note.text}
                      </span>
                    ))}
                    {live.notes.length > 4 ? (
                      <span className="karma-note">ещё {live.notes.length - 4}</span>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="karma-skulls-row">
            <div className="karma-skulls-row__head">
              <span className="t-label">Черепа в забеге</span>
              <button type="button" className="karma-link" onClick={() => setDeckOpen(true)}>
                Вся колода <ChevronRight size={13} />
              </button>
            </div>
            <div className="karma-skulls-strip">
              {skullCounts(run.skulls).length === 0 ? (
                <span className="karma-skulls-empty">Появятся после круга</span>
              ) : (
                skullCounts(run.skulls).map(({ id, count }) => (
                  <button
                    key={id}
                    type="button"
                    className="skull-pill"
                    onClick={() => setDeckOpen(true)}
                    aria-label={`${SKULL_MAP[id]?.name ?? id}: ${SKULL_MAP[id]?.description ?? ''}`}
                  >
                    <SkullSigil id={id} size="sm" count={count} />
                    <span className="skull-pill__name">{SKULL_MAP[id]?.name ?? id}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="karma-actions">
            <Button
              variant="secondary"
              size="lg"
              className="karma-actions__reroll"
              leftIcon={<RefreshCw size={16} />}
              loading={rolling}
              disabled={rolling || run.rerollsLeft <= 0 || run.kept.every(Boolean)}
              onClick={handleReroll}
              aria-label={`Перебросить незакреплённые кости. Осталось перебросов: ${run.rerollsLeft}`}
            >
              Перебросить · {run.rerollsLeft}
            </Button>
            <Button
              variant="default"
              size="lg"
              className="karma-actions__score"
              disabled={rolling}
              rightIcon={<ArrowRight size={16} />}
              rightIconMotion="arrow"
              onClick={handleScore}
            >
              Засчитать
            </Button>
          </div>
        </div>
      ) : null}

      {run && run.phase === 'chooseSkull' ? (
        <div className="karma-reward">
          <div className="karma-reward__hero">
            <p className="karma-kicker">Круг {pad2(run.clearedStage ?? run.stage)} пройден</p>
            <h2 className="karma-reward__title">Выберите череп</h2>
            <p className="karma-reward__lead">Останется с вами до конца забега.</p>
            <div className="karma-reward__gain">
              <span>
                <CoinIcon size={15} /> +{fmt(run.clearRewardCoins)} монет
              </span>
              <span>
                <Sparkles size={14} /> +{run.clearRewardPoints} очков
              </span>
            </div>
            {run.newlyUnlocked.length > 0 ? (
              <p className="karma-unlock">
                Новый череп: {run.newlyUnlocked.map((id) => SKULL_MAP[id]?.name ?? id).join(', ')}
              </p>
            ) : null}
          </div>

          <div className="skull-offers" role="group" aria-label="Выбор черепа">
            {run.offer.map((id) => {
              const def = SKULL_MAP[id]
              if (!def) return null
              return (
                <button
                  key={id}
                  type="button"
                  className={`skull-offer skull-offer--${def.tone}`}
                  aria-label={`Взять череп ${def.name}: ${def.description}`}
                  onClick={() => handleChooseSkull(id)}
                >
                  <SkullSigil id={id} size="md" />
                  <span className="skull-offer__body">
                    <span className="skull-offer__name">
                      {def.name}
                      {run.newlyUnlocked.includes(id) ? <em>новый</em> : null}
                    </span>
                    <span className="skull-offer__desc">{def.description}</span>
                  </span>
                  <ChevronRight size={18} className="skull-offer__arrow" aria-hidden="true" />
                </button>
              )
            })}
          </div>

          <div className="karma-reward__foot">
            <Button
              variant="outline"
              size="lg"
              className="btn-block"
              onClick={() => handleChooseSkull(null)}
            >
              Пропустить
            </Button>
          </div>
        </div>
      ) : null}

      {run && (run.phase === 'lost' || run.phase === 'won') ? (
        <KarmaEnded run={run} bestStage={karma.bestStage} onStart={handleStart} onOpenDeck={() => setDeckOpen(true)} />
      ) : null}

      <SkullDeckSheet
        open={deckOpen}
        onOpenChange={setDeckOpen}
        unlocked={karma.unlocked}
        run={run}
        onAbandon={() => {
          abandonKarmaRun()
        }}
      />
    </div>
  )
}

function SkullDeckSheet({
  open,
  onOpenChange,
  unlocked,
  run,
  onAbandon,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  unlocked: string[]
  run: KarmaRun | null
  onAbandon: () => void
}) {
  const [armed, setArmed] = useState(false)
  const titleId = useId()

  useEffect(() => {
    if (!open) setArmed(false)
  }, [open])

  const counts = run ? skullCounts(run.skulls) : []
  const canAbandon = run !== null && (run.phase === 'playing' || run.phase === 'chooseSkull')

  return (
    <PhoneDialog
      open={open}
      onOpenChange={onOpenChange}
      className="max-h-[88%]"
      labelledBy={titleId}
    >
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title" id={titleId}>
            Колода черепов
          </h2>
          <p className="sheet-subtitle">
            Открыто {unlocked.length} из {SKULLS.length}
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
        <p className="studio-subhead">В текущем забеге</p>
        {counts.length === 0 ? (
          <EmptyState>
            <EmptyHeader>
              <EmptyMedia>
                <Skull size={20} />
              </EmptyMedia>
              <EmptyTitle>Черепов пока нет</EmptyTitle>
              <EmptyDescription>Появятся после первого круга.</EmptyDescription>
            </EmptyHeader>
          </EmptyState>
        ) : (
          <div className="skull-deck-active">
            {counts.map(({ id, count }) => {
              const def = SKULL_MAP[id]
              if (!def) return null
              return (
                <div key={id} className="skull-row">
                  <SkullSigil id={id} size="sm" count={count} />
                  <div className="skull-row__body">
                    <span className="skull-row__name">
                      {def.name}
                      {count > 1 ? ` ×${count}` : ''}
                    </span>
                    <span className="skull-row__desc">{def.description}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <p className="studio-subhead">Коллекция</p>
        <div className="skull-deck-list">
          {SKULLS.map((def) => {
            const isOpen = unlocked.includes(def.id)
            return (
              <div key={def.id} className="skull-row" data-locked={!isOpen ? 'true' : undefined}>
                <SkullSigil id={def.id} size="sm" />
                <div className="skull-row__body">
                  <span className="skull-row__name">
                    {def.name} <em>{TONE_LABEL[def.tone]}</em>
                  </span>
                  <span className="skull-row__desc">
                    {isOpen ? def.description : SKULL_UNLOCK_LABEL(def)}
                  </span>
                </div>
                {isOpen ? (
                  <span className="skull-row__state">Открыт</span>
                ) : (
                  <Lock size={14} className="skull-row__lock" aria-label="Закрыт" />
                )}
              </div>
            )
          })}
        </div>

        {canAbandon ? (
          <div className="skull-deck-danger">
            <button
              type="button"
              className="reset-btn"
              data-armed={armed ? 'true' : undefined}
              onClick={() => {
                if (!armed) {
                  setArmed(true)
                  return
                }
                setArmed(false)
                onAbandon()
                onOpenChange(false)
              }}
            >
              <RotateCcw size={13} /> {armed ? 'Нажмите ещё раз, чтобы сдать забег' : 'Сдать забег'}
            </button>
            <p className="reset-note">Черепа и рекорд сохранятся.</p>
          </div>
        ) : null}
      </div>
    </PhoneDialog>
  )
}

function KarmaGuideVisual({ step }: { step: number }) {
  if (step === 0) {
    return (
      <div className="karma-guide-route">
        {Array.from({ length: KARMA_STAGES }, (_, index) => (
          <span key={index} className="karma-guide-route__step">
            {index > 0 ? <i className="karma-guide-route__link" /> : null}
            <b
              className="karma-guide-route__node"
              data-final={index === KARMA_STAGES - 1 ? 'true' : undefined}
            >
              {index === KARMA_STAGES - 1 ? <DoorOpen size={18} /> : null}
            </b>
          </span>
        ))}
      </div>
    )
  }
  if (step === 1) {
    return (
      <div className="karma-guide-dice">
        {GUIDE_DICE.map((value, index) => {
          const kept = index < 2
          return (
            <span key={index} className="karma-guide-die" data-kept={kept ? 'true' : undefined}>
              <Dice value={value} size={44} tone={kept ? 'neutral' : 'dim'} />
              {kept ? (
                <span className="karma-guide-die__mark">
                  <Check size={11} strokeWidth={3} />
                </span>
              ) : null}
            </span>
          )
        })}
      </div>
    )
  }
  if (step === 2) {
    return (
      <div className="karma-guide-combo">
        <div className="karma-guide-combo__dice">
          {GUIDE_COMBO_DICE.map((value, index) => (
            <Dice key={index} value={value} size={32} />
          ))}
        </div>
        <div className="karma-guide-combo__row">
          <span className="karma-guide-combo__name">Фулл-хаус</span>
          <span className="karma-guide-combo__formula">
            <span>52</span>
            <i>×</i>
            <span>8</span>
            <i>=</i>
            <strong>416</strong>
          </span>
        </div>
      </div>
    )
  }
  return (
    <div className="karma-guide-skulls">
      {GUIDE_SKULLS.map((skull) => (
        <span key={skull.id} className="karma-guide-skull">
          <SkullSigil id={skull.id} size="lg" />
          <span className="karma-guide-skull__name">{skull.name}</span>
        </span>
      ))}
    </div>
  )
}

/** Обучение при первом входе: 4 коротких шага, флаг хранится в state.karma. */
function KarmaOnboarding({ onSkip, onFinish }: { onSkip: () => void; onFinish: () => void }) {
  const [step, setStep] = useState(0)
  const data = KARMA_GUIDE_STEPS[step]
  const last = step === KARMA_GUIDE_STEPS.length - 1

  return (
    <section className="karma-onboarding" aria-label="Обучение Dice of Karma" data-step={step + 1}>
      <div className="karma-onboarding__top">
        <span className="karma-onboarding__step">
          Шаг {step + 1} из {KARMA_GUIDE_STEPS.length}
        </span>
        <span className="karma-onboarding__dots" aria-hidden="true">
          {KARMA_GUIDE_STEPS.map((_, index) => (
            <i
              key={index}
              className="karma-onboarding__dot"
              data-active={index === step ? 'true' : undefined}
            />
          ))}
        </span>
      </div>

      <div className="karma-onboarding__body" key={step}>
        <div className="karma-onboarding__copy" aria-live="polite">
          <p className="karma-kicker">{data.kicker}</p>
          <h1 className="karma-onboarding__title">{data.title}</h1>
          <p className="karma-onboarding__lead">{data.lead}</p>
        </div>
        <div className="karma-onboarding__visual" aria-hidden="true">
          <KarmaGuideVisual step={step} />
        </div>
      </div>

      <div className="karma-onboarding__actions">
        <Button variant="ghost" size="lg" className="karma-onboarding__skip" onClick={onSkip}>
          Пропустить
        </Button>
        <Button
          variant="default"
          size="lg"
          className="karma-onboarding__next"
          onClick={() => (last ? onFinish() : setStep((value) => value + 1))}
          rightIcon={<ArrowRight size={17} />}
          rightIconMotion="arrow"
        >
          {last ? 'Начать забег' : 'Далее'}
        </Button>
      </div>
    </section>
  )
}

function KarmaStart({
  meta,
  onStart,
  onOpenDeck,
  onOpenGuide,
}: {
  meta: { bestStage: number; unlocked: string[] }
  onStart: () => void
  onOpenDeck: () => void
  onOpenGuide: () => void
}) {
  return (
    <div className="karma-start">
      <div className="karma-start__copy">
        <p className="karma-kicker">Побег из Подземелья</p>
        <h1 className="karma-title">
          Dice of <em>Karma</em>
        </h1>
        <p className="karma-lead">
          Пройдите 8 кругов, собирая комбинации и черепа, и откройте Врата.
        </p>
      </div>

      <GameCover game="karma" eager className="karma-start__cover" />

      <div className="karma-start__meta">
        <span>Рекорд: {meta.bestStage > 0 ? `круг ${meta.bestStage}` : '—'}</span>
        <button type="button" className="karma-link" onClick={onOpenDeck}>
          Черепа: {meta.unlocked.length} / {SKULLS.length} <ChevronRight size={13} />
        </button>
      </div>

      <Button
        variant="default"
        size="lg"
        className="btn-block"
        onClick={onStart}
        rightIcon={<ArrowRight size={17} />}
        rightIconMotion="arrow"
      >
        Начать забег
      </Button>

      <button type="button" className="karma-link karma-link--center" onClick={onOpenGuide}>
        Как играть <ChevronRight size={13} />
      </button>
    </div>
  )
}

function KarmaEnded({
  run,
  bestStage,
  onStart,
  onOpenDeck,
}: {
  run: KarmaRun
  bestStage: number
  onStart: () => void
  onOpenDeck: () => void
}) {
  const won = run.phase === 'won'
  const missing = Math.max(0, run.target - run.score)

  return (
    <div className="karma-end">
      <div className="karma-end__top">
        <span className={cn('karma-end__badge', won ? 'karma-end__badge--win' : 'karma-end__badge--loss')}>
          {won ? <DoorOpen size={22} /> : <Skull size={22} />}
        </span>
        <p className="karma-kicker">{won ? 'Побег удался' : 'Забег окончен'}</p>
        <h2 className="karma-end__title">{won ? 'Врата открыты' : 'Кальма забрала вас'}</h2>
        <p className="karma-end__lead">
          {won
            ? 'Восемь кругов позади. Черепа и рекорд остаются с вами.'
            : `Круг ${run.stage} из ${KARMA_STAGES}: не хватило ${fmt(missing)} очков.`}
        </p>
      </div>

      <div className="karma-end__stats">
        <div>
          <span>Круг</span>
          <b>
            {run.stage} / {KARMA_STAGES}
          </b>
        </div>
        <div>
          <span>Очки</span>
          <b>{fmt(run.totalScore)}</b>
        </div>
        <div>
          <span>Черепа</span>
          <b>{run.skulls.length}</b>
        </div>
      </div>

      <div className="karma-end__earned">
        <CoinIcon size={16} />
        <span>
          {run.earnedCoins > 0 || run.earnedPoints > 0
            ? `+${fmt(run.earnedCoins)} монет · +${run.earnedPoints} очков`
            : 'Награда за пройденные круги'}
        </span>
      </div>

      {run.newlyUnlocked.length > 0 ? (
        <p className="karma-unlock">
          Открыты черепа: {run.newlyUnlocked.map((id) => SKULL_MAP[id]?.name ?? id).join(', ')}
        </p>
      ) : null}
      {bestStage > 1 ? (
        <p className="karma-end__record">Рекорд: круг {bestStage} из {KARMA_STAGES}</p>
      ) : null}

      <div className="karma-end__actions">
        <Button
          variant="default"
          size="lg"
          className="btn-block"
          onClick={onStart}
          rightIcon={<ArrowRight size={16} />}
          rightIconMotion="arrow"
        >
          Новый забег
        </Button>
        <Button
          variant="secondary"
          size="lg"
          className="btn-block"
          leftIcon={<Skull size={16} />}
          onClick={onOpenDeck}
        >
          Колода черепов
        </Button>
      </div>
    </div>
  )
}
