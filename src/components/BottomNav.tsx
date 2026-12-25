import { Gamepad2, Home, Package, Skull, UserRound, type LucideIcon } from 'lucide-react'
import type { TabId } from '@/types'
import { haptic } from '@/lib/telegram'

const ITEMS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'lobby', label: 'Главная', icon: Home },
  { id: 'cases', label: 'Кейсы', icon: Package },
  { id: 'karma', label: 'Dice', icon: Skull },
  { id: 'games', label: 'Игры', icon: Gamepad2 },
  { id: 'profile', label: 'Профиль', icon: UserRound },
]

interface BottomNavProps {
  active: TabId
  onChange: (tab: TabId) => void
}

export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <div className="bottom-nav-wrap">
      <nav className="bottom-nav" aria-label="Основная навигация">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id
          return (
            <button
              key={id}
              type="button"
              className="nav-item"
              data-active={isActive}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                if (!isActive) haptic('light')
                onChange(id)
              }}
            >
              <Icon strokeWidth={isActive ? 2.2 : 1.8} />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
