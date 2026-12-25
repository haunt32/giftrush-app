import { useCallback, useEffect, useRef, useState } from 'react'
import { BottomNav } from '@/components/BottomNav'
import { LeaderboardSheet } from '@/components/LeaderboardSheet'
import { ToastLayer } from '@/components/ToastLayer'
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

function AppShell() {
  const { setPortalEl } = useGame()
  const [tab, setTab] = useState<TabId>('lobby')
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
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
  }, [tab])

  const navigate = useCallback((next: TabId) => {
    setTab(next)
  }, [])

  return (
    <div className="app-stage">
      <div className="phone">
        <div ref={attachPortal} className="phone-layer" />

        <div ref={scrollRef} className="phone-scroll">
          {tab === 'lobby' ? (
            <HomeScreen onNavigate={navigate} onOpenLeaderboard={() => setLeaderboardOpen(true)} />
          ) : null}
          {tab === 'cases' ? <CasesScreen /> : null}
          {tab === 'karma' ? <DiceOfKarmaScreen /> : null}
          {tab === 'games' ? <GamesScreen /> : null}
          {tab === 'profile' ? <ProfileScreen /> : null}
        </div>

        <BottomNav active={tab} onChange={navigate} />
        <ToastLayer />
        <LeaderboardSheet open={leaderboardOpen} onOpenChange={setLeaderboardOpen} />
      </div>
    </div>
  )
}
