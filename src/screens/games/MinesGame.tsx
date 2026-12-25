import { useState } from 'react'
import { Bomb, Gem, Info, RefreshCw, Sparkles, Trophy } from 'lucide-react'
import { useGame } from '@/state/GameContext'
import { winPoints } from '@/data/economy'
import { fmt, fmtMultiplier, fmtSigned, plural } from '@/lib/format'
import { haptic, hapticNotify } from '@/lib/telegram'
import { playLose, playTick, playWin } from '@/lib/sfx'
import { CoinIcon } from '@/components/CoinIcon'
import { StakeSelector } from '@/components/StakeSelector'
import { SubHeader } from '@/components/SubHeader'

const CELLS = 12
const MINES = 2
const SAFE = CELLS - MINES

/**
 * Честный множитель после k открытых безопасных клеток:
 * 1 / P(выжить k) = 132 / ((12-k)(11-k)), с комиссией 10% → ×0,9.
 */
export function minesMultiplier(k: number): number {
  if (k <= 0) return 1
  const raw = (0.9 * 132) / ((CELLS - k) * (CELLS - k - 1))
  return Math.round(raw * 100) / 100
}

type Phase = 'idle' | 'active' | 'lost' | 'won'

interface RoundResult {
  payout: number
  mult: number
  picks: number
  stake: number
  net: number
  points: number
  cleared: boolean
}

export function MinesGame({ onBack }: { onBack: () => void }) {
  const { state, addCoins, addPoints, bumpStat, pushToast } = useGame()
  const [rawStake, setRawStake] = useState(500)
  const stake = Math.min(rawStake, Math.max(0, Math.floor(state.balance)))
  const [phase, setPhase] = useState<Phase>('idle')
  const [mines, setMines] = useState<number[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [hitIndex, setHitIndex] = useState<number | null>(null)
  const [result, setResult] = useState<RoundResult | null>(null)

  const currentMult = minesMultiplier(picked.length)
  const currentPayout = Math.floor(stake * currentMult)

  const startRound = () => {
    if (phase === 'active') return
    if (stake <= 0) {
      pushToast('Недостаточно монет для ставки', 'error')
      hapticNotify('error')
      return
    }
    const order = Array.from({ length: CELLS }, (_, i) => i)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    addCoins(-stake)
    setMines(order.slice(0, MINES))
    setPicked([])
    setHitIndex(null)
    setResult(null)
    setPhase('active')
    haptic('medium')
  }

  const finishWin = (picksCount: number, cleared: boolean) => {
    const mult = minesMultiplier(picksCount)
    const payout = Math.floor(stake * mult)
    const points = winPoints(stake)
    addCoins(payout)
    addPoints(points)
    bumpStat('minesWon')
    const snapshot: RoundResult = {
      payout,
      mult,
      picks: picksCount,
      stake,
      net: payout - stake,
      points,
      cleared,
    }
    setResult(snapshot)
    setPhase('won')
    hapticNotify('success')
    playWin()
    pushToast(
      cleared
        ? `Поле очищено! ${fmtSigned(payout - stake)} монет · +${fmt(points)} ${plural(points, ['очко', 'очка', 'очков'])}`
        : `Забрано ${fmt(payout)} монет (${fmtSigned(payout - stake)}) · +${fmt(points)} ${plural(points, ['очко', 'очка', 'очков'])}`,
      'success',
    )
  }

  const revealCell = (index: number) => {
    if (phase !== 'active' || picked.includes(index)) return
    if (mines.includes(index)) {
      setHitIndex(index)
      const snapshot: RoundResult = {
        payout: 0,
        mult: minesMultiplier(picked.length),
        picks: picked.length,
        stake,
        net: -stake,
        points: 0,
        cleared: false,
      }
      setResult(snapshot)
      setPhase('lost')
      hapticNotify('error')
      playLose()
      pushToast(`Мина! Ставка ${fmt(stake)} сгорела`, 'error')
      return
    }
    const next = [...picked, index]
    setPicked(next)
    haptic('light')
    playTick(0.8)
    if (next.length === SAFE) {
      finishWin(next.length, true)
    }
  }

  const cashout = () => {
    if (phase !== 'active' || picked.length === 0) return
    finishWin(picked.length, false)
  }

  const active = phase === 'active'
  const finished = phase === 'lost' || phase === 'won'
  const roundOver = finished && result !== null

  const cellState = (index: number): 'safe' | 'mine' | 'idle' | undefined => {
    if (phase === 'idle') return 'idle'
    if (active) {
      return picked.includes(index) ? 'safe' : undefined
    }
    if (mines.includes(index)) return 'mine'
    if (picked.includes(index)) return 'safe'
    return 'idle'
  }

  return (
    <div className="screen">
      <SubHeader
        title="Мины"
        subtitle="PvE · 12 клеток · 2 мины"
        onBack={onBack}
        backDisabled={active}
      />

      <section className="game-panel" aria-label="Минное поле">
        <div className="game-panel__top">
          <span className="t-label inline-flex items-center gap-1.5">
            <Bomb size={12} /> Минное поле
          </span>
          <span className="chip">
            {SAFE} алмазов · {MINES} мины
          </span>
        </div>

        <div className="stat-pair">
          <div className="stat-cell">
            <span className="stat-cell__label">Множитель</span>
            <span className="stat-cell__value">
              {fmtMultiplier(active ? currentMult : roundOver && result ? result.mult : 1)}
            </span>
          </div>
          <div className="stat-cell">
            <span className="stat-cell__label">К забору</span>
            <span className="stat-cell__value stat-cell__value--gold">
              <CoinIcon size={17} />
              {fmt(active ? currentPayout : roundOver && result ? result.payout : stake)}
            </span>
          </div>
        </div>

        <div className="mine-grid">
          {Array.from({ length: CELLS }, (_, index) => {
            const st = cellState(index)
            const isMine = mines.includes(index)
            const revealedSafe = picked.includes(index)
            const clickable = active && !revealedSafe
            return (
              <button
                key={index}
                type="button"
                className="mine-cell"
                data-state={st}
                data-hit={hitIndex === index ? 'true' : undefined}
                disabled={!clickable}
                onClick={() => revealCell(index)}
                aria-label={
                  revealedSafe
                    ? `Клетка ${index + 1}: безопасно`
                    : !active
                      ? `Клетка ${index + 1}`
                      : `Открыть клетку ${index + 1}`
                }
              >
                {active || phase === 'idle' ? (
                  revealedSafe ? (
                    <Sparkles size={21} strokeWidth={2} />
                  ) : (
                    <Gem size={19} strokeWidth={1.9} />
                  )
                ) : isMine ? (
                  <Bomb size={21} strokeWidth={2} />
                ) : revealedSafe ? (
                  <Sparkles size={21} strokeWidth={2} />
                ) : (
                  <Gem size={18} strokeWidth={1.8} />
                )}
              </button>
            )
          })}
        </div>

        {roundOver && result ? (
          <div className="result-banner" data-tone={phase === 'won' ? 'win' : 'lose'} role="status">
            <span className="result-banner__icon">
              {phase === 'won' ? <Trophy size={17} /> : <RefreshCw size={16} />}
            </span>
            <div className="result-banner__body">
              <p className="result-banner__title">
                {phase === 'won'
                  ? result.cleared
                    ? 'Поле очищено, максимум!'
                    : 'Вы забрали выигрыш'
                  : 'Мина сработала'}
              </p>
              <p className="result-banner__text">
                {phase === 'won'
                  ? `${result.picks} из ${SAFE} клеток · ${fmtMultiplier(result.mult)} · +${fmt(result.points)} ${plural(result.points, ['очко', 'очка', 'очков'])}`
                  : `Открыто ${result.picks} из ${SAFE} клеток · ставка сгорела`}
              </p>
            </div>
            <span className="result-banner__delta">{fmtSigned(result.net)}</span>
          </div>
        ) : (
          <p className="hint-line">
            {active ? (
              picked.length > 0 ? (
                <>
                  Следующая клетка даст{' '}
                  <b>{fmtMultiplier(minesMultiplier(picked.length + 1))}</b>. На поле ещё{' '}
                  {MINES} мины.
                </>
              ) : (
                'Открывайте клетки с алмазами. Чем больше открыто, тем выше множитель, забрать можно в любой момент.'
              )
            ) : (
              <>
                Спрячьте {MINES} мины среди {CELLS} клеток или найдите все {SAFE} алмазов и
                заберите максимум <b>×59,4</b>.
              </>
            )}
          </p>
        )}
      </section>

      <StakeSelector
        value={stake}
        onChange={setRawStake}
        balance={state.balance}
        disabled={active}
      />

      <div className="case-actions">
        {active ? (
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={picked.length === 0}
            onClick={cashout}
          >
            {picked.length === 0 ? (
              'Откройте первую клетку'
            ) : (
              <>
                Забрать
                <span className="inline-flex items-center gap-1">
                  <CoinIcon size={15} />
                  <span className="t-num">{fmt(currentPayout)}</span>
                </span>
              </>
            )}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block" onClick={startRound}>
            {finished ? <RefreshCw size={16} /> : <Bomb size={16} />}
            {finished ? 'Играть снова' : 'Начать игру'}
            {stake > 0 ? (
              <span className="inline-flex items-center gap-1 opacity-90">
                <CoinIcon size={14} />
                <span className="t-num">{fmt(stake)}</span>
              </span>
            ) : null}
          </button>
        )}
        {!active && stake <= 0 ? (
          <p className="case-actions__note case-actions__note--warn">
            Недостаточно монет — заберите доход коллекции в лобби
          </p>
        ) : null}
      </div>

      <div className="notice">
        <Info size={14} />
        <span>
          Ставка списывается при старте раунда. Множитель растёт с каждой открытой безопасной
          клеткой: ×1,08 за первую, ×1,32 за вторую и так далее. Наткнулись на мину: ставка
          сгорает. За успешный раунд начисляется 1 очко клуба за каждые 50 монет ставки.
        </span>
      </div>
    </div>
  )
}
