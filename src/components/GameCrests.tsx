import { useId, type ReactNode, type SVGProps } from 'react'
import { cn } from '@coss/ui/lib/utils'

type CrestProps = Omit<SVGProps<SVGSVGElement>, 'children'>

/* ------------------------------------------------------------------ */
/*  Черепок Кальмы: череп с рожками и огоньком                          */
/* ------------------------------------------------------------------ */

function SkullGlyph({
  uid,
  accent = '#D8FF3F',
  hit = false,
}: {
  uid: string
  accent?: string
  hit?: boolean
}) {
  const horn = `skull-horn-${uid}`
  const bone = `skull-bone-${uid}`
  const flame = `skull-flame-${uid}`
  return (
    <g>
      <defs>
        <linearGradient id={horn} x1="58" y1="12" x2="142" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset="0.55" stopColor="#d9c79d" />
          <stop offset="1" stopColor="#9c8659" />
        </linearGradient>
        <radialGradient id={bone} cx="0.36" cy="0.26" r="0.9">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="0.46" stopColor="#efe9da" />
          <stop offset="0.82" stopColor="#c9c1ae" />
          <stop offset="1" stopColor="#9a9282" />
        </radialGradient>
        <linearGradient id={flame} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6ffb0" />
          <stop offset="0.55" stopColor={accent} />
          <stop offset="1" stopColor="#92c400" />
        </linearGradient>
      </defs>

      {/* Рожки */}
      <path
        d="M77 35 C63 31 55 21 59 9 C66 18 75 21 85 25 Z"
        fill={`url(#${horn})`}
        stroke="#fff8e8"
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />
      <path
        d="M123 35 C137 31 145 21 141 9 C134 18 125 21 115 25 Z"
        fill={`url(#${horn})`}
        stroke="#fff8e8"
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />

      {/* Огонёк удачи */}
      <path
        d="M100 3 C96 10 90 12 91 19 C92 25 99 27 103 22 C108 25 113 20 112 15 C111 10 104 8 100 3 Z"
        fill={`url(#${flame})`}
        stroke="#f6ffb0"
        strokeOpacity="0.55"
        strokeWidth="1"
      />

      {/* Череп */}
      <path
        d="M100 24 C73 24 56 41 56 64 C56 80 65 91 77 97 L78 108 C78 114 83 118 90 118 L110 118 C117 118 122 114 122 108 L123 97 C135 91 144 80 144 64 C144 41 127 24 100 24 Z"
        fill={`url(#${bone})`}
        stroke="#fffdf6"
        strokeOpacity="0.6"
        strokeWidth="1.5"
      />
      <path
        d="M72 47 C80 36 92 32 104 32"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M58 70 C59 84 67 93 77 98 L78 108 C78 114 83 118 90 118 L110 118 C117 118 122 114 122 108 L123 98 C126 96 128 94 130 91 C120 97 111 98 100 98 C85 98 71 91 58 70 Z"
        fill="#6c6557"
        opacity="0.28"
      />

      {/* Глазницы */}
      <ellipse cx="83.5" cy="63" rx="10.5" ry="12.5" transform="rotate(-8 83.5 63)" fill="#090c11" />
      <ellipse cx="116.5" cy="63" rx="10.5" ry="12.5" transform="rotate(8 116.5 63)" fill="#090c11" />
      {hit ? (
        <>
          <path d="M79 58l9 10M88 58l-9 10M112 58l9 10M121 58l-9 10" stroke="#fffdf6" strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="84.5" cy="64.5" r="6" fill={accent} opacity="0.2" />
          <circle cx="115.5" cy="64.5" r="6" fill={accent} opacity="0.2" />
          <circle cx="84.5" cy="64.5" r="3" fill={accent} />
          <circle cx="115.5" cy="64.5" r="3" fill={accent} />
          <circle cx="85.4" cy="63.5" r="0.9" fill="#fff" opacity="0.85" />
          <circle cx="116.4" cy="63.5" r="0.9" fill="#fff" opacity="0.85" />
        </>
      )}

      {/* Нос и зубы */}
      <path d="M100 75 L105.8 85.5 C103.6 88 96.4 88 94.2 85.5 Z" fill="#090c11" />
      <path d="M88.5 100 C94 103 106 103 111.5 100" fill="none" stroke="#8d8677" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M91 101v11M100 101v13M109 101v11" stroke="#575145" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  )
}

/** Черепок Кальмы для «Прыжка»: самостоятельный персонаж без подушки. */
export function KarmaSkullCharacter({
  className,
  hit = false,
  ...props
}: CrestProps & { hit?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg viewBox="0 0 120 120" className={cn('karma-skull', className)} aria-hidden="true" focusable="false" {...props}>
      <g transform="translate(-40 2)">
        <SkullGlyph uid={uid} hit={hit} />
      </g>
    </svg>
  )
}

/**
 * Иконка «Dice of Karma» на главной: черепок на мягкой подушке, рядом скрещённые кости.
 */
export function KarmaSkullCrest({ className, ...props }: CrestProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const pillow = `crest-pillow-${uid}`
  const bone = `crest-bone-${uid}`
  const boneShape = `crest-bone-shape-${uid}`
  const glow = `crest-glow-${uid}`
  return (
    <svg viewBox="0 0 200 150" className={cn('karma-crest', className)} aria-hidden="true" focusable="false" {...props}>
      <defs>
        <linearGradient id={pillow} x1="34" y1="74" x2="166" y2="126" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3d4555" />
          <stop offset="0.52" stopColor="#1e232d" />
          <stop offset="1" stopColor="#11141a" />
        </linearGradient>
        <linearGradient id={bone} x1="0" y1="-8" x2="0" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.55" stopColor="#e0d7c3" />
          <stop offset="1" stopColor="#a39a86" />
        </linearGradient>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#D8FF3F" stopOpacity="0.3" />
          <stop offset="1" stopColor="#D8FF3F" stopOpacity="0" />
        </radialGradient>
        <g id={boneShape}>
          <path
            d="M-52 -4 C-58 -11 -69 -12 -74 -5 C-79 1 -76 10 -67 12 C-62 13 -57 11 -53 7 L53 7 C57 11 62 13 67 12 C76 10 79 1 74 -5 C69 -12 58 -11 52 -4 Z"
            fill={`url(#${bone})`}
            stroke="#fffaf0"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
        </g>
      </defs>

      <ellipse cx="100" cy="128" rx="90" ry="19" fill={`url(#${glow})`} />

      {/* Кости за подушкой */}
      <use href={`#${boneShape}`} transform="translate(100 112) rotate(25) scale(1.14)" opacity="0.95" />
      <use href={`#${boneShape}`} transform="translate(100 112) rotate(-25) scale(1.14)" opacity="0.95" />

      {/* Подушка */}
      <path
        d="M34 96 C31 82 45 73 66 76 C82 69 118 69 134 76 C155 73 169 82 166 96 L164 108 C162 120 143 125 120 121 L80 121 C57 125 38 120 36 108 Z"
        fill={`url(#${pillow})`}
        stroke="rgba(216,255,63,0.34)"
        strokeWidth="1.6"
      />
      <path
        d="M48 87 C66 81 84 81 100 84 C116 81 134 81 152 87"
        fill="none"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M42 104 C60 110 82 111 100 110 C118 111 140 110 158 104"
        fill="none"
        stroke="rgba(216,255,63,0.26)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="35" cy="99" r="4.2" fill="#D8FF3F" />
      <circle cx="165" cy="99" r="4.2" fill="#D8FF3F" />
      <circle cx="35" cy="99" r="7" fill="none" stroke="#D8FF3F" strokeOpacity="0.35" />
      <circle cx="165" cy="99" r="7" fill="none" stroke="#D8FF3F" strokeOpacity="0.35" />

      {/* Тень под черепом и сам череп */}
      <ellipse cx="100" cy="103" rx="38" ry="9" fill="#05070a" opacity="0.55" />
      <SkullGlyph uid={uid} />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/*  Кейсы: премиальный сундук с замком-ромбом и искрами                 */
/* ------------------------------------------------------------------ */

export function CasesCrest({ className, ...props }: CrestProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const lid = `cases-lid-${uid}`
  const body = `cases-body-${uid}`
  const gold = `cases-gold-${uid}`
  const glow = `cases-glow-${uid}`
  const inGlow = `cases-in-${uid}`
  return (
    <svg viewBox="0 0 200 150" className={cn('cases-crest', className)} aria-hidden="true" focusable="false" {...props}>
      <defs>
        <linearGradient id={lid} x1="42" y1="30" x2="158" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4c5563" />
          <stop offset="0.5" stopColor="#272c35" />
          <stop offset="1" stopColor="#14171c" />
        </linearGradient>
        <linearGradient id={body} x1="46" y1="66" x2="154" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3a414d" />
          <stop offset="0.55" stopColor="#20242c" />
          <stop offset="1" stopColor="#101216" />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="0.45" stopColor="#f2c14e" />
          <stop offset="1" stopColor="#9b6a16" />
        </linearGradient>
        <linearGradient id={inGlow} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D8FF3F" stopOpacity="0" />
          <stop offset="0.5" stopColor="#D8FF3F" stopOpacity="0.95" />
          <stop offset="1" stopColor="#D8FF3F" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#D8FF3F" stopOpacity="0.26" />
          <stop offset="1" stopColor="#D8FF3F" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="100" cy="128" rx="88" ry="18" fill={`url(#${glow})`} />

      {/* Ножки */}
      <rect x="58" y="126" width="22" height="10" rx="5" fill="#191c22" stroke="rgba(255,255,255,0.12)" />
      <rect x="120" y="126" width="22" height="10" rx="5" fill="#191c22" stroke="rgba(255,255,255,0.12)" />

      {/* Свечение из открытой крышки */}
      <rect x="54" y="55" width="92" height="13" rx="6" fill="#0a0c0f" />
      <ellipse cx="100" cy="62" rx="42" ry="8" fill={`url(#${inGlow})`} opacity="0.9" />

      {/* Крышка */}
      <g transform="rotate(-7 100 48)">
        <rect x="44" y="27" width="112" height="31" rx="12" fill={`url(#${lid})`} stroke="rgba(255,255,255,0.2)" strokeWidth="1.6" />
        <rect x="44" y="40" width="112" height="5" fill={`url(#${gold})`} opacity="0.92" />
        <rect x="60" y="27" width="9" height="31" fill={`url(#${gold})`} opacity="0.9" />
        <rect x="131" y="27" width="9" height="31" fill={`url(#${gold})`} opacity="0.9" />
        <path d="M62 34 C80 30 120 30 138 34" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="2.2" strokeLinecap="round" />
      </g>

      {/* Корпус */}
      <rect x="46" y="64" width="108" height="64" rx="15" fill={`url(#${body})`} stroke="rgba(255,255,255,0.2)" strokeWidth="1.6" />
      <rect x="46" y="66" width="108" height="10" rx="5" fill={`url(#${gold})`} opacity="0.88" />
      <rect x="62" y="66" width="9" height="62" fill={`url(#${gold})`} opacity="0.88" />
      <rect x="129" y="66" width="9" height="62" fill={`url(#${gold})`} opacity="0.88" />
      <path d="M52 84 C56 82 58 82 60 84" fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="2" strokeLinecap="round" />

      {/* Замок-ромб */}
      <rect x="86" y="70" width="28" height="31" rx="9" fill={`url(#${gold})`} stroke="#fff2c2" strokeOpacity="0.5" strokeWidth="1.2" />
      <path d="M100 76 L108.5 86 L100 96 L91.5 86 Z" fill="#11141a" />
      <circle cx="100" cy="84.5" r="2" fill="#D8FF3F" />
      <path d="M100 86.5v5.5" stroke="#D8FF3F" strokeWidth="2" strokeLinecap="round" />

      {/* Искры */}
      <path d="M164 34 l2.4 6.2 6.2 2.4 -6.2 2.4 -2.4 6.2 -2.4 -6.2 -6.2 -2.4 6.2 -2.4 z" fill="#D8FF3F" />
      <path d="M34 46 l1.5 3.9 3.9 1.5 -3.9 1.5 -1.5 3.9 -1.5 -3.9 -3.9 -1.5 3.9 -1.5 z" fill="#fff7d6" opacity="0.9" />
      <circle cx="170" cy="96" r="2.2" fill="#D8FF3F" opacity="0.8" />
      <circle cx="29" cy="86" r="1.8" fill="#fff" opacity="0.55" />
    </svg>
  )
}

export function GameCrestBadge({ children }: { children: ReactNode }) {
  return <span className="game-crest-badge">{children}</span>
}
