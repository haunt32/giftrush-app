/**
 * Мягкие синтезированные звуки на WebAudio: без внешних файлов.
 * Создаются только после жеста пользователя, ошибки глушатся.
 */

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function blip(freq: number, duration: number, volume: number, type: OscillatorType): void {
  const ac = audio()
  if (!ac || volume <= 0) return
  try {
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, ac.currentTime)
    gain.gain.setValueAtTime(volume, ac.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration)
    osc.connect(gain)
    gain.connect(ac.destination)
    osc.start()
    osc.stop(ac.currentTime + duration + 0.01)
  } catch {
    /* noop */
  }
}

let tickCount = 0

/** Короткий тик рулетки; сила звука зависит от оставшейся скорости. Свой счётчик вместо Math.random, чтобы не мешать игровому ГСЧ. */
export function playTick(intensity = 1): void {
  tickCount = (tickCount + 1) % 97
  blip(1250 + tickCount * 3.9, 0.03, Math.max(0.004, 0.034 * intensity), 'square')
}

/** Тихий аккорд выигрыша. */
export function playWin(): void {
  blip(523.25, 0.16, 0.05, 'triangle')
  window.setTimeout(() => blip(659.25, 0.16, 0.05, 'triangle'), 90)
  window.setTimeout(() => blip(783.99, 0.26, 0.05, 'triangle'), 180)
}

/** Глухой удар проигрыша. */
export function playLose(): void {
  blip(180, 0.2, 0.05, 'sawtooth')
}
