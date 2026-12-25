import { useState } from 'react'
import { ChevronRight, Star, Trophy } from 'lucide-react'
import { CURRENT_USER, myRank, rankPlayers, type LeaderMetric } from '@/data/social'
import { fmt } from '@/lib/format'
import { haptic, hapticNotify } from '@/lib/telegram'
import { useGame } from '@/state/GameContext'
import type { TabId } from '@/types'
import { ArtImage } from '@/components/ArtImage'
import { Avatar } from '@/components/Avatar'
import { BalancePill } from '@/components/BalancePill'
import { BrandLogo } from '@/components/BrandLogo'
import { CoinIcon } from '@/components/CoinIcon'

interface HomeScreenProps {
  onNavigate: (tab: TabId) => void
  onOpenLeaderboard: () => void
}

/**
 * Главная: сбор награды коллекции, две главные кнопки (Кейсы и Dice of Karma)
 * и компактный топ клуба. Ничего лишнего — только то, что нужно для старта.
 */
export function HomeScreen({ onNavigate, onOpenLeaderboard }: HomeScreenProps) {
  const { state, incomeRate, incomeCap, claimIncome, pushToast } = useGame()
  const [metric, setMetric] = useState<LeaderMetric>('coins')
  const [claimFx, setClaimFx] = useState<{ id: number; amount: number } | null>(null)

  const me = { balance: state.balance, points: state.pointsEarned }
  const rows = rankPlayers(metric, me)
  const myPlace = myRank(metric, me)
  const top = rows.slice(0, 3)
  const myValue = metric === 'coins' ? state.balance : state.pointsEarned
  const progress = Math.min(100, (state.bankedIncome / Math.max(1, incomeCap)) * 100)
  const canClaim = state.bankedIncome >= 1

  const handleClaim = () => {
    const amount = claimIncome()
    if (amount <= 0) return
    hapticNotify('success')
    setClaimFx({ id: Date.now(), amount })
    pushToast(`Начислено ${fmt(amount)} монет на баланс`, 'success')
  }

  return (
    <div className="screen home-screen">
      <header className="topbar">
        <BrandLogo />
        <div className="topbar__right">
          <BalancePill />
          <button
            type="button"
            className="avatar-btn"
            onClick={() => {
              haptic('light')
              onNavigate('profile')
            }}
            aria-label="Открыть профиль"
          >
            <Avatar name={CURRENT_USER.name} variant={CURRENT_USER.avatar} size={36} ring />
          </button>
        </div>
      </header>

      {/* Сбор награды коллекции за 24 часа */}
      <section
        className="home-reward"
        aria-labelledby="home-reward-title"
        data-claiming={claimFx ? 'true' : undefined}
      >
        {claimFx ? (
          <span
            key={claimFx.id}
            className="home-reward__float t-num"
            aria-hidden="true"
            onAnimationEnd={() => setClaimFx(null)}
          >
            +{fmt(claimFx.amount)}
          </span>
        ) : null}
        <div className="home-reward__body">
          <span className="t-label home-reward__eyebrow" id="home-reward-title">
            Сбор награды
          </span>
          <div className="home-reward__amount">
            <CoinIcon size={26} />
            <span className="t-num">{fmt(state.bankedIncome)}</span>
          </div>
          <p className="home-reward__cap">
            из {fmt(incomeCap)} за 24 ч · +{fmt(incomeRate)} / ч
          </p>
          <div
            className="bar home-reward__bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            aria-label="Заполнение награды за 24 часа"
          >
            <span className="bar__fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <ArtImage
          kind="props"
          name="crown"
          alt=""
          className="home-reward__art"
          eager
          fallback={<CoinIcon size={64} />}
        />
        <button
          type="button"
          className="btn btn-primary home-reward__btn"
          disabled={!canClaim}
          onClick={handleClaim}
        >
          Забрать {fmt(state.bankedIncome)}
        </button>
      </section>

      {/* Две главные кнопки */}
      <div className="home-actions">
        <button
          type="button"
          className="home-tile"
          onClick={() => {
            haptic('light')
            onNavigate('cases')
          }}
        >
          <span className="home-tile__art">
            <ArtImage
              kind="cases"
              name="legend"
              alt=""
              eager
              fallback={<CoinIcon size={48} />}
            />
          </span>
          <span className="home-tile__body">
            <span className="home-tile__title">Кейсы</span>
            <span className="home-tile__meta">4 кейса · крафт</span>
          </span>
          <span className="home-tile__arrow" aria-hidden="true">
            <ChevronRight size={16} />
          </span>
        </button>

        <button
          type="button"
          className="home-tile home-tile--karma"
          onClick={() => {
            haptic('light')
            onNavigate('karma')
          }}
        >
          <span className="home-tile__art">
            <ArtImage
              kind="props"
              name="karma-tile"
              alt=""
              eager
              fallback={<CoinIcon size={48} />}
            />
          </span>
          <span className="home-tile__body">
            <span className="home-tile__title">Dice of Karma</span>
            <span className="home-tile__meta">
              {state.karma.bestStage > 0 ? `Рекорд · круг ${state.karma.bestStage}` : 'Рогалик с кубиками'}
            </span>
          </span>
          <span className="home-tile__arrow" aria-hidden="true">
            <ChevronRight size={16} />
          </span>
        </button>
      </div>

      {/* Топ клуба */}
      <div className="section-head">
        <h2 className="section-title">Топ клуба</h2>
        <button type="button" className="section-link" onClick={onOpenLeaderboard}>
          Весь топ <ChevronRight size={14} />
        </button>
      </div>

      <section className="card card--pad rank-card home-top">
        <div className="seg seg--full seg--sm" role="group" aria-label="Метрика рейтинга">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={metric === 'coins'}
            onClick={() => setMetric('coins')}
          >
            <CoinIcon size={13} /> Монеты
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={metric === 'points'}
            onClick={() => setMetric('points')}
          >
            <Star size={13} /> Очки
          </button>
        </div>

        <div className="rank-list">
          {top.map((row, index) => (
            <div key={row.id} className="rank-row" data-me={row.me ? 'true' : undefined}>
              <span className={`rank-row__place ${index === 0 ? 'rank-row__place--top' : ''}`}>
                {index === 0 ? <Trophy size={14} /> : index + 1}
              </span>
              <Avatar name={row.name} variant={row.avatar} size={30} />
              <span className="rank-row__name">{row.name}</span>
              <span
                className={`rank-row__value ${metric === 'coins' ? 'rank-row__value--gold' : ''}`}
              >
                {metric === 'coins' ? <CoinIcon size={13} /> : <Star size={13} />}
                <span className="t-num">{fmt(row.value)}</span>
              </span>
            </div>
          ))}
          <div className="rank-gap" aria-hidden="true">
            ···
          </div>
          <div className="rank-row" data-me="true">
            <span className="rank-row__place">{myPlace}</span>
            <Avatar name={CURRENT_USER.name} variant={CURRENT_USER.avatar} size={30} />
            <span className="rank-row__name">Вы</span>
            <span
              className={`rank-row__value ${metric === 'coins' ? 'rank-row__value--gold' : ''}`}
            >
              {metric === 'coins' ? <CoinIcon size={13} /> : <Star size={13} />}
              <span className="t-num">{fmt(myValue)}</span>
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
