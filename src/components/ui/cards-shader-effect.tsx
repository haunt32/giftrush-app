import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { cn } from '@coss/ui/lib/utils'
import { SHADER_PRESETS, ShaderFace, presetFallback } from './cards-shader-effect-utils/shaders-map'

const CARD_RATIO = 1.5925
const PERSPECTIVE = 1350
const DEPTH_Z = 100
const MAX_TILT_X = 12
const MAX_TILT_Y = 15
const CARD_RADIUS = 20
/** Слои «толщины» карты: от -1.47px до 1.47px, как в исходном компоненте. */
const THICKNESS_LAYERS = [-1.47, -0.73, 0, 0.73, 1.47]

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function canHover(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

export interface CardsShaderProps {
  /** Контролируемый индекс дизайна 0..8. Если не передан — компонент переключает дизайн сам. */
  designIndex?: number
  /** Вызывается при смене дизайна кликом (на устройствах с мышью). */
  onDesignChange?: (index: number) => void
  /** Содержимое лицевой стороны (поверх шейдера). */
  front: ReactNode
  /** Содержимое обратной стороны (поверх размытого шейдера). */
  back: ReactNode
  /** Доступное имя карты: что на лицевой и обратной стороне. */
  ariaLabel: string
  className?: string
}

/**
 * Интерактивная 3D-карта с шейдерными лицами (адаптация «Cards Shader Effect» с 21st.dev, автор @stackingsu).
 *
 * Механика исходного компонента сохранена: физическая толщина из параллельных слоёв, перспектива 1350px,
 * наклон за курсором с инерцией, разворот на 180° при наведении, смена дизайна кликом.
 * Добавлено для продукта:
 *  - адаптивная ширина (карта занимает ширину контейнера, а не окна);
 *  - на тач-устройствах нажатие переворачивает карту (hover там не работает);
 *  - клавиатура: Enter/Space переворачивает карту;
 *  - `prefers-reduced-motion`: без наклона, разворота и анимированных шейдеров — статичный градиент;
 *  - если WebGPU недоступен, лицо рисует CSS-градиент той же палитры;
 *  - rAF-цикл не тратит кадры, когда карта вне экрана или вкладка скрыта.
 */
export function CardsShader({
  designIndex,
  onDesignChange,
  front,
  back,
  ariaLabel,
  className,
}: CardsShaderProps) {
  const controlled = designIndex !== undefined
  const [innerDesign, setInnerDesign] = useState(0)
  const activeIndex = ((controlled ? designIndex : innerDesign) % SHADER_PRESETS.length + SHADER_PRESETS.length) % SHADER_PRESETS.length
  const preset = SHADER_PRESETS[activeIndex]

  const wrapRef = useRef<HTMLDivElement | null>(null)
  const cardRef = useRef<HTMLDivElement | null>(null)
  const frameRef = useRef<number>(0)
  const flipAngle = useRef(0)
  const hoverRef = useRef(false)
  const flippedRef = useRef(false)
  const inViewRef = useRef(true)
  const mouse = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 })

  const [metrics, setMetrics] = useState({ cardW: 336, cardH: 211, stageH: 252 })
  const [reduced, setReduced] = useState(prefersReducedMotion)
  const [hoverCapable, setHoverCapable] = useState(canHover)
  const [flipped, setFlipped] = useState(false)
  const [backMounted, setBackMounted] = useState(false)
  const [gpuFailed, setGpuFailed] = useState(false)

  /* ---------- Размер карты по ширине контейнера ---------- */
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => {
      const width = el.clientWidth || 360
      // 0.9 от ширины контейнера + translateZ(100px) при перспективе 1350px ≈ визуально 97% — карта остаётся в полях экрана.
      const cardW = Math.round(clamp(width * 0.9, 226, 400))
      const cardH = Math.round(cardW / CARD_RATIO)
      setMetrics({ cardW, cardH, stageH: Math.round(cardH * 1.24) })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  /* ---------- prefers-reduced-motion и hover-возможности ---------- */
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)')
    const onMotion = () => {
      setReduced(motionQuery.matches)
      if (motionQuery.matches) {
        hoverRef.current = false
        flippedRef.current = false
        flipAngle.current = 0
        setFlipped(false)
      }
    }
    const onHover = () => setHoverCapable(hoverQuery.matches)
    motionQuery.addEventListener('change', onMotion)
    hoverQuery.addEventListener('change', onHover)
    return () => {
      motionQuery.removeEventListener('change', onMotion)
      hoverQuery.removeEventListener('change', onHover)
    }
  }, [])

  /* ---------- Видимость карты: rAF работает только когда карта на экране ---------- */
  useEffect(() => {
    const el = wrapRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries.some((entry) => entry.isIntersecting)
      },
      { threshold: 0.05 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  /* ---------- Курсор для параллакса ---------- */
  useEffect(() => {
    if (reduced) return
    const handleMove = (event: PointerEvent) => {
      if (!inViewRef.current) return
      if (event.pointerType === 'touch') return
      const rx = (event.clientX - window.innerWidth / 2) / (window.innerWidth / 2)
      const ry = (event.clientY - window.innerHeight / 2) / (window.innerHeight / 2)
      mouse.current.targetX = clamp(rx, -1, 1)
      mouse.current.targetY = clamp(ry, -1, 1)
    }
    const handleLeave = () => {
      mouse.current.targetX = 0
      mouse.current.targetY = 0
    }
    window.addEventListener('pointermove', handleMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', handleLeave)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      document.documentElement.removeEventListener('pointerleave', handleLeave)
    }
  }, [reduced])

  /* ---------- 60fps цикл: инерция наклона и разворота ---------- */
  useEffect(() => {
    const card = cardRef.current
    if (!card) return
    if (reduced) {
      card.style.transform = 'none'
      return
    }

    const renderLoop = () => {
      if (inViewRef.current && !document.hidden) {
        mouse.current.x += (mouse.current.targetX - mouse.current.x) * 0.08
        mouse.current.y += (mouse.current.targetY - mouse.current.y) * 0.08

        const targetFlip = hoverRef.current || flippedRef.current ? 180 : 0
        flipAngle.current += (targetFlip - flipAngle.current) * 0.1
        if (Math.abs(targetFlip - flipAngle.current) < 0.05) flipAngle.current = targetFlip

        const flipFactor = Math.cos((flipAngle.current * Math.PI) / 180)
        const rotX = -mouse.current.y * MAX_TILT_X
        const rotY = flipAngle.current + mouse.current.x * MAX_TILT_Y * flipFactor

        card.style.transform = `translateZ(${DEPTH_Z}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(-2deg)`
      }
      frameRef.current = requestAnimationFrame(renderLoop)
    }

    frameRef.current = requestAnimationFrame(renderLoop)
    return () => cancelAnimationFrame(frameRef.current)
  }, [reduced, metrics])

  /* ---------- Взаимодействие ---------- */
  const markBackNeeded = useCallback(() => {
    setBackMounted(true)
  }, [])

  const handleUnavailable = useCallback(() => {
    setGpuFailed(true)
  }, [])

  const cycleDesign = useCallback(() => {
    let next = Math.floor(Math.random() * SHADER_PRESETS.length)
    while (next === activeIndex) next = Math.floor(Math.random() * SHADER_PRESETS.length)
    if (controlled) {
      onDesignChange?.(next)
    } else {
      setInnerDesign(next)
      onDesignChange?.(next)
    }
  }, [activeIndex, controlled, onDesignChange])

  const toggleFlip = useCallback(() => {
    flippedRef.current = !flippedRef.current
    setFlipped(flippedRef.current)
    if (flippedRef.current) markBackNeeded()
  }, [markBackNeeded])

  const onPointerEnter = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType !== 'mouse') return
    hoverRef.current = true
    markBackNeeded()
  }

  const onPointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return
    hoverRef.current = false
  }

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    // Клик с клавиатуры (detail === 0) переворачивает карту, как и тап на тач-экране.
    if (event.detail === 0) {
      toggleFlip()
      return
    }
    if (reduced || !hoverCapable) {
      toggleFlip()
      return
    }
    cycleDesign()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggleFlip()
    }
  }

  const { cardW, cardH, stageH } = metrics
  const showShader = !reduced && !gpuFailed && activeIndex < SHADER_PRESETS.length
  const faceStyle: CSSProperties = {
    backgroundImage: presetFallback(preset),
    borderRadius: CARD_RADIUS,
  }
  const frontStyle: CSSProperties = {
    width: cardW,
    height: cardH,
    transform: `translateZ(${THICKNESS_LAYERS[THICKNESS_LAYERS.length - 1]}px)`,
    borderRadius: CARD_RADIUS,
  }
  const backStyle: CSSProperties = {
    width: cardW,
    height: cardH,
    transform: `translateZ(${THICKNESS_LAYERS[0]}px) rotateY(180deg)`,
    borderRadius: CARD_RADIUS,
  }

  return (
    <div
      ref={wrapRef}
      className={cn('shader-card-shell', className)}
      data-reduced={reduced ? 'true' : undefined}
      data-gpu={gpuFailed ? 'fallback' : 'shader'}
    >
      <div className="shader-card-stage" style={{ height: stageH, perspective: `${PERSPECTIVE}px` }}>
        <span
          className="shader-card__floor"
          aria-hidden="true"
          style={{ width: Math.round(cardW * 0.78) }}
        />
        <div
          ref={cardRef}
          role="button"
          tabIndex={0}
          aria-label={ariaLabel}
          aria-pressed={reduced ? flipped : undefined}
          data-flipped={flipped ? 'true' : undefined}
          data-hover={hoverCapable ? 'true' : 'false'}
          data-design={preset.name}
          className="shader-card"
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
          onClick={onClick}
          onKeyDown={onKeyDown}
          style={{
            width: cardW,
            height: cardH,
            marginLeft: -cardW / 2,
            marginTop: -cardH / 2,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Слои физической толщины карты */}
          {THICKNESS_LAYERS.map((zOffset, layerIdx) => {
            const isFront = layerIdx === THICKNESS_LAYERS.length - 1
            const isBack = layerIdx === 0
            if (!isFront && !isBack) {
              return (
                <span
                  key={layerIdx}
                  aria-hidden="true"
                  className="shader-card__slice"
                  style={{
                    borderRadius: CARD_RADIUS,
                    transform: `translateZ(${zOffset}px)`,
                  }}
                />
              )
            }
            if (isFront) {
              return (
                <span key={layerIdx} className="shader-card__face shader-card__face--front" style={frontStyle} aria-hidden="true">
                  <span className="shader-card__bg" style={faceStyle}>
                    {showShader ? (
                      <ShaderFace
                        index={activeIndex}
                        className="shader-card__shader"
                        onUnavailable={handleUnavailable}
                      />
                    ) : null}
                    <span className="shader-card__front-scrim" aria-hidden="true" />
                  </span>
                  <span className="shader-card__content">{front}</span>
                </span>
              )
            }
            return (
              <span key={layerIdx} className="shader-card__face shader-card__face--back" style={backStyle} aria-hidden="true">
                <span className="shader-card__bg" style={faceStyle}>
                  {showShader && backMounted ? (
                    <span className="shader-card__blur" aria-hidden="true">
                      <ShaderFace
                        index={activeIndex}
                        className="shader-card__shader"
                        maxPixelRatio={1}
                        onUnavailable={handleUnavailable}
                      />
                    </span>
                  ) : null}
                  <span className="shader-card__scrim" aria-hidden="true" />
                </span>
                <span className="shader-card__content">{back}</span>
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default CardsShader
