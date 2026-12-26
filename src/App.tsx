import { useCallback, useEffect, useRef, useState } from 'react'
import { BottomNav } from '@/components/BottomNav'
import { LeaderboardSheet } from '@/components/LeaderboardSheet'
import { ToastLayer } from '@/components/ToastLayer'
import type { LeaderMetric } from '@/data/social'
import { initTelegram } from '@/lib/telegram'
import { CasesScreen } from '@/screens/CasesScreen'
import { DiceOfKarmaScreen } from '@/screens/DiceOfKarmaScreen'
import { GamesScreen } from '@/screens/GamesScreen'
import { HomeScreen } from '@/screens/HomeScreen'
import { ProfileScreen } from '@/screens/ProfileScreen'
import { GameProvider, useGame } from '@/state/GameContext'
import type { TabId } from '@/types'

export default function App() {
  return (
    <GameProvider>
      <AppShell />
    </GameProvider>
  )
}

const TAB_TITLES: Record<TabId, string> = {
  lobby: 'GIFT RUSH — Dice of Karma',
  cases: 'Кейсы — GIFT RUSH',
  karma: 'Dice of Karma — GIFT RUSH',
  games: 'Игры — GIFT RUSH',
  profile: 'Профиль — GIFT RUSH',
}

function AppShell() {
  const { setPortalEl } = useGame()
  const [tab, setTab] = useState<TabId>('lobby')
  const [immersive, setImmersive] = useState(false)
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
  const [leaderboardMetric, setLeaderboardMetric] = useState<LeaderMetric>('coins')
  const scrollRef = useRef<HTMLDivElement>(null)
  const portalRef = useRef<HTMLDivElement | null>(null)

  const attachPortal = useCallback(
    (el: HTMLDivElement | null) => {
      portalRef.current = el
      setPortalEl(el)
    },
    [setPortalEl],
  )

  useEffect(() => {
    initTelegram()
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
    document.title = TAB_TITLES[tab]
  }, [tab])

  const navigate = useCallback((next: TabId) => {
    setImmersive(false)
    setTab(next)
  }, [])

  const handleImmersiveChange = useCallback((next: boolean) => {
    setImmersive(next)
  }, [])

  return (
    <div className="app-stage">
      <div className={immersive ? 'phone phone--immersive' : 'phone'}>
        <div className="app-ambient" aria-hidden="true">
          <span className="app-ambient__aurora" />
          <span className="app-ambient__stars" />
          <span className="app-ambient__horizon" />
        </div>
        <div ref={attachPortal} className="phone-layer" />

        <main ref={scrollRef} className="phone-scroll">
          {tab === 'lobby' ? (
            <HomeScreen
              onNavigate={navigate}
              onOpenLeaderboard={(metric) => {
                setLeaderboardMetric(metric)
                setLeaderboardOpen(true)
              }}
            />
          ) : null}
          {tab === 'cases' ? <CasesScreen /> : null}
          {tab === 'karma' ? <DiceOfKarmaScreen /> : null}
          {tab === 'games' ? <GamesScreen onImmersiveChange={handleImmersiveChange} /> : null}
          {tab === 'profile' ? <ProfileScreen onNavigate={navigate} /> : null}
        </main>

        {immersive ? null : <BottomNav active={tab} onChange={navigate} />}
        <ToastLayer />
        <LeaderboardSheet
          open={leaderboardOpen}
          onOpenChange={setLeaderboardOpen}
          initialMetric={leaderboardMetric}
        />
      </div>
    </div>
  )
}
