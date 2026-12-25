import { useCallback, useMemo } from 'react'
import { Gift, Nfc, Star } from 'lucide-react'
import { CARD_DESIGNS, cardDesignById } from '@/data/cardDesigns'
import { CURRENT_USER, myRank } from '@/data/social'
import { fmt } from '@/lib/format'
import { haptic } from '@/lib/telegram'
import { useGame } from '@/state/GameContext'
import { GiftArt } from './GiftArt'
import { CardsShader } from './ui/cards-shader-effect'

function CardChip() {
  return (
    <svg className="pc-chip" viewBox="0 0 60 60" fill="none" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M20 8H40V14C40.0016 14.5299 40.2128 15.0377 40.5875 15.4125C40.9623 15.7872 41.4701 15.9984 42 16H59V24H42C41.4701 24.0016 40.9623 24.2128 40.5875 24.5875C40.2128 24.9623 40.0016 25.4701 40 26V52H20V8ZM18 8H8.00039C4.47435 8 1.56576 10.6083 1.08 14H18V8ZM1 16V24V26V34V36V44H18V36H1V34H18V26H1V24H18V16H1ZM1.08 46C1.56576 49.3917 4.47435 52 8.00039 52H18V46H1.08ZM42 14V8H52.0004C55.5264 8 58.4342 10.6084 58.92 14H42ZM59 26H42V34H59V26ZM59 36H42V44H59V36ZM52.0004 52H42V46H58.92C58.4342 49.3916 55.5264 52 52.0004 52Z"
        fill="url(#pc-chip-grad)"
      />
      <defs>
        <linearGradient id="pc-chip-grad" x1="30" y1="8" x2="30" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" />
          <stop offset="1" stopColor="#b8bcc4" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/**
 * 3D-карта профиля GIFT RUSH на движке Cards Shader Effect.
 * Лицо: баланс монет, доход, стикеры подарков, @handle и номер карты.
 * Оборот: подарки, очки клуба, доход и место в топе.
 */
export function ProfileShaderCard() {
  const { state, featuredStacks, incomeRate, totalGifts, updateProfile, upgradeLevels } = useGame()
  const design = cardDesignById(state.profile.cardDesign)

  const me = useMemo(
    () => ({ balance: state.balance, points: state.pointsEarned }),
    [state.balance, state.pointsEarned],
  )
  const coinRank = myRank('coins', me)
  const cardNumber = String(1000 + (Math.round(state.balance) % 9000)).padStart(4, '0')

  const handleDesignChange = useCallback(
    (preset: number) => {
      // Клик по карте меняет стиль только среди открытых: закрытый слот заменяем следующим открытым.
      const unlocked = CARD_DESIGNS.filter((item) => item.unlockAt <= upgradeLevels)
      if (unlocked.length < 2) return
      const current = unlocked.findIndex((item) => item.id === state.profile.cardDesign)
      const picked = unlocked.find((item) => item.preset === preset && item.id !== state.profile.cardDesign)
      const next = picked ?? unlocked[(current + 1) % unlocked.length]
      if (!next || next.id === state.profile.cardDesign) return
      haptic('light')
      updateProfile({ cardDesign: next.id })
    },
    [state.profile.cardDesign, updateProfile, upgradeLevels],
  )

  const front = (
    <span className="pc-front">
      <span className="pc-front__top">
        <span className="pc-brand">
          <span className="pc-brand__mark" aria-hidden="true">
            <Gift size={11} strokeWidth={2.6} />
          </span>
          GIFT RUSH
        </span>
        <span className="pc-nfc" aria-hidden="true">
          <Nfc size={15} />
        </span>
      </span>

      <span className="pc-front__main">
        <span className="pc-front__left">
          <CardChip />
          <span className="pc-label">Баланс</span>
          <span className="pc-amount">
            <b className="t-num">{fmt(state.balance)}</b>
            <em>монет</em>
          </span>
          <span className="pc-income">
            <Star size={10} /> +{fmt(incomeRate)} / ч
          </span>
        </span>
        {featuredStacks.length > 0 ? (
          <span className="pc-stickers" aria-hidden="true">
            {featuredStacks.map((stack, index) => (
              <span key={stack.key} className={`pc-sticker pc-sticker--${index + 1}`}>
                <GiftArt id={stack.gift.id} alt="" className="pc-sticker__art" />
                {stack.count > 1 ? <span className="pc-sticker__count">×{stack.count}</span> : null}
              </span>
            ))}
          </span>
        ) : null}
      </span>

      <span className="pc-front__foot">
        <span className="pc-handle">{CURRENT_USER.handle}</span>
        <span className="pc-num t-num">•••• {cardNumber}</span>
      </span>
    </span>
  )

  const back = (
    <span className="pc-back">
      <span className="pc-back__stripe" aria-hidden="true" />
      <span className="pc-back__grid">
        <span className="pc-stat">
          <span className="pc-stat__label">Подарков</span>
          <b className="t-num">{totalGifts}</b>
        </span>
        <span className="pc-stat">
          <span className="pc-stat__label">Очки клуба</span>
          <b className="t-num">{fmt(state.pointsEarned)}</b>
        </span>
        <span className="pc-stat">
          <span className="pc-stat__label">Доход в час</span>
          <b className="t-num">+{fmt(incomeRate)}</b>
        </span>
        <span className="pc-stat">
          <span className="pc-stat__label">Место в топе</span>
          <b className="t-num">#{coinRank}</b>
        </span>
      </span>
      <span className="pc-back__foot">
        <span className="pc-handle">{CURRENT_USER.handle}</span>
        <span className="pc-back__style">{design.name}</span>
      </span>
    </span>
  )

  return (
    <div className="pf-shader">
      <CardsShader
        designIndex={design.preset}
        onDesignChange={handleDesignChange}
        front={front}
        back={back}
        ariaLabel={`Карта GIFT RUSH: баланс ${fmt(state.balance)} монет, ${totalGifts} подарков, ${fmt(state.pointsEarned)} очков клуба. Наведите, чтобы увидеть оборот; нажмите, чтобы сменить стиль.`}
      />
      <p className="pf-shader__hint">
        <span className="pf-shader__hint--hover">Наведите, чтобы увидеть оборот · клик меняет стиль</span>
        <span className="pf-shader__hint--touch">Нажмите, чтобы перевернуть</span>
      </p>
    </div>
  )
}
