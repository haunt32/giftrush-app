import { GIFT_IMAGE, type Gift, type Rarity } from '@/data/catalog'
import type { ProfileAccent, ProfileBackground } from '@/data/profileThemes'
import { cardLast4, fmt, fmtShort } from './format'

export interface ShareCardFeatured {
  gift: Gift
  level: number
  count: number
}

export interface ShareCardData {
  name: string
  handle: string
  balance: number
  points: number
  rankCoins: number
  rankPoints: number
  totalGifts: number
  collectionValue: number
  incomeRate: number
  featured: ShareCardFeatured[]
  background: ProfileBackground
  accent: ProfileAccent
  /** Дизайн 3D-карты (0..8) — задаёт рисунок бликов на шаринговой карточке. */
  designIndex: number
}

const W = 1080
const H = 1350

const RARITY_COLORS: Record<Rarity, string> = {
  common: '#A9B0BF',
  rare: '#62A9F5',
  epic: '#B384F2',
  legendary: '#E8B45A',
  mythic: '#F2637A',
}

type Family = 'display' | 'body'
const FAMILIES: Record<Family, string> = {
  display: '"Unbounded Variable", "Inter Variable", ui-sans-serif, sans-serif',
  body: '"Inter Variable", ui-sans-serif, sans-serif',
}

function font(weight: number, size: number, family: Family = 'body'): string {
  return `${weight} ${size}px ${FAMILIES[family]}`
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function drawGemLogo(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, inner: string) {
  ctx.save()
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2
    const x = cx + Math.cos(angle) * r
    const y = cy + Math.sin(angle) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  // Внутренний ромб
  ctx.beginPath()
  ctx.moveTo(cx, cy - r * 0.56)
  ctx.lineTo(cx + r * 0.42, cy)
  ctx.lineTo(cx, cy + r * 0.56)
  ctx.lineTo(cx - r * 0.42, cy)
  ctx.closePath()
  ctx.fillStyle = inner
  ctx.fill()
  ctx.restore()
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function fitGift(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  box: number,
) {
  const ratio = Math.min(box / img.naturalWidth, box / img.naturalHeight)
  const w = img.naturalWidth * ratio
  const h = img.naturalHeight * ratio
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h)
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let result = text
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1)
  }
  return `${result.trimEnd()}…`
}

function setTracking(ctx: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`
}

function drawSticker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  img: HTMLImageElement | null,
  count: number,
) {
  // мягкая подложка-тень под наклейкой
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx + 2, cy + 8, r + 2, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
  ctx.fill()

  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = '#FBFBF8'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 4
  ctx.stroke()

  if (img) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2)
    ctx.clip()
    fitGift(ctx, img, cx, cy, r * 1.5)
    ctx.restore()
  }

  if (count > 1) {
    const text = `×${count}`
    ctx.font = font(700, 17, 'body')
    const w = ctx.measureText(text).width + 20
    roundRect(ctx, cx + r - w + 6, cy + r - 26, w, 28, 14)
    ctx.fillStyle = '#0B0C0E'
    ctx.fill()
    ctx.fillStyle = '#F5F5F2'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, cx + r - w / 2 + 6, cy + r - 12)
    ctx.textBaseline = 'alphabetic'
  }
  ctx.restore()
}

/**
 * Настроение выбранного шейдера на canvas: у каждого из девяти дизайнов
 * карты свой рисунок бликов, чтобы PNG в чате совпадал с картой в профиле.
 */
function paintDesignGlow(
  ctx: CanvasRenderingContext2D,
  cx0: number,
  cy0: number,
  cw: number,
  ch: number,
  designIndex: number,
  bg: ProfileBackground,
  accent: ProfileAccent,
) {
  const blob = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    alpha: number,
    angle = 0,
  ) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(1, ry / rx)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = alpha
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const mode = ((designIndex % 9) + 9) % 9
  ctx.save()
  if (mode === 0) {
    // Шёлк — мягкие диагональные волны
    blob(cx0 + 730, cy0 + 130, 400, 150, accent.color, 0.42, -0.35)
    blob(cx0 + 250, cy0 + 520, 440, 150, bg.from, 0.6, -0.35)
    blob(cx0 + 520, cy0 + 310, 320, 110, '#ffffff', 0.16, -0.35)
  } else if (mode === 1) {
    // Аврора — вертикальные ленты света
    blob(cx0 + 430, cy0 + 190, 180, 430, accent.color, 0.44, 0.35)
    blob(cx0 + 730, cy0 + 360, 150, 390, bg.from, 0.62, -0.3)
    blob(cx0 + 870, cy0 + 160, 110, 300, '#ffffff', 0.15, 0.22)
  } else if (mode === 2) {
    // Призма — радужные клинья
    for (let i = 0; i < 4; i++) {
      blob(
        cx0 + 620 + i * 74,
        cy0 + 210 + i * 66,
        320,
        86,
        i % 2 ? '#ffffff' : accent.color,
        0.22,
        -0.5 + i * 0.17,
      )
    }
  } else if (mode === 3) {
    // Круги — концентрические кольца
    blob(cx0 + 760, cy0 + 250, 180, 180, accent.color, 0.3)
    ctx.lineWidth = 24
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.arc(cx0 + 780, cy0 + 250, 70 + i * 62, 0, Math.PI * 2)
      ctx.strokeStyle = i % 2 ? bg.from : '#ffffff'
      ctx.globalAlpha = i % 2 ? 0.42 : 0.16
      ctx.stroke()
    }
  } else if (mode === 4) {
    // Сетка — перспективные линии
    blob(cx0 + 780, cy0 + 120, 320, 200, accent.color, 0.24)
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.lineWidth = 2
    for (let i = 0; i < 9; i++) {
      ctx.beginPath()
      ctx.moveTo(cx0 + 520 + i * 56, cy0)
      ctx.lineTo(cx0 + 430 + i * 78, cy0 + ch)
      ctx.stroke()
    }
    for (let i = 0; i < 6; i++) {
      const y = cy0 + 70 + i * i * 15
      ctx.beginPath()
      ctx.moveTo(cx0 + 380, y)
      ctx.lineTo(cx0 + cw, y)
      ctx.stroke()
    }
  } else if (mode === 5) {
    // Туманность — цветные облака
    blob(cx0 + 760, cy0 + 180, 340, 260, accent.color, 0.42)
    blob(cx0 + 890, cy0 + 470, 310, 250, bg.from, 0.78)
    blob(cx0 + 520, cy0 + 420, 250, 210, '#ffffff', 0.13)
  } else if (mode === 6) {
    // Ленты — длинные диагональные полосы
    for (let i = 0; i < 3; i++) {
      blob(
        cx0 + 900 - i * 140,
        cy0 + 70 + i * 160,
        500,
        56,
        i === 1 ? '#ffffff' : accent.color,
        0.3,
        -0.55,
      )
    }
  } else if (mode === 7) {
    // Вихрь — спиральные мазки
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2
      blob(
        cx0 + 770 + Math.cos(angle) * 96,
        cy0 + 280 + Math.sin(angle) * 80,
        270,
        66,
        i % 2 ? accent.color : '#ffffff',
        0.26,
        angle + 0.6,
      )
    }
  } else {
    // Витражи — цветные грани
    const panes: [number, number, number, string, number][] = [
      [cx0 + 640, cy0 + 20, 210, accent.color, 0.36],
      [cx0 + 960, cy0 + 210, 230, bg.from, 0.82],
      [cx0 + 760, cy0 + 430, 250, accent.color, 0.26],
      [cx0 + 960, cy0 + 580, 190, '#ffffff', 0.15],
    ]
    for (const [x, y, r, color, alpha] of panes) blob(x, y, r, r * 0.82, color, alpha, 0.4)
    ctx.strokeStyle = 'rgba(0,0,0,0.32)'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(cx0 + 560, cy0)
    ctx.lineTo(cx0 + cw, cy0 + 330)
    ctx.moveTo(cx0 + 600, cy0 + ch)
    ctx.lineTo(cx0 + cw, cy0 + 120)
    ctx.stroke()
  }
  ctx.restore()
}

export async function renderShareCard(data: ShareCardData): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load(font(700, 64, 'display')),
      document.fonts.load(font(600, 64, 'display')),
      document.fonts.load(font(500, 64, 'display')),
      document.fonts.load(font(500, 28, 'body')),
      document.fonts.load(font(600, 28, 'body')),
      document.fonts.load(font(700, 28, 'body')),
    ])
    await document.fonts.ready
  } catch {
    /* шрифты могут быть недоступны — рисуем системными */
  }

  const featured = data.featured.slice(0, 3)
  const images = await Promise.all(featured.map((item) => loadImage(GIFT_IMAGE(item.gift.id))))

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')

  const bg = data.background
  const accent = data.accent
  const ink = bg.ink
  const muted = '#8F9398'

  /* ---------- Фон и рамка ---------- */
  ctx.fillStyle = '#070809'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 2
  roundRect(ctx, 36, 36, W - 72, H - 72, 34)
  ctx.stroke()
  ctx.restore()

  /* ---------- Шапка ---------- */
  ctx.save()
  roundRect(ctx, 60, 58, 64, 64, 18)
  ctx.fillStyle = accent.color
  ctx.fill()
  ctx.fillStyle = accent.ink
  ctx.font = font(700, 22, 'display')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('GR', 92, 91)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = font(700, 34, 'display')
  ctx.fillStyle = ink
  ctx.fillText('GIFT', 140, 102)
  const gw = ctx.measureText('GIFT ').width
  ctx.fillStyle = accent.color
  ctx.fillText('RUSH', 140 + gw, 102)

  ctx.textAlign = 'right'
  ctx.font = font(600, 16, 'body')
  setTracking(ctx, 3)
  ctx.fillStyle = muted
  ctx.fillText('КАРТОЧКА КЛУБА', W - 60, 94)
  setTracking(ctx, 0)
  ctx.restore()

  /* ---------- Карта в духе Gram Wallet ---------- */
  const cx0 = 60
  const cy0 = 158
  const cw = 960
  const ch = 590
  const cr = 52

  ctx.save()
  roundRect(ctx, cx0, cy0, cw, ch, cr)
  ctx.clip()

  const grad = ctx.createLinearGradient(cx0, cy0, cx0 + cw, cy0 + ch)
  grad.addColorStop(0, bg.from)
  grad.addColorStop(1, bg.to)
  ctx.fillStyle = grad
  ctx.fillRect(cx0, cy0, cw, ch)

  // Блики выбранного дизайна 3D-карты
  paintDesignGlow(ctx, cx0, cy0, cw, ch, data.designIndex, bg, accent)

  // Мягкий блик и диагональный паттерн карты
  const soft = ctx.createRadialGradient(cx0 + 140, cy0 + 20, 0, cx0 + 140, cy0 + 20, 620)
  soft.addColorStop(0, 'rgba(255,255,255,0.16)')
  soft.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = soft
  ctx.fillRect(cx0, cy0, cw, ch)

  ctx.strokeStyle = 'rgba(255,255,255,0.055)'
  ctx.lineWidth = 2
  for (let i = -ch; i < cw + ch; i += 46) {
    ctx.beginPath()
    ctx.moveTo(cx0 + i, cy0 + ch)
    ctx.lineTo(cx0 + i + ch, cy0)
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 2
  roundRect(ctx, cx0, cy0, cw, ch, cr)
  ctx.stroke()

  // Логотип и название карты
  drawGemLogo(ctx, 108, 216, 21, bg.to)
  ctx.fillStyle = ink
  ctx.font = font(700, 19, 'body')
  setTracking(ctx, 3)
  ctx.textBaseline = 'middle'
  ctx.fillText('GIFT WALLET', 142, 218)
  setTracking(ctx, 0)

  // Бесконтактный значок
  ctx.strokeStyle = 'rgba(255,255,255,0.78)'
  ctx.lineWidth = 3.5
  ctx.lineCap = 'round'
  for (const r of [9, 16, 23]) {
    ctx.beginPath()
    ctx.arc(916, 216, r, -0.62, 0.62)
    ctx.stroke()
  }

  // Баланс
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = font(600, 15, 'body')
  setTracking(ctx, 3)
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.fillText('БАЛАНС', 104, 304)
  setTracking(ctx, 0)

  const balanceText = fmt(data.balance)
  let balanceSize = 82
  ctx.font = font(700, balanceSize, 'display')
  const maxBalanceW = 560
  while (balanceSize > 48 && ctx.measureText(balanceText).width > maxBalanceW) {
    balanceSize -= 3
    ctx.font = font(700, balanceSize, 'display')
  }
  ctx.fillStyle = ink
  ctx.fillText(balanceText, 100, 400)

  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.font = font(500, 22, 'body')
  ctx.fillText('монет', 104, 440)

  // Ник и доход
  ctx.fillStyle = 'rgba(255,255,255,0.88)'
  ctx.font = font(600, 22, 'body')
  ctx.fillText(data.handle, 104, 480)
  const handleW = ctx.measureText(data.handle).width
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.font = font(500, 22, 'body')
  ctx.fillText(`· +${fmtShort(data.incomeRate)} / ч`, 104 + handleW + 10, 480)

  // Плашки рейтинга
  const pills = [`#${data.rankCoins} по монетам`, `#${data.rankPoints} по очкам`]
  let pillX = 104
  const pillY = 506
  ctx.font = font(600, 19, 'body')
  for (const text of pills) {
    const tw = ctx.measureText(text).width
    const pw = tw + 34
    roundRect(ctx, pillX, pillY, pw, 42, 21)
    ctx.fillStyle = 'rgba(0,0,0,0.22)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.24)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = ink
    ctx.textBaseline = 'middle'
    ctx.fillText(text, pillX + 17, pillY + 22)
    ctx.textBaseline = 'alphabetic'
    pillX += pw + 10
  }

  // Наклейки-подарки (круглые белые стикеры)
  const stickerPos: [number, number, number][] = [
    [836, 292, 82],
    [694, 452, 70],
    [882, 520, 60],
  ]
  featured.forEach((item, index) => {
    const [x, y, r] = stickerPos[index]
    drawSticker(ctx, x, y, r, images[index], item.count)
  })
  if (featured.length === 0) {
    ctx.save()
    ctx.setLineDash([10, 8])
    ctx.beginPath()
    ctx.arc(830, 360, 70, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.restore()
  }

  // Номер карты и подпись
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.font = font(600, 20, 'body')
  setTracking(ctx, 2)
  const number = `•••• ${cardLast4(data.handle)}`
  ctx.fillText(number, 104, 696)
  ctx.textAlign = 'right'
  ctx.font = font(500, 18, 'body')
  setTracking(ctx, 1)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillText('Telegram · GIFT RUSH', cx0 + cw - 42, 696)
  setTracking(ctx, 0)
  ctx.textAlign = 'left'
  ctx.restore()

  /* ---------- Три мини-показателя ---------- */
  const statY = 784
  const statGap = 16
  const statW = (cw - statGap * 2) / 3
  const statH = 108
  const miniStats: { label: string; value: string; color?: string }[] = [
    { label: 'ПОДАРКОВ', value: String(data.totalGifts) },
    { label: 'КОЛЛЕКЦИЯ', value: fmtShort(data.collectionValue) },
    { label: 'ДОХОД В ЧАС', value: `+${fmtShort(data.incomeRate)}`, color: '#F2C14E' },
  ]
  miniStats.forEach((item, index) => {
    const x = cx0 + index * (statW + statGap)
    ctx.save()
    roundRect(ctx, x, statY, statW, statH, 22)
    ctx.fillStyle = '#111214'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = font(600, 14, 'body')
    setTracking(ctx, 2)
    ctx.fillStyle = muted
    ctx.fillText(item.label, x + 24, statY + 36)
    setTracking(ctx, 0)
    ctx.font = font(600, 29, 'display')
    ctx.fillStyle = item.color ?? ink
    ctx.fillText(truncate(ctx, item.value, statW - 44), x + 24, statY + 82)
    ctx.restore()
  })

  /* ---------- Витрина коллекции ---------- */
  ctx.save()
  ctx.textAlign = 'left'
  ctx.font = font(600, 14, 'body')
  setTracking(ctx, 2)
  ctx.fillStyle = muted
  ctx.fillText('ВИТРИНА КОЛЛЕКЦИИ', 62, 942)
  ctx.textAlign = 'right'
  ctx.fillText('ДО 3 СТИКЕРОВ', W - 62, 942)
  setTracking(ctx, 0)
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(60, 962)
  ctx.lineTo(W - 60, 962)
  ctx.stroke()
  ctx.restore()

  const giftsY = 984
  const giftH = 236
  const giftGap = 16
  const giftW = (cw - giftGap * 2) / 3

  if (featured.length === 0) {
    ctx.save()
    ctx.setLineDash([10, 8])
    roundRect(ctx, cx0, giftsY, cw, 150, 26)
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.setLineDash([])
    ctx.textAlign = 'center'
    ctx.fillStyle = ink
    ctx.font = font(600, 26, 'display')
    ctx.fillText('Витрина пока пуста', W / 2, giftsY + 70)
    ctx.fillStyle = muted
    ctx.font = font(500, 21, 'body')
    ctx.fillText('Добавьте подарки на карту в профиле', W / 2, giftsY + 106)
    ctx.restore()
  } else {
    for (let index = 0; index < 3; index++) {
      const x = cx0 + index * (giftW + giftGap)
      const cx = x + giftW / 2
      const item = featured[index]
      ctx.save()
      if (!item) {
        ctx.setLineDash([10, 8])
        roundRect(ctx, x, giftsY, giftW, giftH, 24)
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.setLineDash([])
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = muted
        ctx.font = font(500, 19, 'body')
        ctx.fillText('Свободный слот', cx, giftsY + giftH / 2)
        ctx.restore()
        continue
      }

      const rarity = RARITY_COLORS[item.gift.rarity]
      roundRect(ctx, x, giftsY, giftW, giftH, 24)
      ctx.fillStyle = '#111214'
      ctx.fill()
      ctx.strokeStyle = rarity
      ctx.globalAlpha = 0.55
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.globalAlpha = 1

      if (item.level > 1) {
        const text = `Ур. ${item.level}`
        ctx.font = font(600, 14, 'body')
        const w = ctx.measureText(text).width + 22
        roundRect(ctx, x + 14, giftsY + 14, w, 28, 14)
        ctx.fillStyle = '#0B0C0E'
        ctx.fill()
        ctx.fillStyle = '#F5F5F2'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(text, x + 14 + w / 2, giftsY + 29)
      }

      const img = images[index]
      if (img) fitGift(ctx, img, cx, giftsY + 84, 108)

      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      ctx.font = font(600, 19, 'body')
      ctx.fillStyle = ink
      ctx.fillText(truncate(ctx, item.gift.name, giftW - 32), cx, giftsY + 176)

      ctx.font = font(500, 16, 'body')
      ctx.fillStyle = muted
      ctx.fillText(`×${item.count} · ${fmt(item.gift.value)}`, cx, giftsY + 204)

      // Ценность с мини-монетой
      ctx.restore()
    }
  }

  /* ---------- Футер ---------- */
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(60, 1258)
  ctx.lineTo(W - 60, 1258)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = font(600, 18, 'display')
  ctx.fillStyle = ink
  ctx.fillText('GIFT RUSH', 60, 1298)
  const brandW = ctx.measureText('GIFT RUSH').width
  ctx.font = font(500, 17, 'body')
  ctx.fillStyle = muted
  ctx.fillText('· Telegram Mini App', 60 + brandW + 8, 1298)

  ctx.textAlign = 'right'
  ctx.fillText('демо-прототип · монеты без вывода', W - 60, 1298)
  ctx.restore()

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Не удалось собрать карточку'))
    }, 'image/png')
  })
}
