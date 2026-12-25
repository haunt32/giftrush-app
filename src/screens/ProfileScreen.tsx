import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  Bomb,
  ChevronRight,
  Coins,
  Dices,
  Flame,
  Gem,
  Lock,
  Nfc,
  Package,
  Plus,
  RotateCcw,
  Share2,
  Star,
  Swords,
  Target,
  Trophy,
} from 'lucide-react'
import { getGift, RARITY_LABEL, type Gift } from '@/data/catalog'
import { GIFT_INCOME_STEP } from '@/data/economy'
import {
  MAX_FEATURED_GIFTS,
  PROFILE_ACCENTS,
  PROFILE_BACKGROUNDS,
  accentById,
  backgroundById,
} from '@/data/profileThemes'
import { CURRENT_USER, myRank, rankPlayers, type LeaderMetric } from '@/data/social'
import { fmt } from '@/lib/format'
import { haptic, hapticNotify } from '@/lib/telegram'
import { useGame, type OwnedGift } from '@/state/GameContext'
import { ArtImage } from '@/components/ArtImage'
import { Avatar } from '@/components/Avatar'
import { BalancePill } from '@/components/BalancePill'
import { CoinIcon } from '@/components/CoinIcon'
import { GiftArt } from '@/components/GiftArt'
import { LeaderboardSheet } from '@/components/LeaderboardSheet'
import { RarityBadge } from '@/components/RarityBadge'
import { ShareCardSheet } from '@/components/ShareCardSheet'
import { Button } from '@/components/ui/Button'

type CssVars = CSSProperties & Record<`--${string}`, string | number>

export function ProfileScreen() {
  const {
    state,
    ownedGifts,
    featuredStacks,
    upgradeLevels,
    incomeRate,
    totalGifts,
    collectionValue,
    upgradeStack,
    updateProfile,
    resetDemo,
    pushToast,
  } = useGame()
  const [shareOpen, setShareOpen] = useState(false)
  const [leaderOpen, setLeaderOpen] = useState(false)
  const [metric, setMetric] = useState<LeaderMetric>('coins')
  const [resetArmed, setResetArmed] = useState(false)
  const resetTimer = useRef<number | null>(null)
  const studioRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current)
    }
  }, [])

  const bg = backgroundById(state.profile.bgId)
  const accent = accentById(state.profile.accentId)
  const pfStyle = {
    '--pf-from': bg.from,
    '--pf-to': bg.to,
    '--pf-bg': bg.bg,
    '--pf-panel': bg.panel,
    '--pf-ink': bg.ink,
    '--pf-muted': bg.muted,
    '--pf-line': bg.line,
    '--pf-accent': accent.color,
    '--pf-accent-ink': accent.ink,
  } as CssVars

  const me = { balance: state.balance, points: state.pointsEarned }
  const coinRank = myRank('coins', me)
  const pointRank = myRank('points', me)
  const rows = rankPlayers(metric, me)
  const myPlace = myRank(metric, me)
  const myValue = metric === 'coins' ? state.balance : state.pointsEarned
  const topRows = rows.slice(0, 5)
  const meInTop = topRows.some((row) => row.me)

  const stats = state.stats
  const bestDrop: Gift | null = stats.bestDropId ? getGift(stats.bestDropId) : null

  const giftOptions = useMemo(() => {
    const map = new Map<string, { gift: Gift; level: number; count: number }>()
    for (const stack of ownedGifts) {
      const existing = map.get(stack.gift.id)
      if (!existing) {
        map.set(stack.gift.id, { gift: stack.gift, level: stack.level, count: stack.count })
      } else {
        existing.count += stack.count
        existing.level = Math.max(existing.level, stack.level)
      }
    }
    return [...map.values()]
  }, [ownedGifts])

  const featured = state.profile.featured
  const cardNumber = String(1000 + (Math.round(state.balance) % 9000)).padStart(4, '0')

  const toggleFeatured = (gift: Gift) => {
    const selected = featured.includes(gift.id)
    if (selected) {
      haptic('light')
      updateProfile({ featured: featured.filter((id) => id !== gift.id) })
      pushToast(`${gift.name} снят с карты`)
      return
    }
    if (featured.length >= MAX_FEATURED_GIFTS) {
      hapticNotify('warning')
      pushToast(`На карте может быть не больше ${MAX_FEATURED_GIFTS} стикеров`, 'error')
      return
    }
    haptic('light')
    updateProfile({ featured: [...featured, gift.id] })
  }

  const handleUpgrade = (stack: OwnedGift) => {
    const res = upgradeStack(stack.key)
    if (res.ok) {
      hapticNotify('success')
      pushToast(`${stack.gift.name} улучшен до уровня ${res.level} · доход +30%`, 'success')
      return
    }
    if (res.reason === 'points') {
      hapticNotify('error')
      pushToast(`Не хватает ${fmt(res.shortfall ?? 0)} очков клуба`, 'error')
    } else if (res.reason === 'max') {
      pushToast('Этот подарок уже максимального уровня')
    } else {
      pushToast('Подарок не найден в коллекции', 'error')
    }
  }

  const handleReset = () => {
    if (!resetArmed) {
      setResetArmed(true)
      haptic('light')
      if (resetTimer.current) window.clearTimeout(resetTimer.current)
      resetTimer.current = window.setTimeout(() => setResetArmed(false), 3200)
      return
    }
    if (resetTimer.current) window.clearTimeout(resetTimer.current)
    setResetArmed(false)
    resetDemo()
    hapticNotify('success')
    pushToast('Демо-прогресс сброшен к стартовому состоянию', 'success')
  }

  return (
    <div className="screen profile-screen" style={pfStyle}>
      <header className="topbar">
        <div className="min-w-0">
          <h1 className="topbar__title">Профиль</h1>
        </div>
        <BalancePill />
      </header>

      {/* Шапка как в Telegram-профиле */}
      <section className="tg-id" aria-label="Профиль игрока">
        <Avatar name={CURRENT_USER.name} variant={CURRENT_USER.avatar} size={62} ring />
        <div className="tg-id__body">
          <h2 className="tg-id__name">{CURRENT_USER.name}</h2>
          <p className="tg-id__handle">{CURRENT_USER.handle}</p>
          <div className="pf-card__ranks">
            <span className="pf-rank-badge">
              <Trophy size={11} /> Монеты: <b>#{coinRank}</b>
            </span>
            <span className="pf-rank-badge">
              <Star size={11} /> Очки: <b>#{pointRank}</b>
            </span>
          </div>
        </div>
        <div className="pf-points-badge">
          <b>
            <Star size={15} />
            <span className="t-num">{fmt(state.points)}</span>
          </b>
          <span>очки клуба</span>
        </div>
      </section>

      {/* Карта в духе Gram Wallet из профиля Telegram */}
      <button
        type="button"
        className="gram-card"
        onClick={() => {
          haptic('light')
          setShareOpen(true)
        }}
        aria-label={`Карта GIFT WALLET: баланс ${fmt(state.balance)} монет. Открыть карточку`}
      >
        <span className="gram-card__pattern" aria-hidden="true" />
        <span className="gram-card__top">
          <span className="gram-card__brand">
            <ArtImage kind="props" name="gem" alt="" className="gram-card__logo" fallback={<Gem size={15} />} />
            <span>GIFT WALLET</span>
          </span>
          <span className="gram-card__nfc" aria-hidden="true">
            <Nfc size={17} />
          </span>
        </span>

        <span className="gram-card__balance">
          <span className="gram-card__label">Баланс</span>
          <span className="gram-card__amount">
            <span className="t-num">{fmt(state.balance)}</span>
            <em>монет</em>
          </span>
          <span className="gram-card__sub">+{fmt(incomeRate)} / ч · {bg.name}</span>
        </span>

        <span className="gram-card__stickers" aria-hidden="true">
          {featuredStacks.map((stack, index) => (
            <span key={stack.key} className={`gram-sticker gram-sticker--${index + 1}`}>
              <GiftArt id={stack.gift.id} alt="" className="gram-sticker__art" />
              {stack.count > 1 ? <span className="gram-sticker__count">×{stack.count}</span> : null}
            </span>
          ))}
          {featuredStacks.length === 0 ? (
            <span className="gram-sticker gram-sticker--empty">
              <Plus size={20} />
            </span>
          ) : null}
        </span>

        <span className="gram-card__foot">
          <span className="gram-card__number">•••• {cardNumber}</span>
          <span className="gram-card__hint">нажмите, чтобы открыть</span>
        </span>
      </button>

      <div className="pf-share">
        <Button
          variant="default"
          size="lg"
          className="btn-block"
          leftIcon={<Share2 size={16} />}
          onClick={() => {
            haptic('light')
            setShareOpen(true)
          }}
        >
          Поделиться карточкой
        </Button>
      </div>

      {/* Оформление карты */}
      <div className="studio" ref={studioRef}>
        <div className="studio__head">
          <h2 className="studio__title">Оформление карты</h2>
          <span className="section-meta">{upgradeLevels} ур. прокачки</span>
        </div>

        <p className="studio-subhead">Фон карты</p>
        <div className="theme-grid" role="group" aria-label="Фон карты профиля">
          {PROFILE_BACKGROUNDS.map((theme) => {
            const unlocked = theme.unlockAt <= upgradeLevels
            const active = theme.id === state.profile.bgId
            return (
              <button
                key={theme.id}
                type="button"
                className="theme-swatch"
                aria-pressed={active}
                disabled={!unlocked}
                title={
                  unlocked
                    ? `Фон «${theme.name}»`
                    : `Откроется после ${theme.unlockAt} улучшений подарков`
                }
                onClick={() => {
                  haptic('light')
                  updateProfile({ bgId: theme.id })
                }}
              >
                <span
                  className="theme-swatch__preview"
                  style={
                    {
                      '--pf-from': theme.from,
                      '--pf-to': theme.to,
                      '--pf-accent': accent.color,
                    } as CssVars
                  }
                >
                  <span className="theme-swatch__bar" />
                </span>
                <span className="theme-swatch__name">{theme.name}</span>
                <span className="theme-swatch__status">
                  {unlocked ? (
                    active ? (
                      'Выбран'
                    ) : (
                      'Открыто'
                    )
                  ) : (
                    <>
                      <Lock size={11} /> Нужно {theme.unlockAt} ур.
                    </>
                  )}
                </span>
              </button>
            )
          })}
        </div>

        <p className="studio-subhead">Акцент</p>
        <div className="accent-row" role="group" aria-label="Акцент карточки профиля">
          {PROFILE_ACCENTS.map((item) => {
            const active = item.id === state.profile.accentId
            return (
              <button
                key={item.id}
                type="button"
                className="accent-swatch"
                aria-pressed={active}
                onClick={() => {
                  haptic('light')
                  updateProfile({ accentId: item.id })
                }}
              >
                <span className="accent-swatch__dot" style={{ background: item.color }} />
                {item.name}
              </button>
            )
          })}
        </div>

        <p className="studio-subhead">
          Стикеры на карте · {featured.length} из {MAX_FEATURED_GIFTS}
        </p>
        {giftOptions.length === 0 ? (
          <div className="picker-empty">
            Коллекция пуста — откройте кейс или сыграйте, чтобы добавить стикеры.
          </div>
        ) : (
          <div className="gift-grid" role="group" aria-label="Подарки для стикеров карты">
            {giftOptions.map(({ gift, level, count }) => {
              const selected = featured.includes(gift.id)
              const order = selected ? featured.indexOf(gift.id) + 1 : 0
              const atLimit = !selected && featured.length >= MAX_FEATURED_GIFTS
              return (
                <button
                  key={gift.id}
                  type="button"
                  className={`gift-tile rarity-${gift.rarity}`}
                  data-selected={selected ? 'true' : undefined}
                  aria-pressed={selected}
                  aria-label={`${selected ? 'Убрать с карты' : 'Добавить на карту'}: ${gift.name}`}
                  disabled={atLimit}
                  onClick={() => toggleFeatured(gift)}
                >
                  {order > 0 ? <span className="gift-tile__order">{order}</span> : null}
                  {count > 1 ? <span className="gift-tile__badge">×{count}</span> : null}
                  <GiftArt id={gift.id} alt={gift.name} className="gift-tile__art" />
                  <span className="gift-tile__name">{gift.name}</span>
                  <span className="gift-tile__meta">
                    <span className="gift-tile__value">
                      <CoinIcon size={11} />
                      <span className="t-num">{fmt(gift.value)}</span>
                    </span>
                    {level > 1 ? <span className="gift-tile__level">Ур. {level}</span> : null}
                  </span>
                  <RarityBadge rarity={gift.rarity} className="!px-1.5 !text-[11px]" />
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Прокачка подарков за очки */}
      <div className="studio__head">
        <h2 className="studio__title">Прокачка подарков</h2>
        <span className="section-meta">{upgradeLevels} ур.</span>
      </div>

      <div className="points-bar">
        <div className="points-bar__left">
          <span className="points-bar__label">Свободные очки</span>
          <span className="points-bar__value">
            <Star size={19} />
            <span className="t-num">{fmt(state.points)}</span>
          </span>
        </div>
        <div className="points-bar__right">
          Всего заработано
          <b>{fmt(state.pointsEarned)}</b>
        </div>
      </div>

      {ownedGifts.length === 0 ? (
        <div className="picker-empty" style={{ marginTop: 10 }}>
          Подарков пока нет — откройте кейс или сыграйте.
        </div>
      ) : (
        <div className="stack-list">
          {ownedGifts.map((stack) => {
            const nextIncome =
              stack.nextLevelCost !== null ? stack.incomePerHour * (1 + GIFT_INCOME_STEP) : null
            const affordable = stack.nextLevelCost !== null && state.points >= stack.nextLevelCost
            return (
              <div key={stack.key} className="stack-row">
                <GiftArt id={stack.gift.id} alt={stack.gift.name} className="stack-row__art" />
                <div className="stack-row__body">
                  <span className="stack-row__name">{stack.gift.name}</span>
                  <span className="stack-row__meta">
                    Ур. {stack.level} · ×{stack.count} · {RARITY_LABEL[stack.gift.rarity]}
                  </span>
                  <span className="stack-row__income">
                    +{fmt(stack.incomePerHour)} / ч
                    {nextIncome !== null ? (
                      <span className="stack-row__next">→ +{fmt(nextIncome)} / ч</span>
                    ) : null}
                  </span>
                </div>
                <div className="stack-row__action">
                  {stack.nextLevelCost !== null ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={affordable ? undefined : { opacity: 0.55 }}
                      aria-label={`Улучшить ${stack.gift.name} до уровня ${stack.level + 1} за ${stack.nextLevelCost} очков`}
                      onClick={() => handleUpgrade(stack)}
                    >
                      Улучшить
                      <small className="inline-flex items-center gap-1">
                        <Star size={10} />
                        {fmt(stack.nextLevelCost)}
                      </small>
                    </button>
                  ) : (
                    <span className="stack-row__max">МАКС</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Рейтинг */}
      <div className="section-head">
        <h2 className="section-title">Рейтинг клуба</h2>
        <button type="button" className="section-link" onClick={() => setLeaderOpen(true)}>
          Весь топ <ChevronRight size={14} />
        </button>
      </div>

      <section className="card card--pad">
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

        <div className="rank-list" style={{ marginTop: 8 }}>
          {topRows.map((row, index) => (
            <div key={row.id} className="rank-row" data-me={row.me ? 'true' : undefined}>
              <span className={`rank-row__place ${index === 0 ? 'rank-row__place--top' : ''}`}>
                {index + 1}
              </span>
              <Avatar name={row.name} variant={row.avatar} size={30} />
              <span className="rank-row__name">
                {row.name}
                {row.me ? <span className="my-dot">ЭТО ВЫ</span> : null}
              </span>
              <span
                className={`rank-row__value ${metric === 'coins' ? 'rank-row__value--gold' : ''}`}
              >
                {metric === 'coins' ? <CoinIcon size={13} /> : <Star size={13} />}
                <span className="t-num">{fmt(row.value)}</span>
              </span>
            </div>
          ))}
          {!meInTop ? (
            <>
              <div className="rank-gap" aria-hidden="true">
                ···
              </div>
              <div className="rank-row" data-me="true">
                <span className="rank-row__place">{myPlace}</span>
                <Avatar name={CURRENT_USER.name} variant={CURRENT_USER.avatar} size={30} />
                <span className="rank-row__name">
                  Вы <span className="my-dot">ЭТО ВЫ</span>
                </span>
                <span
                  className={`rank-row__value ${metric === 'coins' ? 'rank-row__value--gold' : ''}`}
                >
                  {metric === 'coins' ? <CoinIcon size={13} /> : <Star size={13} />}
                  <span className="t-num">{fmt(myValue)}</span>
                </span>
              </div>
            </>
          ) : null}
        </div>
      </section>

      {/* Лучший дроп */}
      <div className="section-head">
        <h2 className="section-title">Лучший дроп</h2>
        <span className="section-meta">за всё время</span>
      </div>
      {bestDrop ? (
        <div className={`best-drop rarity-${bestDrop.rarity}`}>
          <GiftArt id={bestDrop.id} alt={bestDrop.name} className="best-drop__art" />
          <div className="min-w-0 flex-1">
            <span className="best-drop__name">{bestDrop.name}</span>
            <div className="best-drop__meta">
              <RarityBadge rarity={bestDrop.rarity} />
              <span className="drop-card__value">
                <CoinIcon size={12} />
                <span className="t-num">{fmt(bestDrop.value)}</span>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="picker-empty">
          Лучший дроп появится после первого кейса, крафта или победы в дуэли.
        </div>
      )}

      {/* Статистика */}
      <div className="section-head">
        <h2 className="section-title">Статистика</h2>
        <span className="section-meta">за демо-сессию</span>
      </div>
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-card__label">
            <Package size={13} /> Кейсов открыто
          </span>
          <span className="stat-card__value">{stats.casesOpened}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <Target size={13} /> Апгрейды · победы / провалы
          </span>
          <span className="stat-card__value">
            {stats.upgradesWon} <small>/ {stats.upgradesLost}</small>
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <Swords size={13} /> Дуэли · победы / поражения
          </span>
          <span className="stat-card__value">
            {stats.duelsWon} <small>/ {stats.duelsLost}</small>
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <Dices size={13} /> Dice of Karma · победы / поражения
          </span>
          <span className="stat-card__value">
            {stats.karmaWins} <small>/ {stats.karmaLosses}</small>
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <Bomb size={13} /> Минные раунды · победы
          </span>
          <span className="stat-card__value">{stats.minesWon}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <Flame size={13} /> Мифических крафтов
          </span>
          <span className="stat-card__value">{stats.craftsDone}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <Star size={13} /> Подарков улучшено
          </span>
          <span className="stat-card__value">{stats.giftsUpgraded}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <Coins size={13} /> Доход в час
          </span>
          <span className="stat-card__value">
            +{fmt(incomeRate)} <small>/ ч</small>
          </span>
        </div>
      </div>

      <p className="footer-note">
        <Coins size={12} />
        В коллекции {totalGifts} подарков стоимостью {fmt(collectionValue)} монет
      </p>

      {/* Сброс демо */}
      <div className="reset-zone">
        <button
          type="button"
          className="reset-btn"
          data-armed={resetArmed ? 'true' : undefined}
          onClick={handleReset}
        >
          <RotateCcw size={13} />
          {resetArmed ? 'Нажмите ещё раз, чтобы сбросить' : 'Сбросить демо-прогресс'}
        </button>
        <p className="reset-note">
          Сброс вернёт стартовый баланс, подарки, очки и настройки профиля. Монеты внутренние: их
          нельзя вывести или обменять на TON и Stars. Подарки существуют только внутри прототипа.
        </p>
      </div>

      {shareOpen ? <ShareCardSheet open={shareOpen} onOpenChange={setShareOpen} /> : null}
      <LeaderboardSheet open={leaderOpen} onOpenChange={setLeaderOpen} initialMetric={metric} />
    </div>
  )
}
