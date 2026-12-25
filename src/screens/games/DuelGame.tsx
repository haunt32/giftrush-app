import { useEffect, useRef, useState } from 'react'
import { Plus, RefreshCw, Swords, Trophy, UserRound } from 'lucide-react'
import { GIFTS, type Gift } from '@/data/catalog'
import { winPoints } from '@/data/economy'
import { RIVALS, type Rival } from '@/data/social'
import { useGame } from '@/state/GameContext'
import { fmt, fmtSigned, plural } from '@/lib/format'
import { haptic, hapticNotify } from '@/lib/telegram'
import { prefersReducedMotion } from '@/lib/motion'
import { playLose, playTick, playWin } from '@/lib/sfx'
import { cn } from '@coss/ui/lib/utils'
import { CoinIcon } from '@/components/CoinIcon'
import { GiftArt } from '@/components/GiftArt'
import { GiftPickerSheet } from '@/components/GiftPickerSheet'
import { RarityBadge } from '@/components/RarityBadge'
import { SubHeader } from '@/components/SubHeader'

function nearestRivalGift(my: Gift): Gift {
  let best = GIFTS[0].id === my.id ? GIFTS[1] : GIFTS[0]
  let bestDist = Math.abs(Math.log(best.value / my.value))
  for (const gift of GIFTS) {
    if (gift.id === my.id) continue
    const dist = Math.abs(Math.log(gift.value / my.value))
    if (dist < bestDist) {
      best = gift
      bestDist = dist
    }
  }
  return best
}

function rivalFor(giftId: string): Rival {
  let hash = 0
  for (let i = 0; i < giftId.length; i++) hash = (hash * 31 + giftId.charCodeAt(i)) >>> 0
  return RIVALS[hash % RIVALS.length]
}

interface Outcome {
  myGift: Gift
  myLevel: number
  rivalGift: Gift
  rival: Rival
  win: boolean
  points: number
}

type Phase = 'idle' | 'flipping' | 'result'

export function DuelGame({ onBack }: { onBack: () => void }) {
  const {
    ownedGifts,
    addGift,
    removeGift,
    addPoints,
    bumpStat,
    noteBestDrop,
    pushToast,
  } = useGame()

  const cheapest = [...ownedGifts].sort(
    (a, b) => a.gift.value - b.gift.value || a.level - b.level,
  )[0]
  const [myKey, setMyKey] = useState<string | null>(cheapest?.key ?? null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const timeoutRef = useRef<number | null>(null)
  const tickRef = useRef<number | null>(null)

  const clearTimers = () => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current)
    if (tickRef.current) window.clearInterval(tickRef.current)
    timeoutRef.current = null
    tickRef.current = null
  }

  useEffect(() => clearTimers, [])

  const myStack = ownedGifts.find((item) => item.key === myKey) ?? null
  const myGift = myStack?.gift ?? null
  const rivalGift = myGift ? nearestRivalGift(myGift) : null
  const rival = myGift ? rivalFor(myGift.id) : null

  const openPicker = () => {
    if (phase !== 'idle') return
    haptic('light')
    setPickerOpen(true)
  }

  const startDuel = () => {
    if (phase === 'flipping') return
    if (!myStack || !myGift || !rivalGift || !rival) {
      pushToast('Сначала выберите подарок для ставки', 'error')
      return
    }
    const win = Math.random() < 0.5
    const points = win ? winPoints(myGift.value) : 0
    const snapshot: Outcome = {
      myGift,
      myLevel: myStack.level,
      rivalGift,
      rival,
      win,
      points,
    }

    // Победитель забирает оба подарка: при победе ставка остаётся в коллекции, а подарок
    // соперника добавляется; при поражении ставка «сливается».
    if (win) {
      addGift(rivalGift.id, 1)
      addPoints(points)
      bumpStat('duelsWon')
      noteBestDrop(rivalGift.id)
    } else {
      removeGift(myGift.id, 1, myStack.level)
      bumpStat('duelsLost')
    }

    setOutcome(snapshot)
    haptic('medium')

    if (prefersReducedMotion()) {
      clearTimers()
      setPhase('result')
      hapticNotify(win ? 'success' : 'error')
      if (win) playWin()
      else playLose()
      pushToast(
        win
          ? `Победа! ${rivalGift.name} в коллекции · +${fmt(points)} ${plural(points, ['очко', 'очка', 'очков'])}`
          : `Соперник забрал ${myGift.name}`,
        win ? 'success' : 'error',
      )
      return
    }

    setPhase('flipping')
    playTick(1)
    tickRef.current = window.setInterval(() => playTick(0.45), 240)
    timeoutRef.current = window.setTimeout(() => {
      clearTimers()
      setPhase('result')
      hapticNotify(win ? 'success' : 'error')
      if (win) playWin()
      else playLose()
      pushToast(
        win
          ? `Победа! ${rivalGift.name} в коллекции · +${fmt(points)} ${plural(points, ['очко', 'очка', 'очков'])}`
          : `Соперник забрал ${myGift.name}`,
        win ? 'success' : 'error',
      )
    }, 1500)
  }

  const nextDuel = () => {
    setOutcome(null)
    setPhase('idle')
    if (!myKey || !ownedGifts.some((item) => item.key === myKey)) {
      const next = [...ownedGifts].sort(
        (a, b) => a.gift.value - b.gift.value || a.level - b.level,
      )[0]
      setMyKey(next?.key ?? null)
    }
  }

  const showOutcome = outcome !== null && phase !== 'idle'
  const leftGift = showOutcome ? outcome.myGift : myGift
  const rightGift = showOutcome ? outcome.rivalGift : rivalGift
  const leftResult = phase === 'result' ? (outcome?.win ? 'win' : 'lose') : undefined
  const rightResult = phase === 'result' ? (outcome?.win ? 'lose' : 'win') : undefined
  const flipping = phase === 'flipping'

  return (
    <div className="screen">
      <SubHeader
        title="Дуэль"
        subtitle="PvP · победитель забирает оба подарка"
        onBack={onBack}
        backDisabled={flipping}
      />

      <section className="game-panel" aria-label="Дуэль">
        <div className="game-panel__top">
          <span className="t-label inline-flex items-center gap-1.5">
            <Swords size={12} /> Дуэль 1 на 1
          </span>
          <span className="chip">шанс 50 / 50</span>
        </div>

        <div className="duel-grid">
          {/* Ваша карточка */}
          <div
            className={cn('duel-card', `rarity-${leftGift?.rarity ?? 'common'}`)}
            data-result={leftResult}
            data-shaking={flipping ? 'true' : undefined}
          >
            <span className="duel-card__tag">Вы</span>
            {phase === 'result' && outcome?.win ? (
              <span className="duel-card__trophy" aria-hidden="true">
                <Trophy size={13} strokeWidth={2.4} />
              </span>
            ) : null}
            {leftGift ? (
              <>
                <span className="duel-card__art">
                  <GiftArt id={leftGift.id} alt={leftGift.name} className="h-full w-full" />
                </span>
                <span className="duel-card__name">{leftGift.name}</span>
                <span className="duel-card__value">
                  <CoinIcon size={12} />
                  <span className="t-num">{fmt(leftGift.value)}</span>
                </span>
                <RarityBadge rarity={leftGift.rarity} className="duel-card__rarity" />
              </>
            ) : (
              <span className="duel-card__empty">
                <span className="duel-card__empty-icon">
                  <Plus size={22} />
                </span>
                Выберите подарок для ставки
              </span>
            )}
            {phase === 'idle' ? (
              <button
                type="button"
                className="duel-card__cover"
                onClick={openPicker}
                aria-label={leftGift ? `Изменить ставку: ${leftGift.name}` : 'Выбрать подарок для ставки'}
              />
            ) : null}
          </div>

          <span className="duel-vs" data-pulse={flipping ? 'true' : undefined} aria-hidden="true">
            VS
          </span>

          {/* Карточка соперника */}
          <div
            className={cn('duel-card', `rarity-${rightGift?.rarity ?? 'common'}`)}
            data-result={rightResult}
            data-shaking={flipping ? 'true' : undefined}
          >
            <span className="duel-card__tag">
              {showOutcome ? outcome.rival.name : (rival?.name ?? 'Соперник')}
            </span>
            {phase === 'result' && outcome && !outcome.win ? (
              <span className="duel-card__trophy" aria-hidden="true">
                <Trophy size={13} strokeWidth={2.4} />
              </span>
            ) : null}
            {rightGift ? (
              <>
                <span className="duel-card__art">
                  <GiftArt id={rightGift.id} alt={rightGift.name} className="h-full w-full" />
                </span>
                <span className="duel-card__name">{rightGift.name}</span>
                <span className="duel-card__value">
                  <CoinIcon size={12} />
                  <span className="t-num">{fmt(rightGift.value)}</span>
                </span>
                <RarityBadge rarity={rightGift.rarity} className="duel-card__rarity" />
              </>
            ) : (
              <span className="duel-card__empty">
                <span className="duel-card__empty-icon">
                  <UserRound size={22} />
                </span>
                Подберём подарок по стоимости
              </span>
            )}
          </div>
        </div>

        {phase === 'result' && outcome ? (
          <div className="result-banner" data-tone={outcome.win ? 'win' : 'lose'} role="status">
            <span className="result-banner__icon">
              {outcome.win ? <Trophy size={17} /> : <RefreshCw size={16} />}
            </span>
            <div className="result-banner__body">
              <p className="result-banner__title">
                {outcome.win ? 'Вы победили!' : 'В этот раз не повезло'}
              </p>
              <p className="result-banner__text">
                {outcome.win
                  ? `Оба подарка ваши: ${outcome.rivalGift.name} (${fmt(outcome.rivalGift.value)}) в коллекции · +${fmt(outcome.points)} ${plural(outcome.points, ['очко', 'очка', 'очков'])}`
                  : `${outcome.rival.name} забирает ${outcome.myGift.name} (${fmt(outcome.myGift.value)})`}
              </p>
            </div>
            <span className="result-banner__delta">
              {fmtSigned(outcome.win ? outcome.rivalGift.value : -outcome.myGift.value)}
            </span>
          </div>
        ) : (
          <p className="hint-line">
            {flipping
              ? 'Соперник делает ход…'
              : 'Ставка — подарок из коллекции. Победитель забирает оба подарка.'}
          </p>
        )}
      </section>

      <div className="case-actions">
        {phase === 'result' ? (
          <button type="button" className="btn btn-primary btn-block" onClick={nextDuel}>
            <RefreshCw size={16} /> Ещё дуэль
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={flipping || !myGift}
            onClick={startDuel}
          >
            <Swords size={16} />
            {flipping ? 'Дуэль идёт…' : 'Начать дуэль'}
          </button>
        )}
        {phase === 'idle' && myGift ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-block mt-1.5"
            onClick={openPicker}
          >
            Сменить подарок · в коллекции ×{myStack?.count ?? 0}
          </button>
        ) : null}
      </div>

      <div className="notice">
        <Swords size={14} />
        <span>
          Соперник подбирается автоматически по стоимости подарка, оба ставят по подарку, а
          исход решает жребий 50/50. Проигранный подарок «сливается» — навсегда покидает вашу
          коллекцию. За победу начисляется 1 очко клуба за каждые 50 монет стоимости ставки.
        </span>
      </div>

      <GiftPickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="Подарок для ставки"
        subtitle="Выберите один подарок из коллекции"
        items={ownedGifts.map(({ key, gift, count, level }) => ({
          id: key,
          gift,
          badge: `×${count}`,
          hint: level > 1 ? `Ур. ${level} · ${fmt(gift.value)}` : fmt(gift.value),
        }))}
        selectedId={myKey ?? undefined}
        onSelect={(_gift, item) => {
          haptic('light')
          setMyKey(item.id ?? _gift.id)
          setOutcome(null)
          setPhase('idle')
        }}
      />
    </div>
  )
}
