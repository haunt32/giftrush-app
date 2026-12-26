import { useEffect, useState, type KeyboardEvent } from 'react'
import { Play } from 'lucide-react'
import { haptic } from '@/lib/telegram'
import { useGame } from '@/state/GameContext'
import { BalancePill } from '@/components/BalancePill'
import { GameCover } from '@/components/GameCover'
import { Card, CardDescription, CardTitle } from '@/components/ui/Card'
import { UpgradeScreen } from './UpgradeScreen'
import { DuelGame } from './games/DuelGame'
import { MinesGame } from './games/MinesGame'
import { JumpGame } from './games/JumpGame'

type GameView = 'upgrade' | 'duel' | 'mines' | 'jump'

interface GamesScreenProps {
  /** Полноэкранный режим: приложение прячет нижний док, пока идёт «Прыжок». */
  onImmersiveChange?: (immersive: boolean) => void
}

/**
 * Игры: апгрейд, дуэль, мины и «Прыжок Кальмы». Dice of Karma — отдельная вкладка «Dice».
 */
export function GamesScreen({ onImmersiveChange }: GamesScreenProps) {
  const [game, setGame] = useState<GameView | null>(null)

  useEffect(() => {
    onImmersiveChange?.(game === 'jump')
  }, [game, onImmersiveChange])

  useEffect(() => () => onImmersiveChange?.(false), [onImmersiveChange])

  if (game === 'upgrade') return <UpgradeScreen onBack={() => setGame(null)} />
  if (game === 'duel') return <DuelGame onBack={() => setGame(null)} />
  if (game === 'mines') return <MinesGame onBack={() => setGame(null)} />
  if (game === 'jump') return <JumpGame onBack={() => setGame(null)} />

  return <GamesHub onSelect={setGame} />
}

function GamesHub({ onSelect }: { onSelect: (game: GameView) => void }) {
  const { state } = useGame()
  const { stats } = state

  const cards: {
    id: GameView
    kicker: string
    title: string
    desc: string
    meta: string
    cta: string
  }[] = [
    {
      id: 'jump',
      kicker: 'Аркада · 4 сложности · до ×500',
      title: 'Прыжок Кальмы',
      desc: 'Черепок скачет по люкам через дорогу. Каждый шаг поднимает множитель, машина отнимает ставку.',
      meta: `Забрано · ${stats.jumpsWon} · сбит · ${stats.jumpsLost}`,
      cta: 'Играть',
    },
    {
      id: 'upgrade',
      kicker: 'Колесо · шанс 1–89%',
      title: 'Апгрейд',
      desc: 'Обменяйте подарок на более дорогой. Не повезло — ставка сгорает.',
      meta: `Успехов · ${stats.upgradesWon} · провалов · ${stats.upgradesLost}`,
      cta: 'Открыть',
    },
    {
      id: 'duel',
      kicker: 'PvP · 1 на 1',
      title: 'Дуэль',
      desc: 'Ставка подарком из коллекции. Победитель забирает оба подарка.',
      meta: `Побед · ${stats.duelsWon} · поражений · ${stats.duelsLost}`,
      cta: 'Играть',
    },
    {
      id: 'mines',
      kicker: 'PvE · 12 клеток',
      title: 'Мины',
      desc: '12 клеток, 2 мины. Забирайте выплату в любой момент.',
      meta: `Побед · ${stats.minesWon} · множитель до ×59,4`,
      cta: 'Играть',
    },
  ]

  const play = (id: GameView) => {
    haptic('light')
    onSelect(id)
  }

  const onKey = (event: KeyboardEvent<HTMLDivElement>, id: GameView) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      play(id)
    }
  }

  return (
    <div className="screen games-screen">
      <header className="topbar">
        <div className="min-w-0">
          <h1 className="topbar__title">Игры</h1>
          <p className="topbar__sub">Прыжок, апгрейд, дуэль и мины</p>
        </div>
        <BalancePill />
      </header>

      <div className="games-list">
        {cards.map((card) => (
          <Card
            key={card.id}
            interactive
            className={`game-card game-card--${card.id}`}
            role="button"
            tabIndex={0}
            aria-label={`${card.title}. ${card.kicker}. ${card.desc} ${card.cta}`}
            onClick={() => play(card.id)}
            onKeyDown={(event) => onKey(event, card.id)}
          >
            <div className="game-card__cover">
              <GameCover game={card.id} eager={card.id === 'upgrade'} />
            </div>
            <div className="game-card__body">
              <div className="min-w-0">
                <span className="game-card__kicker">{card.kicker}</span>
                <CardTitle className="game-card__title">{card.title}</CardTitle>
                <CardDescription className="game-card__desc">{card.desc}</CardDescription>
                <p className="game-card__meta">{card.meta}</p>
              </div>
              <span className="game-card__play" aria-hidden="true">
                <Play size={15} fill="currentColor" /> {card.cta}
              </span>
            </div>
          </Card>
        ))}
      </div>

      <p className="footer-note">Победы приносят очки клуба · монеты внутренние, без вывода</p>
    </div>
  )
}
