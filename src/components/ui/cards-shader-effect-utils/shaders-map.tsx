import { memo } from 'react'
import { Blob, FilmGrain, Shatter, Shader, SolidColor, Swirl, WaveDistortion } from 'shaders/react'

/**
 * Карта из 9 пресетов «Cards Shader Effect» (21st.dev / @stackingsu, на базе библиотеки `shaders`).
 * Каждый пресет — одинаковая композиция слоёв (SolidColor → Swirl → Blob → WaveDistortion → Shatter → FilmGrain)
 * с собственной палитрой: фон, два цвета градиента и два цвета свечения.
 */
export interface ShaderPreset {
  /** Название для интерфейса */
  name: string
  base: string
  gradientA: string
  gradientB: string
  glowA: string
  glowB: string
  blendMode: 'linearDodge' | 'screen'
  speed: number
}

export const SHADER_PRESETS: ShaderPreset[] = [
  {
    name: 'Аврора',
    base: '#0f0f0f',
    gradientA: '#30c9ff',
    gradientB: '#040733',
    glowA: '#ff8373',
    glowB: '#ffa042',
    blendMode: 'linearDodge',
    speed: 0.6,
  },
  {
    name: 'Закат',
    base: '#0f0f0f',
    gradientA: '#ff7a1a',
    gradientB: '#170308',
    glowA: '#ffd633',
    glowB: '#ffb614',
    blendMode: 'linearDodge',
    speed: 0.7,
  },
  {
    name: 'Лёд',
    base: '#0f0f0f',
    gradientA: '#ccf2ff',
    gradientB: '#191921',
    glowA: '#4e587891',
    glowB: '#3b4b6b',
    blendMode: 'linearDodge',
    speed: 0.6,
  },
  {
    name: 'Неон',
    base: '#0f0f0f',
    gradientA: '#ff2bd6',
    gradientB: '#1a0533',
    glowA: '#00ffe1',
    glowB: '#3effa8',
    blendMode: 'linearDodge',
    speed: 0.75,
  },
  {
    name: 'Аметист',
    base: '#0f0f0f',
    gradientA: '#a78bfa',
    gradientB: '#1e1b4b',
    glowA: '#f0abfc',
    glowB: '#c084fc',
    blendMode: 'screen',
    speed: 0.5,
  },
  {
    name: 'Сакура',
    base: '#ffffff',
    gradientA: '#f0cce5',
    gradientB: '#ff4ffb',
    glowA: '#ff9b8f',
    glowB: '#ffd1a3',
    blendMode: 'linearDodge',
    speed: 0.6,
  },
  {
    name: 'Хвоя',
    base: '#0f0f0f',
    gradientA: '#0a140e',
    gradientB: '#12d32f',
    glowA: '#61f533',
    glowB: '#46eb65',
    blendMode: 'linearDodge',
    speed: 0.6,
  },
  {
    name: 'Кислота',
    base: '#0f0f0f',
    gradientA: '#cbf723',
    gradientB: '#dd6526',
    glowA: '#ed7551',
    glowB: '#a75235',
    blendMode: 'linearDodge',
    speed: 0.6,
  },
  {
    name: 'Жемчуг',
    base: '#ffffff',
    gradientA: '#c2d7ff',
    gradientB: '#abbaff',
    glowA: '#ff9b8f',
    glowB: '#ffd1a3',
    blendMode: 'linearDodge',
    speed: 0.6,
  },
]

/** CSS-фолбэк, если WebGPU недоступен: тот же характер, что у шейдера. */
export function presetFallback(preset: ShaderPreset): string {
  return [
    `radial-gradient(90% 120% at 82% 12%, ${preset.glowA} 0%, transparent 58%)`,
    `radial-gradient(110% 130% at 10% 96%, ${preset.gradientB} 0%, transparent 62%)`,
    `linear-gradient(135deg, ${preset.gradientA} 0%, ${preset.gradientB} 100%)`,
  ].join(', ')
}

const MOUSE_CENTER = {
  type: 'mouse-position' as const,
  reach: 0.55,
  originX: 0.5,
  originY: 0.5,
  momentum: 0.3,
  smoothing: 0.3,
}

interface ShaderFaceProps {
  index: number
  className?: string
  /** 1 — дешевле на плотных экранах */
  maxPixelRatio?: number
  onUnavailable?: () => void
  onReady?: () => void
}

/** Одно лицо карты: шейдерная композиция из пресета `index`. */
export const ShaderFace = memo(function ShaderFace({ index, className, maxPixelRatio, onUnavailable, onReady }: ShaderFaceProps) {
  const preset = SHADER_PRESETS[((index % SHADER_PRESETS.length) + SHADER_PRESETS.length) % SHADER_PRESETS.length]
  return (
    <Shader
      className={className}
      style={{ width: '100%', height: '100%', display: 'block' }}
      maxPixelRatio={maxPixelRatio}
      disableTelemetry
      onUnavailable={onUnavailable}
      onReady={onReady}
    >
      <SolidColor color={preset.base} />
      <Swirl
        blend={45}
        colorA={preset.gradientA}
        colorB={preset.gradientB}
        colorSpace="oklab"
        detail={3.5}
        speed={preset.speed}
      />
      <Blob
        blendMode={preset.blendMode}
        center={MOUSE_CENTER}
        colorA={preset.glowA}
        colorB={preset.glowB}
        deformation={0.9}
        size={0.15}
        softness={0.7}
      />
      <WaveDistortion angle={23} edges="mirror" frequency={5.1} speed={2.5} strength={0.15} />
      <Shatter chromaticSplit={2} decay={5} intensity={20} radius={0.7} />
      <FilmGrain strength={0.075} />
    </Shader>
  )
})

function makePreset(index: number) {
  function Preset() {
    return <ShaderFace index={index} />
  }
  Preset.displayName = `CardsShaderPreset${index}`
  return Preset
}

/** Совместимость с исходным компонентом: массив из 9 компонентов-пресетов. */
export const SHADERS_MAP = SHADER_PRESETS.map((_, index) => makePreset(index))

export default SHADERS_MAP
