export interface BotPlayer {
  id: string
  name: string
  balance: number
  points: number
  avatar: number
}

export type LeaderMetric = 'coins' | 'points'

/** Демо-соперники рейтинга; место пользователя считается динамически по выбранной метрике. */
export const BOTS: BotPlayer[] = [
  { id: 'b01', name: 'Артём', balance: 1_240_500, points: 9_840, avatar: 0 },
  { id: 'b02', name: 'Kira', balance: 486_300, points: 7_420, avatar: 1 },
  { id: 'b03', name: 'Максим', balance: 312_800, points: 5_180, avatar: 2 },
  { id: 'b04', name: 'Соня', balance: 178_400, points: 3_960, avatar: 3 },
  { id: 'b05', name: 'Лев', balance: 96_300, points: 2_740, avatar: 4 },
  { id: 'b06', name: 'Даша', balance: 74_100, points: 1_920, avatar: 5 },
  { id: 'b07', name: 'Тимур', balance: 51_200, points: 1_340, avatar: 6 },
  { id: 'b08', name: 'Мила', balance: 38_900, points: 980, avatar: 7 },
  { id: 'b09', name: 'Гоша', balance: 27_400, points: 760, avatar: 1 },
  { id: 'b10', name: 'Аня', balance: 21_600, points: 640, avatar: 2 },
  { id: 'b11', name: 'Кирилл', balance: 18_200, points: 560, avatar: 3 },
  { id: 'b12', name: 'Егор', balance: 15_900, points: 430, avatar: 4 },
  { id: 'b13', name: 'Настя', balance: 13_400, points: 350, avatar: 5 },
  { id: 'b14', name: 'Влад', balance: 10_200, points: 280, avatar: 6 },
  { id: 'b15', name: 'Полина', balance: 8_700, points: 210, avatar: 7 },
  { id: 'b16', name: 'Стас', balance: 6_900, points: 160, avatar: 0 },
  { id: 'b17', name: 'Юля', balance: 5_400, points: 110, avatar: 1 },
  { id: 'b18', name: 'Дима', balance: 3_800, points: 70, avatar: 2 },
  { id: 'b19', name: 'Vika', balance: 2_100, points: 30, avatar: 3 },
]

export interface RankedPlayer {
  id: string
  name: string
  value: number
  avatar: number
  me: boolean
}

/** Единый рейтинг для лидерборда и превью на главной. */
export function rankPlayers(
  metric: LeaderMetric,
  me: { balance: number; points: number },
): RankedPlayer[] {
  return [
    ...BOTS.map((bot) => ({
      id: bot.id,
      name: bot.name,
      value: metric === 'coins' ? bot.balance : bot.points,
      avatar: bot.avatar,
      me: false,
    })),
    {
      id: 'me',
      name: 'Вы',
      value: metric === 'coins' ? me.balance : me.points,
      avatar: CURRENT_USER.avatar,
      me: true,
    },
  ].sort((a, b) => b.value - a.value)
}

export function myRank(metric: LeaderMetric, me: { balance: number; points: number }): number {
  return rankPlayers(metric, me).findIndex((row) => row.me) + 1
}

/** Градиенты аватаров (без внешних картинок). */
export const AVATAR_GRADIENTS = [
  'linear-gradient(140deg, #ff4a62, #8e1230)',
  'linear-gradient(140deg, #58abff, #1c3f86)',
  'linear-gradient(140deg, #ffb224, #8a4b09)',
  'linear-gradient(140deg, #b77dff, #45258f)',
  'linear-gradient(140deg, #2ecc8f, #0d5a44)',
  'linear-gradient(140deg, #ff7a59, #8b2c1b)',
  'linear-gradient(140deg, #38bdf8, #15506e)',
  'linear-gradient(140deg, #f472b6, #7e2356)',
]

export interface LiveDrop {
  user: string
  giftId: string
}

export const LIVE_DROPS: LiveDrop[] = [
  { user: 'Костя', giftId: 'scared_cat' },
  { user: 'Аня', giftId: 'heart_locket' },
  { user: 'Лев', giftId: 'toy_bear' },
  { user: 'Мила', giftId: 'crystal_ball' },
  { user: 'Тимур', giftId: 'durovs_cap' },
  { user: 'Соня', giftId: 'eternal_rose' },
  { user: 'Гоша', giftId: 'loot_bag' },
  { user: 'Даша', giftId: 'plush_pepe' },
]

export interface Rival {
  name: string
  avatar: number
}

export const RIVALS: Rival[] = [
  { name: 'Максим', avatar: 2 },
  { name: 'Кира', avatar: 1 },
  { name: 'Артём', avatar: 0 },
  { name: 'Соня', avatar: 3 },
  { name: 'Лев', avatar: 4 },
  { name: 'Даша', avatar: 5 },
  { name: 'Тимур', avatar: 6 },
  { name: 'Мила', avatar: 7 },
]

export const CURRENT_USER = {
  name: 'Денис',
  handle: '@denisrush',
  avatar: 0,
}
