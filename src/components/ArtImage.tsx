import type { ReactNode } from 'react'
import { cn } from '@coss/ui/lib/utils'

/**
 * Пользовательские иллюстрации (Nano Banana и т.п.) кладутся в src/assets/art:
 *   cases/<id>.png | games/<id>.png | skulls/<id>.png | hero/<name>.png
 * Если файла нет, компонент молча показывает переданный fallback — без 404 в консоли.
 */
const ART = import.meta.glob('../assets/art/**/*.{png,webp,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const EXTENSIONS = ['png', 'webp', 'jpg', 'jpeg'] as const
const CACHE = new Map<string, string | null>()

export type ArtKind = 'cases' | 'games' | 'skulls' | 'props' | 'hero'

export function artUrl(kind: ArtKind, name: string): string | null {
  const key = `${kind}/${name}`
  if (CACHE.has(key)) return CACHE.get(key) ?? null
  let found: string | null = null
  for (const ext of EXTENSIONS) {
    const candidate = `../assets/art/${kind}/${name}.${ext}`
    if (ART[candidate]) {
      found = ART[candidate]
      break
    }
  }
  CACHE.set(key, found)
  return found
}

interface ArtImageProps {
  kind: ArtKind
  name: string
  alt: string
  className?: string
  eager?: boolean
  fallback: ReactNode
}

export function ArtImage({ kind, name, alt, className, eager = false, fallback }: ArtImageProps) {
  const url = artUrl(kind, name)
  if (!url) return <>{fallback}</>
  return (
    <img
      src={url}
      alt={alt}
      className={cn('art-image', className)}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
    />
  )
}
