import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { Gem, Nfc, Plus, Star, Trophy } from 'lucide-react'
import { ArtImage } from '@/components/ArtImage'
import { GiftArt } from '@/components/GiftArt'
import { fmt } from '@/lib/format'
import { haptic } from '@/lib/telegram'
import {
  SHADER_LABELS,
  SHADERS_MAP,
  type ShaderPalette,
} from '@/components/ui/cards-shader-effect-utils/shaders-map'

export interface FeaturedGift {
  key: string
  gift: {
    id: string
    name: string
  }
  level?: number
  count: number
}

export interface CardsShaderProps {
  balance: number
  incomeRate: number
  points: number
  backgroundName: string
  /** Индекс WebGL-шейдера 0..8 — выбранный дизайн карты. */
  designIndex: number
  palette: ShaderPalette
  featured: FeaturedGift[]
  holderName: string
  holderHandle: string
  /** Последние четыре цифры «номера» карты (декоративные). */
  cardNumber: string
  rankCoins?: number
  rankPoints?: number
  totalGifts?: number
  className?: string
}

/** Толщина карты: пять параллельных слоёв создают настоящий 3D-объём. */
const THICKNESS_LAYERS = [-1.47, -0.73, 0, 0.73, 1.47]

const MAX_TILT_Y = 6
const MAX_TILT_X = 6
const CARD_LIFT_Z = 10
const CARD_ROLL = -1.2

function normalizeIndex(value: number): number {
  const length = SHADERS_MAP.length
  if (length === 0) return 0
  return ((value % length) + length) % length
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function CardsShader({
  balance,
  incomeRate,
  points,
  backgroundName,
  designIndex: designIndexProp,
  palette,
  featured,
  holderName,
  holderHandle,
  cardNumber,
  rankCoins,
  rankPoints,
  totalGifts,
  className = '',
}: CardsShaderProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const flipTargetRef = useRef(false)
  const flipAngleRef = useRef(0)
  const mouse = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 })
  /** Будит rAF-цикл наклона: в покое цикл спит и не жжёт батарею. */
  const wakeRef = useRef<(() => void) | null>(null)

  const [flipped, setFlipped] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion)
  const [announcement, setAnnouncement] = useState('')

  // Дизайн меняется только из студии «Оформление карты»; сама карта отвечает за переворот.
  const designIndex = normalizeIndex(designIndexProp)
  const ShaderComponent = SHADERS_MAP[designIndex]
  const designName = SHADER_LABELS[designIndex] ?? 'Шёлк'

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const setFlip = useCallback((next: boolean, notify = false) => {
    flipTargetRef.current = next
    setFlipped(next)
    wakeRef.current?.()
    if (notify) setAnnouncement(next ? 'Обратная сторона карты' : 'Лицевая сторона карты')
  }, [])

  const toggleFlip = useCallback(() => {
    setFlip(!flipTargetRef.current, true)
    haptic('light')
  }, [setFlip])

  /* Наклон карты за курсором: считаем позицию относительно центра карточки. */
  useEffect(() => {
    if (reducedMotion) return

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const card = cardRef.current
      if (!card) return
      const rect = card.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const nearX = Math.abs(event.clientX - cx) < rect.width * 0.85
      const nearY = Math.abs(event.clientY - cy) < rect.height * 1.15
      const pointer = mouse.current

      const targetX = nearX && nearY ? Math.max(-1, Math.min(1, (event.clientX - cx) / (rect.width * 0.72))) : 0
      const targetY = nearX && nearY ? Math.max(-1, Math.min(1, (event.clientY - cy) / (rect.height * 0.9))) : 0
      if (pointer.targetX === targetX && pointer.targetY === targetY) return
      pointer.targetX = targetX
      pointer.targetY = targetY
      wakeRef.current?.()
    }

    window.addEventListener('pointermove', handleMove, { passive: true })
    return () => window.removeEventListener('pointermove', handleMove)
  }, [reducedMotion])

  /*
   * 60 fps интерполяция наклона и переворота. Цикл просыпается только от
   * действий (курсор рядом с картой, переворот) и останавливается, когда
   * значения сошлись; вне экрана и в скрытой вкладке он тоже спит.
   */
  useEffect(() => {
    const card = cardRef.current
    if (!card) return

    const writeRest = () => {
      const angle = flipTargetRef.current ? 180 : 0
      flipAngleRef.current = angle
      mouse.current.x = mouse.current.targetX
      mouse.current.y = mouse.current.targetY
      card.style.transform = `translateZ(0px) rotateX(0deg) rotateY(${angle}deg) rotateZ(0deg)`
    }

    if (reducedMotion) {
      writeRest()
      return
    }

    const writeTransform = () => {
      const pointer = mouse.current
      const flipFactor = Math.cos((flipAngleRef.current * Math.PI) / 180)
      const rotX = -pointer.y * MAX_TILT_X
      const rotY = flipAngleRef.current + pointer.x * MAX_TILT_Y * flipFactor
      card.style.transform = `translateZ(${CARD_LIFT_Z}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${CARD_ROLL}deg)`
    }

    let frame = 0
    let running = false
    let onScreen = true
    let pageVisible = document.visibilityState === 'visible'
    let last = 0

    const tick = (now: number) => {
      if (!onScreen || !pageVisible) {
        running = false
        return
      }
      if (now - last < 16) {
        frame = requestAnimationFrame(tick)
        return
      }
      last = now

      const pointer = mouse.current
      pointer.x += (pointer.targetX - pointer.x) * 0.09
      pointer.y += (pointer.targetY - pointer.y) * 0.09

      const targetFlip = flipTargetRef.current ? 180 : 0
      flipAngleRef.current += (targetFlip - flipAngleRef.current) * 0.115

      const pointerSettled =
        Math.abs(pointer.targetX - pointer.x) < 0.002 && Math.abs(pointer.targetY - pointer.y) < 0.002
      const flipSettled = Math.abs(targetFlip - flipAngleRef.current) < 0.02
      if (pointerSettled) {
        pointer.x = pointer.targetX
        pointer.y = pointer.targetY
      }
      if (flipSettled) flipAngleRef.current = targetFlip

      writeTransform()

      if (pointerSettled && flipSettled) {
        running = false
        return
      }
      frame = requestAnimationFrame(tick)
    }

    const wake = () => {
      if (running || !onScreen || !pageVisible) return
      running = true
      frame = requestAnimationFrame(tick)
    }
    wakeRef.current = wake

    const stop = () => {
      running = false
      cancelAnimationFrame(frame)
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        onScreen = entries[0]?.isIntersecting ?? true
        if (onScreen) wake()
        else stop()
      },
      { threshold: 0.01 },
    )
    intersectionObserver.observe(card)

    const onVisibility = () => {
      pageVisible = document.visibilityState === 'visible'
      if (pageVisible) wake()
      else stop()
    }
    document.addEventListener('visibilitychange', onVisibility)

    wake()

    return () => {
      stop()
      if (wakeRef.current === wake) wakeRef.current = null
      intersectionObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [reducedMotion])

  /* В reduced-motion переворот мгновенный, но состояние и статичная сторона меняются. */
  useEffect(() => {
    if (!reducedMotion) return
    const card = cardRef.current
    if (!card) return
    const angle = flipped ? 180 : 0
    flipAngleRef.current = angle
    card.style.transform = `translateZ(0px) rotateX(0deg) rotateY(${angle}deg) rotateZ(0deg)`
  }, [flipped, reducedMotion])

  const handlePointerLeave = () => {
    // Переворот закрепляется кликом и не сбрасывается, когда курсор уходит с карты.
    mouse.current.targetX = 0
    mouse.current.targetY = 0
    wakeRef.current?.()
  }

  const handleClick = () => {
    // Мышь, касание, перо и клавиатура делают одно и то же: переворачивают карту.
    toggleFlip()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggleFlip()
      return
    }
    if (event.key === 'Escape' && flipTargetRef.current) {
      event.preventDefault()
      setFlip(false, true)
    }
  }

  const ariaLabel = flipped
    ? `Карта GIFT WALLET «${designName}», обратная сторона. Владелец ${holderName}, ${holderHandle}. Монет ${fmt(balance)}, очков клуба ${fmt(points)}, подарков ${totalGifts ?? featured.length}. Нажмите, чтобы вернуть лицевую сторону.`
    : `Карта GIFT WALLET «${designName}». Баланс ${fmt(balance)} монет, ${fmt(points)} очков клуба, доход ${fmt(incomeRate)} монет в час. Стикеров на карте: ${featured.length}. Нажмите, чтобы перевернуть карту.`

  const baseBg = palette.to
  const faceShadow = 'inset 0 1px 1px rgba(255,255,255,0.16)'
  const initialTransform = reducedMotion
    ? 'translateZ(0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)'
    : `translateZ(${CARD_LIFT_Z}px) rotateX(0deg) rotateY(0deg) rotateZ(${CARD_ROLL}deg)`

  return (
    <div className={`cs-stage ${className}`.trim()}>
      <div
        ref={cardRef}
        role="button"
        tabIndex={0}
        data-design={designIndex}
        aria-label={ariaLabel}
        aria-keyshortcuts="Enter Space Escape"
        title={`${designName} · нажмите, чтобы ${flipped ? 'вернуть лицевую сторону' : 'перевернуть'}`}
        className="cs-card"
        style={{ transform: initialTransform }}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      >
        {THICKNESS_LAYERS.map((zOffset, layerIdx) => {
          const isFrontFace = layerIdx === THICKNESS_LAYERS.length - 1
          const isBackFace = layerIdx === 0

          if (!isFrontFace && !isBackFace) {
            return (
              <div
                key={layerIdx}
                aria-hidden="true"
                className="cs-slice"
                style={{ transform: `translateZ(${zOffset}px)` }}
              />
            )
          }

          if (isFrontFace) {
            return (
              <div
                key={layerIdx}
                className="cs-face cs-face--front"
                style={
                  {
                    backgroundColor: baseBg,
                    transform: `translateZ(${zOffset}px)`,
                    boxShadow: `${faceShadow}, 0 18px 42px -26px rgba(0,0,0,0.95)`,
                  } satisfies CSSProperties
                }
              >
                {ShaderComponent ? (
                  <ShaderComponent palette={palette} reduced={reducedMotion} active={!flipped} />
                ) : (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(135deg, ${palette.from}, ${palette.to})` }}
                  />
                )}
                <div className="cs-shade" aria-hidden="true" />

                <div className="cs-content">
                  <div className="cs-top">
                    <span className="cs-brand">
                      <span className="cs-brand__gem" aria-hidden="true">
                        <ArtImage
                          kind="props"
                          name="gem"
                          alt=""
                          className="cs-brand__logo"
                          fallback={<Gem size={13} />}
                        />
                      </span>
                      <span className="cs-brand__name">
                        GIFT <em>WALLET</em>
                      </span>
                    </span>
                    <span className="cs-top__right" aria-hidden="true">
                      <span className="cs-chip">
                        <svg viewBox="0 0 26 20" width="22" height="17" fill="none">
                          <rect
                            x="1"
                            y="1"
                            width="24"
                            height="18"
                            rx="4.5"
                            stroke="currentColor"
                            strokeOpacity="0.72"
                          />
                          <path
                            d="M8.5 1v18M17.5 1v18M1 8h7.5M1 12h7.5M17.5 8H25M17.5 12H25"
                            stroke="currentColor"
                            strokeOpacity="0.6"
                          />
                        </svg>
                      </span>
                      <Nfc size={16} strokeWidth={1.9} />
                    </span>
                  </div>

                  <div className="cs-balance">
                    <span className="cs-label">Баланс</span>
                    <span className="cs-amount">
                      <span className="t-num">{fmt(balance)}</span>
                      <em>монет</em>
                    </span>
                    <span className="cs-sub">
                      +{fmt(incomeRate)} / ч · {backgroundName}
                    </span>
                    <span className="cs-points">
                      <Star size={11} fill="currentColor" strokeWidth={1.6} />
                      <span className="t-num">{fmt(points)}</span> очков клуба
                    </span>
                  </div>

                  <div className="cs-stickers" aria-hidden="true">
                    {featured.slice(0, 3).map((stack, index) => (
                      <span key={stack.key} className={`cs-sticker cs-sticker--${index + 1}`}>
                        <GiftArt id={stack.gift.id} alt="" className="cs-sticker__art" />
                        {stack.count > 1 ? (
                          <span className="cs-sticker__count">×{stack.count}</span>
                        ) : null}
                      </span>
                    ))}
                    {featured.length === 0 ? (
                      <span className="cs-sticker cs-sticker--empty">
                        <Plus size={18} />
                      </span>
                    ) : null}
                  </div>

                  <div className="cs-foot">
                    <span className="cs-number">•••• {cardNumber}</span>
                    <span className="cs-hint">нажмите, чтобы перевернуть</span>
                  </div>
                </div>
              </div>
            )
          }

          // Обратная сторона: тот же шейдер, размытый и затемнённый, как в исходном компоненте.
          return (
            <div
              key={layerIdx}
              className="cs-face cs-face--back"
              style={{
                backgroundColor: baseBg,
                transform: `translateZ(${zOffset}px) rotateY(180deg)`,
                boxShadow: faceShadow,
              }}
            >
              {ShaderComponent ? (
                <div className="cs-back-shader" aria-hidden="true">
                  <ShaderComponent palette={palette} reduced={reducedMotion} active={flipped} />
                </div>
              ) : null}
              <div className="cs-shade cs-shade--back" aria-hidden="true" />
              <div className="cs-stripe" aria-hidden="true" />

              <div className="cs-content cs-content--back">
                <div className="cs-back-top">
                  <span className="cs-brand cs-brand--small">
                    GIFT <em>RUSH</em> PASS
                  </span>
                  <span className="cs-number">•••• {cardNumber}</span>
                </div>

                <div className="cs-back-mid">
                  <div className="cs-holder-block">
                    <span className="cs-label">Владелец</span>
                    <span className="cs-holder">{holderName}</span>
                    <span className="cs-handle">{holderHandle}</span>
                  </div>
                  <div className="cs-back-ranks">
                    {typeof rankCoins === 'number' ? (
                      <span className="cs-rank-pill">
                        <Trophy size={11} /> Монеты <b>#{rankCoins}</b>
                      </span>
                    ) : null}
                    {typeof rankPoints === 'number' ? (
                      <span className="cs-rank-pill">
                        <Star size={11} /> Очки <b>#{rankPoints}</b>
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="cs-back-stats">
                  <div className="cs-back-stat">
                    <span>Монеты</span>
                    <b className="t-num">{fmt(balance)}</b>
                  </div>
                  <div className="cs-back-stat">
                    <span>Очки</span>
                    <b className="t-num">{fmt(points)}</b>
                  </div>
                  <div className="cs-back-stat">
                    <span>Подарки</span>
                    <b className="t-num">{totalGifts ?? featured.length}</b>
                  </div>
                  <div className="cs-back-stat">
                    <span>Доход / ч</span>
                    <b className="t-num">+{fmt(incomeRate)}</b>
                  </div>
                </div>

                <div className="cs-foot cs-foot--back">
                  <span className="cs-design-tag">
                    <i aria-hidden="true" />
                    {designName}
                  </span>
                  <span className="cs-hint">нажмите, чтобы вернуть</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <span className="cs-live" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  )
}

export default CardsShader
