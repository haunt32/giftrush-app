import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

/**
 * Плавно доводит число до target за duration мс (rAF, easeOutCubic).
 * duration <= 0 или prefers-reduced-motion — значение меняется за один кадр.
 */
export function useTween(target: number, duration = 260): number {
  const [value, setValue] = useState(target)
  const currentRef = useRef(target)

  useEffect(() => {
    const from = currentRef.current
    if (from === target) return
    const instant = duration <= 0 || prefersReducedMotion()
    let frame = 0
    const start = performance.now()

    const step = (now: number) => {
      const progress = instant ? 1 : Math.min(1, (now - start) / duration)
      const next = progress < 1 ? from + (target - from) * easeOutCubic(progress) : target
      currentRef.current = next
      setValue(next)
      if (progress < 1) frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return value
}
