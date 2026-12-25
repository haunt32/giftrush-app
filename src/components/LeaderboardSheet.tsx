import { useEffect, useState } from 'react'
import { Star, X } from 'lucide-react'
import { CURRENT_USER, myRank, rankPlayers, type LeaderMetric } from '@/data/social'
import { fmt, fmtShort } from '@/lib/format'
import { useGame } from '@/state/GameContext'
import { Avatar } from './Avatar'
import { CoinIcon } from './CoinIcon'
import { PhoneDialog } from './PhoneDialog'

interface LeaderboardSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialMetric?: LeaderMetric
}

const METRIC_LABEL: Record<LeaderMetric, string> = {
  coins: 'монет',
  points: 'очков',
}

export function LeaderboardSheet({ open, onOpenChange, initialMetric = 'coins' }: LeaderboardSheetProps) {
  const { state } = useGame()
  const [metric, setMetric] = useState<LeaderMetric>(initialMetric)

  useEffect(() => {
    if (open) setMetric(initialMetric)
  }, [open, initialMetric])

  const me = { balance: state.balance, points: state.pointsEarned }
  const rows = rankPlayers(metric, me)
  const myPlace = myRank(metric, me)
  const myValue = metric === 'coins' ? state.balance : state.pointsEarned
  const podium = [rows[1], rows[0], rows[2]]
  const podiumPlaces = [2, 1, 3]
  const podiumHeights = [44, 68, 32]
  const rest = rows.slice(3)
  const meInRest = rest.some((row) => row.me)

  return (
    <PhoneDialog open={open} onOpenChange={onOpenChange} className="max-h-[88%]">
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title">Рейтинг клуба</h2>
          <p className="sheet-subtitle">
            {metric === 'coins'
              ? 'Игроки с наибольшим запасом монет'
              : 'Игроки, заработавшие больше всех очков'}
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
        <div className="seg seg--full" role="group" aria-label="Метрика рейтинга">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={metric === 'coins'}
            onClick={() => setMetric('coins')}
          >
            <CoinIcon size={14} /> Монеты
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={metric === 'points'}
            onClick={() => setMetric('points')}
          >
            <Star size={14} /> Очки
          </button>
        </div>

        <div className="podium" style={{ marginTop: 12 }}>
          {podium.map((row, index) => {
            const place = podiumPlaces[index]
            return (
              <div key={row.id} className="podium__row">
                <Avatar
                  name={row.name}
                  variant={row.avatar}
                  size={place === 1 ? 48 : 38}
                  ring={row.me}
                />
                <span className="podium__name">
                  {row.name}
                  {row.me ? <span className="my-dot">вы</span> : null}
                </span>
                {metric === 'coins' ? (
                  <span className="podium__value podium__value--gold">
                    <CoinIcon size={12} />
                    {fmtShort(row.value)}
                  </span>
                ) : (
                  <span className="podium__value">
                    <Star size={12} />
                    {fmt(row.value)}
                  </span>
                )}
                <div
                  className="podium__bar"
                  data-first={place === 1 ? 'true' : undefined}
                  style={{ height: podiumHeights[index] }}
                >
                  <span className="podium__place">{place}</span>
                </div>
              </div>
            )
          })}
        </div>

        <div className="rank-list" style={{ marginTop: 12 }}>
          {rest.map((row, index) => (
            <div key={row.id} className="rank-row" data-me={row.me ? 'true' : undefined}>
              <span
                className={`rank-row__place ${index === 0 ? 'rank-row__place--top' : ''}`}
              >
                {index + 4}
              </span>
              <Avatar name={row.name} variant={row.avatar} size={32} />
              <span className="rank-row__name">
                {row.name}
                {row.me ? <span className="my-dot">ЭТО ВЫ</span> : null}
              </span>
              <span
                className={`rank-row__value ${metric === 'coins' ? 'rank-row__value--gold' : ''}`}
              >
                {metric === 'coins' ? <CoinIcon size={13} /> : <Star size={13} />}
                {fmt(row.value)}
              </span>
            </div>
          ))}
          {!meInRest ? (
            <div className="rank-row" data-me="true">
              <span className="rank-row__place">{myPlace}</span>
              <Avatar name={CURRENT_USER.name} variant={CURRENT_USER.avatar} size={32} />
              <span className="rank-row__name">
                Вы <span className="my-dot">ЭТО ВЫ</span>
              </span>
              <span
                className={`rank-row__value ${metric === 'coins' ? 'rank-row__value--gold' : ''}`}
              >
                {metric === 'coins' ? <CoinIcon size={13} /> : <Star size={13} />}
                {fmt(myValue)}
              </span>
            </div>
          ) : null}
        </div>

        <p className="leaderboard-note">
          Ваше место: <b>#{myPlace}</b> из {rows.length} · {fmt(myValue)} {METRIC_LABEL[metric]}
        </p>
        <p className="leaderboard-note leaderboard-note--sub">
          {metric === 'coins'
            ? 'Монеты — свободный баланс клуба. Доход коллекции и выигрыши сразу видны в топе.'
            : `${CURRENT_USER.name}, в зачёт идут все заработанные очки, даже потраченные на прокачку подарков.`}
        </p>
      </div>
    </PhoneDialog>
  )
}
