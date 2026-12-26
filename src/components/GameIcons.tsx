import type { SVGProps } from 'react'

type GameIconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
  size?: number
}

/**
 * Авторская иконка кейсов: сундук с ромбом-замком и искрой над крышкой.
 * Наследует цвет через currentColor, поэтому одинаково работает в покое и в glass-пузыре.
 */
export function CasesIcon({ size = 22, ...props }: GameIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M12 1.7l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5.5-1.2Z" fill="currentColor" stroke="none" />
      <path d="M4.7 9.4 6.4 5.8c.3-.6.9-1 1.5-1h8.2c.6 0 1.2.4 1.5 1l1.7 3.6" />
      <rect x="3.4" y="9.4" width="17.2" height="10.3" rx="2.3" />
      <path d="M3.4 13.1h17.2" />
      <path d="M12 11.2 13.65 13 12 14.8 10.35 13 12 11.2Z" fill="currentColor" stroke="none" />
      <path d="M8.3 17h1.2M14.5 17h1.2" strokeWidth={1.5} />
    </svg>
  )
}

/**
 * Иконка Dice of Karma: черепок с рожками на скрещённых костях.
 * Тот же персонаж, что и в «Прыжке Кальмы», и в крупной иконке на главной.
 */
export function KarmaSkullIcon({ size = 22, ...props }: GameIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M4.8 17.6 19 6.6M19.2 17.6 5 6.6" strokeWidth={1.9} />
      <circle cx="4.8" cy="17.6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="19.2" cy="17.6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="19" cy="6.6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="5" cy="6.6" r="1.2" fill="currentColor" stroke="none" />
      <path d="M8.6 11.6c-.7-.9-.8-2.3-.9-3.9.9.4 1.7 1 2.2 1.7" strokeWidth={1.5} />
      <path d="M15.4 11.6c.7-.9.8-2.3.9-3.9-.9.4-1.7 1-2.2 1.7" strokeWidth={1.5} />
      <path d="M12 5.7c-3.3 0-5.7 2.4-5.7 5.5 0 1.9 1 3.3 2.4 4.1v2.1c0 .6.5 1.1 1.1 1.1h4.4c.6 0 1.1-.5 1.1-1.1v-2.1c1.4-.8 2.4-2.2 2.4-4.1 0-3.1-2.4-5.5-5.7-5.5Z" />
      <circle cx="9.6" cy="11.4" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="14.4" cy="11.4" r="1.35" fill="currentColor" stroke="none" />
      <path d="M12 13.1v1.4M10.1 16.2h3.8" strokeWidth={1.3} />
    </svg>
  )
}
