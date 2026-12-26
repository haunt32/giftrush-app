import { useCallback, type MouseEvent, type ReactNode } from 'react'
import { Gamepad2, Home, UserRound } from 'lucide-react'
import { CasesIcon, KarmaSkullIcon } from '@/components/GameIcons'
import LiquidGlassTabBar, {
  type TabBarItem,
} from '@/components/ui/liquid-glass-notched-dock'
import type { TabId } from '@/types'
import { haptic } from '@/lib/telegram'

interface NavDestination extends TabBarItem {
  id: TabId
  icon: ReactNode
}

const ITEMS: NavDestination[] = [
  { id: 'lobby', label: 'Главная', href: '#lobby', icon: <Home /> },
  { id: 'cases', label: 'Кейсы', href: '#cases', icon: <CasesIcon size={22} /> },
  { id: 'karma', label: 'Dice', href: '#karma', icon: <KarmaSkullIcon size={22} /> },
  { id: 'games', label: 'Игры', href: '#games', icon: <Gamepad2 /> },
  { id: 'profile', label: 'Профиль', href: '#profile', icon: <UserRound /> },
]

const GLASS = {
  blur: 5,
  opacity: 0.3,
  saturation: 1.65,
  edge: 1,
  distortion: 20,
}

interface BottomNavProps {
  active: TabId
  onChange: (tab: TabId) => void
}

/**
 * Нижняя навигация GIFT RUSH на Liquid Glass Tab Bar (MIT, Troy Lorents / AutomateFlows):
 * стеклянная капсула с выемкой, которая следует за активной вкладкой, и пузырём-иконкой.
 * Вкладки остаются обычными ссылками; переход внутри приложения перехватывает onNavigate.
 */
export function BottomNav({ active, onChange }: BottomNavProps) {
  const handleNavigate = useCallback(
    (item: TabBarItem, event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault()
      const next = item.id as TabId
      if (next !== active) haptic('light')
      onChange(next)
    },
    [active, onChange],
  )

  return (
    <LiquidGlassTabBar
      items={ITEMS}
      activeId={active}
      onNavigate={handleNavigate}
      label="Основная навигация"
      className="bottom-nav-wrap"
      notchDepth={1.05}
      glass={GLASS}
      accent="var(--accent)"
      effects={{ speed: 1.15 }}
    />
  )
}
