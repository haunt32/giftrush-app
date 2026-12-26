import { useEffect, useRef, type ComponentType, type CSSProperties } from 'react'
import { MAX_CARD_DESIGN_INDEX } from '@/data/profileThemes'

/**
 * cards-shader-effect-utils / shaders-map
 *
 * Девять WebGL-фонов для 3D-карточки профиля. Каждый компонент рисует
 * анимированный fragment shader на canvas внутри родителя (absolute inset-0).
 * Палитра приходит из выбранного фона профиля, поэтому карточка остаётся
 * частью темы GIFT RUSH, а не отдельной «кредиткой».
 */

export interface ShaderPalette {
  from: string
  to: string
  accent: string
  ink?: string
}

export interface ShaderProps {
  palette?: ShaderPalette
  /** false — цикл rAF останавливается (карточка вне экрана или перевёрнута). */
  active?: boolean
  /** Статичный кадр для prefers-reduced-motion. */
  reduced?: boolean
}

export type ShaderComponent = ComponentType<ShaderProps>

const DEFAULT_PALETTE: Required<ShaderPalette> = {
  from: '#2C3138',
  to: '#0C0D0F',
  accent: '#D8FF3F',
  ink: '#F6F6F3',
}

export const SHADER_LABELS = [
  'Шёлк',
  'Аврора',
  'Призма',
  'Круги',
  'Сетка',
  'Туманность',
  'Ленты',
  'Вихрь',
  'Витражи',
] as const

const VERTEX_SOURCE = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const FRAGMENT_SOURCE = `
precision highp float;

varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform float u_mode;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform vec3 u_c4;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = m * p * 2.03 + 11.7;
    amp *= 0.5;
  }
  return value;
}

mat2 rot(float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, -s, s, c);
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;
  vec3 col = mix(u_c2, u_c1, 0.5);

  if (u_mode < 0.5) {
    /* 0 · Шёлк — живые складки ткани */
    vec2 q = rot(-0.5) * p;
    float tt = t * 0.16;
    float w = fbm(q * vec2(2.2, 1.6) + vec2(tt, -tt * 0.7));
    float w2 = fbm(q * 3.6 + w * 1.8 + vec2(-tt * 0.6, tt * 0.4));
    float wave = sin((q.x * 1.5 + q.y * 1.2 + w2 * 2.0) * 5.0 + tt * 2.4);
    float ribbon = smoothstep(0.1, 0.95, 0.5 + 0.5 * wave);
    col = mix(u_c2, u_c1, smoothstep(-0.1, 1.05, uv.y + (w - 0.5) * 0.45));
    col = mix(col, u_c1 * 1.35, ribbon * 0.42);
    col = mix(col, u_c3, ribbon * ribbon * 0.34);
    col += u_c4 * pow(ribbon, 5.0) * 0.12;
  } else if (u_mode < 1.5) {
    /* 1 · Аврора — полярные ленты */
    float tt = t * 0.14;
    float x = p.x * 1.5;
    float n1 = fbm(vec2(x * 1.4 + tt * 0.7, 1.7 + tt * 0.3));
    float n2 = fbm(vec2(x * 1.9 - tt * 0.5, 5.2 + tt * 0.2));
    float y1 = 0.62 + 0.22 * sin(x * 2.4 + tt * 1.6 + n1 * 2.4);
    float y2 = 0.44 + 0.20 * sin(x * 3.2 - tt * 1.3 + 1.9 + n2 * 2.0);
    float d1 = (uv.y - y1) * 5.0;
    float d2 = (uv.y - y2) * 6.0;
    float b1 = exp(-d1 * d1);
    float b2 = exp(-d2 * d2);
    col = mix(u_c2 * 0.9, u_c1 * 0.8, smoothstep(0.0, 1.0, uv.y));
    col += u_c1 * b1 * 0.65;
    col += u_c3 * b2 * 0.50;
    col += u_c4 * b1 * b2 * 0.22;
  } else if (u_mode < 2.5) {
    /* 2 · Призма — конические цветные сектора */
    vec2 c = p * vec2(1.0, 1.08);
    float r = length(c);
    float a = atan(c.y, c.x + 0.0001);
    float f = fract(a / 6.2831853 + r * 1.25 - t * 0.03 + 10.0);
    vec3 g = u_c1;
    g = mix(g, u_c2, smoothstep(0.12, 0.34, f));
    g = mix(g, u_c3, smoothstep(0.36, 0.58, f));
    g = mix(g, u_c1 * 1.25 + vec3(0.08), smoothstep(0.62, 0.78, f));
    g = mix(g, u_c4, smoothstep(0.86, 0.98, f) * 0.35);
    float vig = 1.0 - smoothstep(0.15, 1.05, r);
    col = mix(u_c2 * 0.55, g, 0.35 + 0.65 * vig);
    col += u_c3 * exp(-r * 5.0) * 0.15;
  } else if (u_mode < 3.5) {
    /* 3 · Круги — концентрические волны */
    float tt = t * 0.5;
    vec2 c = p * vec2(1.0, 1.15);
    float n = fbm(c * 2.2 + vec2(tt * 0.12, -tt * 0.08));
    float r = length(c) + (n - 0.5) * 0.28;
    float wave = 0.5 + 0.5 * sin(r * 24.0 - tt * 2.6 + n * 4.0);
    float ring = smoothstep(0.55, 0.95, wave);
    float fade = 1.0 - smoothstep(0.25, 1.05, r);
    float coreFade = 1.0 - smoothstep(0.1, 0.85, r);
    col = mix(u_c2, u_c1, smoothstep(0.0, 1.0, uv.y + (n - 0.5) * 0.4));
    col = mix(col, u_c3, ring * fade * 0.62);
    col = mix(col, u_c4, pow(ring, 4.0) * coreFade * 0.16);
  } else if (u_mode < 4.5) {
    /* 4 · Сетка — интерференция двух волн */
    float tt = t * 0.35;
    float w1 = sin(p.x * 5.2 + p.y * 3.4 + tt * 1.2 + sin(p.y * 4.0 + tt) * 0.9);
    float w2 = sin(p.x * 3.6 - p.y * 5.8 - tt * 0.9 + cos(p.x * 4.6 - tt * 0.7) * 0.9);
    float m = smoothstep(-0.3, 0.7, w1 * w2);
    float linePhase = abs(sin((p.x + p.y) * 15.0 + w1 * 2.0 + w2 * 1.5));
    float lines = smoothstep(0.9, 0.995, linePhase);
    col = mix(u_c2 * 0.8, u_c1, m);
    col = mix(col, u_c3, (1.0 - m) * 0.3);
    col = mix(col, u_c4, lines * 0.18);
    col += u_c1 * 0.08 * (0.5 + 0.5 * w2);
  } else if (u_mode < 5.5) {
    /* 5 · Туманность — облака с ядром и звёздами */
    float tt = t * 0.1;
    vec2 q = p * 2.1;
    float n1 = fbm(q + vec2(tt, -tt * 0.6));
    float n2 = fbm(q * 1.7 + n1 * 1.6 + vec2(-tt * 0.7, tt * 0.5));
    float cloud = smoothstep(0.28, 0.85, n1 * 0.62 + n2 * 0.58);
    col = mix(u_c2 * 0.72, u_c1, cloud);
    col = mix(col, u_c3, smoothstep(0.55, 0.95, n2) * 0.45);
    float core = exp(-length(p - vec2(0.16, -0.04)) * 4.4);
    col += u_c3 * core * 0.25;
    vec2 sp = floor(uv * u_res / 4.0);
    float star = step(0.9985, hash21(sp + floor(t * 0.4)));
    col += u_c4 * star * 0.35;
  } else if (u_mode < 6.5) {
    /* 6 · Ленты — плавные синусоидальные полосы */
    float tt = t * 0.16;
    float a = sin(p.x * 3.0 + tt * 1.8 + sin(p.y * 3.2 - tt * 0.8) * 1.25);
    float b = sin(p.y * 4.4 - tt * 1.2 + sin(p.x * 2.6 + tt * 0.7) * 1.3);
    float s = sin(a * 2.1 + b * 1.9 + tt * 1.4);
    float ribbon = smoothstep(0.15, 0.95, 0.5 + 0.5 * s);
    col = mix(u_c2 * 0.85, u_c1, smoothstep(-0.1, 1.1, uv.y + a * 0.25));
    col = mix(col, u_c3, ribbon * 0.42);
    col = mix(col, u_c4, pow(ribbon, 5.0) * 0.12);
    col += u_c1 * 0.06 * abs(b);
  } else if (u_mode < 7.5) {
    /* 7 · Вихрь — спиральные рукава вокруг тёмного ядра */
    float r = length(p);
    float a = atan(p.y, p.x + 0.0001);
    float tt = t * 0.14;
    float n = fbm(p * 3.0 + vec2(tt, -tt * 0.5));
    float twist = a * 2.0 + r * 6.5 - tt * 2.4 + n * 2.6;
    float arms = 0.5 + 0.5 * sin(twist * 2.0);
    float spiral = smoothstep(0.28, 0.88, arms);
    float fade = 1.0 - smoothstep(0.15, 1.0, r);
    col = mix(u_c2, u_c1, smoothstep(0.0, 0.9, uv.y + r * 0.18));
    col = mix(col, u_c3, spiral * fade * 0.62);
    col = mix(col, u_c4, pow(spiral, 4.0) * fade * 0.16);
    float hole = 1.0 - smoothstep(0.0, 0.26, r);
    col = mix(col, u_c2 * 0.4, hole * 0.65);
  } else {
    /* 8 · Витражи — диагональные сегменты с тонкими швами */
    float tt = t * 0.1;
    float d = p.x * 0.85 + p.y * 0.32;
    float bend = sin(p.y * 3.2 + tt * 1.2) * 0.10 + sin(p.x * 2.4 - tt * 0.8) * 0.06;
    float f = fract(d * 3.4 + bend + tt * 0.5 + 10.0);
    vec3 g = u_c2;
    g = mix(g, u_c1, smoothstep(0.04, 0.3, f));
    g = mix(g, u_c3, smoothstep(0.34, 0.52, f) * 0.88);
    g = mix(g, u_c1 * 1.3, smoothstep(0.6, 0.72, f) * 0.7);
    g = mix(g, u_c4, smoothstep(0.8, 0.9, f) * 0.22);
    float seam = (1.0 - smoothstep(0.0, 0.02, f)) + smoothstep(0.98, 1.0, f);
    float split = smoothstep(-0.06, 0.08, p.y + p.x * 0.22);
    col = mix(u_c2 * 0.55, g, 0.2 + 0.8 * split);
    col *= 1.0 - seam * 0.35;
    col += u_c1 * 0.06 * split;
  }

  /* Мягкая виньетка и мелкое зерно — карточка не выглядит плоской заливкой */
  float v = clamp(16.0 * uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y), 0.0, 1.0);
  col *= mix(0.82, 1.0, pow(v, 0.22));
  col *= 0.92;
  float grain = hash21(gl_FragCoord.xy + fract(u_time) * 61.0) - 0.5;
  col += grain * 0.03;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((char) => char + char)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const value = Number.parseInt(full, 16)
  if (!Number.isFinite(value)) return [0.1, 0.1, 0.1]
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

interface CanvasProps extends ShaderProps {
  mode: number
}

function ShaderCanvas({ mode, palette, active = true, reduced = false }: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wakeRef = useRef<(() => void) | null>(null)
  const redrawRef = useRef<(() => void) | null>(null)
  const paletteRef = useRef<Required<ShaderPalette>>({
    ...DEFAULT_PALETTE,
    ...palette,
  })
  const liveRef = useRef({ active, reduced })

  const paletteKey = palette
    ? `${palette.from}|${palette.to}|${palette.accent}|${palette.ink ?? ''}`
    : 'default'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    })
    if (!gl) return

    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SOURCE)
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE)
    if (!vertex || !fragment) {
      if (vertex) gl.deleteShader(vertex)
      if (fragment) gl.deleteShader(fragment)
      return
    }

    const program = gl.createProgram()
    if (!program) {
      gl.deleteShader(vertex)
      gl.deleteShader(fragment)
      return
    }
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      gl.deleteShader(vertex)
      gl.deleteShader(fragment)
      return
    }
    gl.useProgram(program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'a_pos')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    const uRes = gl.getUniformLocation(program, 'u_res')
    const uTime = gl.getUniformLocation(program, 'u_time')
    const uMode = gl.getUniformLocation(program, 'u_mode')
    const uC1 = gl.getUniformLocation(program, 'u_c1')
    const uC2 = gl.getUniformLocation(program, 'u_c2')
    const uC3 = gl.getUniformLocation(program, 'u_c3')
    const uC4 = gl.getUniformLocation(program, 'u_c4')
    gl.uniform1f(uMode, mode)

    let disposed = false
    let raf = 0
    let running = false
    let onScreen = true
    let pageVisible = typeof document === 'undefined' || document.visibilityState === 'visible'
    let lastDraw = 0
    const startedAt = typeof performance === 'undefined' ? Date.now() : performance.now()

    const syncSize = (): boolean => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return false
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const width = Math.max(1, Math.round(rect.width * dpr))
      const height = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
      }
      gl.uniform2f(uRes, width, height)
      return true
    }

    const draw = (now: number) => {
      const pal = paletteRef.current
      const c1 = hexToRgb(pal.from)
      const c2 = hexToRgb(pal.to)
      const c3 = hexToRgb(pal.accent)
      const c4 = hexToRgb(pal.ink)
      gl.uniform3f(uC1, c1[0], c1[1], c1[2])
      gl.uniform3f(uC2, c2[0], c2[1], c2[2])
      gl.uniform3f(uC3, c3[0], c3[1], c3[2])
      gl.uniform3f(uC4, c4[0], c4[1], c4[2])
      const elapsed = (now - startedAt) / 1000
      // В reduced-motion каждый шейдер замирает на своём характерном кадре.
      gl.uniform1f(uTime, liveRef.current.reduced ? 4.2 + mode * 0.7 : elapsed)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      lastDraw = now
    }

    const redraw = () => {
      if (disposed) return
      if (syncSize()) draw(typeof performance === 'undefined' ? Date.now() : performance.now())
    }
    redrawRef.current = redraw

    const shouldAnimate = () =>
      !disposed && liveRef.current.active && onScreen && pageVisible && !liveRef.current.reduced

    const loop = (now: number) => {
      if (!shouldAnimate()) {
        running = false
        if (liveRef.current.active && onScreen && pageVisible && liveRef.current.reduced) {
          if (syncSize()) draw(now)
        }
        return
      }
      raf = requestAnimationFrame(loop)
      // ~33 fps: шейдеру этого достаточно, а батарея и GPU не перегреваются.
      if (now - lastDraw < 30) return
      if (syncSize()) draw(now)
    }

    const wake = () => {
      if (disposed) return
      if (!liveRef.current.active || !onScreen || !pageVisible) {
        running = false
        cancelAnimationFrame(raf)
        return
      }
      if (liveRef.current.reduced) {
        running = false
        cancelAnimationFrame(raf)
        if (syncSize()) draw(typeof performance === 'undefined' ? Date.now() : performance.now())
        return
      }
      if (running) return
      running = true
      raf = requestAnimationFrame(loop)
    }
    wakeRef.current = wake

    const resizeObserver = new ResizeObserver(() => {
      if (liveRef.current.active && onScreen && pageVisible) redraw()
    })
    resizeObserver.observe(canvas)

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        onScreen = entries[0]?.isIntersecting ?? true
        wake()
      },
      { threshold: 0.01 },
    )
    intersectionObserver.observe(canvas)

    const onVisibility = () => {
      pageVisible = document.visibilityState === 'visible'
      wake()
    }
    document.addEventListener('visibilitychange', onVisibility)

    redraw()
    wake()

    return () => {
      disposed = true
      running = false
      cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      redrawRef.current = null
      wakeRef.current = null
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vertex)
      gl.deleteShader(fragment)
      // В StrictMode эффект монтируется дважды на одном canvas: освобождаем
      // контекст только если canvas действительно ушёл из документа.
      const loseContext = gl.getExtension('WEBGL_lose_context')
      if (loseContext) {
        window.setTimeout(() => {
          if (!canvas.isConnected) loseContext.loseContext()
        }, 0)
      }
    }
  }, [mode])

  useEffect(() => {
    // paletteKey содержит все поля палитры, поэтому эффект срабатывает только при её смене.
    paletteRef.current = { ...DEFAULT_PALETTE, ...palette }
    redrawRef.current?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteKey])

  useEffect(() => {
    liveRef.current = { active, reduced }
    wakeRef.current?.()
  }, [active, reduced])

  const pal: Required<ShaderPalette> = { ...DEFAULT_PALETTE, ...palette }
  const fallbackStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    background: `linear-gradient(135deg, ${pal.from} 0%, ${pal.to} 100%)`,
  }

  return (
    <div aria-hidden="true" style={fallbackStyle}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  )
}

function createShader(mode: number): ShaderComponent {
  function Shader(props: ShaderProps) {
    return <ShaderCanvas mode={mode} {...props} />
  }
  Shader.displayName = `CardShader${mode}`
  return Shader
}

/** Массив из девяти фонов; индекс совпадает с designIndex карточки. */
export const SHADERS_MAP: ShaderComponent[] = Array.from(
  { length: MAX_CARD_DESIGN_INDEX + 1 },
  (_, index) => createShader(index),
)
