import { ArrowRight, Bomb, Gem, Swords } from 'lucide-react'
import { ArtImage } from './ArtImage'
import { Dice } from './Dice'
import { GiftArt } from './GiftArt'
import { KarmaSkullCharacter } from './GameCrests'

type GameKey = 'karma' | 'duel' | 'mines' | 'upgrade' | 'jump'

const GAME_ALT: Record<GameKey, string> = {
  karma: 'Dice of Karma: рогалик с кубиками и черепами',
  duel: 'Дуэль: ставка подарком, победитель забирает оба',
  mines: 'Мины: двенадцать клеток и две мины',
  upgrade: 'Апгрейд: обменяйте подарок на более дорогой',
  jump: 'Прыжок Кальмы: черепок перепрыгивает люки на дороге',
}

function JumpFallback() {
  return (
    <div className="cover-art cover-art--jump" aria-hidden="true">
      <span className="cover-jump__moon" />
      <span className="cover-jump__house cover-jump__house--a" />
      <span className="cover-jump__house cover-jump__house--b" />
      <span className="cover-jump__house cover-jump__house--c" />
      <span className="cover-jump__road">
        <i />
        <i />
      </span>
      <span className="cover-jump__car">
        <TopCarGlyph />
      </span>
      <span className="cover-jump__skull">
        <KarmaSkullCharacter />
      </span>
    </div>
  )
}

/** Маленькая машина сверху для обложки «Прыжка». */
function TopCarGlyph() {
  return (
    <svg viewBox="0 0 64 112" className="cover-jump__car-svg">
      <rect x="9" y="8" width="46" height="94" rx="16" fill="#ff5d5d" />
      <path d="M17 40c9-5 21-5 30 0l-4 14H21Z" fill="#9FDCFF" opacity="0.86" />
      <rect x="19" y="60" width="26" height="18" rx="6" fill="rgba(0,0,0,0.16)" />
      <path d="M20 86h24l-3 8H23Z" fill="#9FDCFF" opacity="0.6" />
      <rect x="13" y="96" width="9" height="5" rx="2.5" fill="#FFE27A" />
      <rect x="42" y="96" width="9" height="5" rx="2.5" fill="#FFE27A" />
    </svg>
  )
}

function KarmaFallback() {
  return (
    <div className="cover-art cover-art--karma" aria-hidden="true">
      <svg viewBox="0 0 120 120" className="cover-karma__skull">
        <path
          d="M60 10c-25 0-43 18-43 42 0 13 5 22 13 29v17c0 6 5 10 11 10h6v-11h8v11h10v-11h8v11h6c6 0 11-4 11-10v-17c8-7 13-16 13-29 0-24-18-42-43-42z"
          fill="#ECE7DA"
        />
        <circle cx="43" cy="54" r="9" fill="#0B0C0E" />
        <circle cx="77" cy="54" r="9" fill="#0B0C0E" />
        <path d="M60 63l-6 13h12z" fill="#0B0C0E" />
        <path d="M48 91v11M60 91v11M72 91v11" stroke="#0B0C0E" strokeWidth="5" strokeLinecap="round" />
        <path d="M60 20l4 7-4 7-4-7z" fill="#D8FF3F" />
      </svg>
      <span className="cover-karma__die cover-karma__die--a">
        <Dice value={5} size={44} />
      </span>
      <span className="cover-karma__die cover-karma__die--b">
        <Dice value={6} size={40} />
      </span>
      <span className="cover-karma__die cover-karma__die--c">
        <Dice value={2} size={36} />
      </span>
    </div>
  )
}

function DuelFallback() {
  return (
    <div className="cover-art cover-art--duel" aria-hidden="true">
      <GiftArt id="heart_locket" className="cover-duel__gift cover-duel__gift--a" />
      <GiftArt id="durovs_cap" className="cover-duel__gift cover-duel__gift--b" />
      <span className="cover-duel__vs">
        <Swords size={18} />
      </span>
    </div>
  )
}

function MinesFallback() {
  return (
    <div className="cover-art cover-art--mines" aria-hidden="true">
      <GiftArt id="scared_cat" className="cover-mines__cat" />
      <span className="cover-mines__cell cover-mines__cell--a">
        <Gem size={17} />
      </span>
      <span className="cover-mines__cell cover-mines__cell--b">
        <Bomb size={17} />
      </span>
      <span className="cover-mines__cell cover-mines__cell--c">
        <Gem size={17} />
      </span>
    </div>
  )
}

function UpgradeFallback() {
  return (
    <div className="cover-art cover-art--upgrade" aria-hidden="true">
      <GiftArt id="toy_bear" className="cover-upgrade__gift cover-upgrade__gift--a" />
      <span className="cover-upgrade__arrow">
        <ArrowRight size={18} />
      </span>
      <GiftArt id="heart_locket" className="cover-upgrade__gift cover-upgrade__gift--b" />
    </div>
  )
}

const FALLBACKS: Record<GameKey, () => React.JSX.Element> = {
  karma: KarmaFallback,
  duel: DuelFallback,
  mines: MinesFallback,
  upgrade: UpgradeFallback,
  jump: JumpFallback,
}

export function GameCover({ game, eager = false, className }: { game: GameKey; eager?: boolean; className?: string }) {
  const Fallback = FALLBACKS[game]
  return (
    <div className={className ? `game-cover ${className}` : 'game-cover'}>
      <ArtImage kind="games" name={game} alt={GAME_ALT[game]} eager={eager} fallback={<Fallback />} />
    </div>
  )
}
