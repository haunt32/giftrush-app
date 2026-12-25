import { chromium } from 'playwright-core'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const OUT = path.join(os.tmpdir(), 'opencode', 'shots')
fs.mkdirSync(OUT, { recursive: true })

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = 'http://127.0.0.1:5173/'

const args = process.argv.slice(2)
const scenario = args[0] ?? 'all'

const browser = await chromium.launch({ executablePath: EDGE, headless: true })
const context = await browser.newContext({
  viewport: { width: 440, height: 904 },
  deviceScaleFactor: 2,
  locale: 'ru-RU',
})
const page = await context.newPage()
const errors = []
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`))

async function shot(name) {
  await page.waitForTimeout(450)
  await page.screenshot({ path: path.join(OUT, `${name}.png`) })
  console.log('shot', name)
}

async function clickNav(label) {
  await page.locator('.nav-item', { hasText: label }).click()
  await page.waitForTimeout(600)
}

async function setQueue(values) {
  await page.evaluate((queue) => {
    if (!window.__origRandom) window.__origRandom = Math.random
    window.__queue = queue
    Math.random = () => (window.__queue && window.__queue.length ? window.__queue.shift() : 0.5)
  }, values)
}

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(900)

if (scenario === 'all' || scenario === 'lobby') {
  await shot('01-home')
  await page.locator('.home-tile--karma').click()
  await page.waitForTimeout(650)
  await shot('01a-karma-guide-1')
  for (let i = 2; i <= 4; i++) {
    await page.getByRole('button', { name: 'Далее' }).click()
    await page.waitForTimeout(350)
    await shot(`01a-karma-guide-${i}`)
  }
  await page.locator('.karma-onboarding').getByRole('button', { name: 'Пропустить' }).click()
  await page.waitForTimeout(450)
  await shot('01b-karma-start')
  // Демо-забег: пара → переброс → фулл-хаус → награда → выбор черепа
  await setQueue([0.2, 0.2, 0.6, 0.8, 0.95])
  await page.locator('.karma-start').getByRole('button', { name: /Начать забег/ }).click()
  await page.waitForTimeout(800)
  await shot('02-karma-play')
  await page.locator('.karma-die').nth(0).click()
  await page.locator('.karma-die').nth(1).click()
  await setQueue([0.2, 0.95, 0.95])
  await page.getByRole('button', { name: /Перебросить/ }).click()
  await page.waitForTimeout(800)
  await shot('03-karma-fullhouse')
  await page.getByRole('button', { name: /Засчитать/ }).click()
  await page.waitForTimeout(600)
  await shot('04-karma-reward')
  await setQueue([0.2, 0.2, 0.4, 0.6, 0.9])
  await page.locator('.skull-offer').first().click()
  await page.waitForTimeout(800)
  await shot('05-karma-stage2')
  await page.getByRole('button', { name: /Вся колода/ }).click()
  await page.waitForTimeout(600)
  await shot('06-karma-deck')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(350)
  await page.evaluate(() => {
    if (window.__origRandom) Math.random = window.__origRandom
  })
}

if (scenario === 'all' || scenario === 'games') {
  await clickNav('Игры')
  await shot('07-games-hub')
  await page.locator('.game-card', { hasText: 'Апгрейд' }).click()
  await page.waitForTimeout(220)
  await shot('07b-upgrade-entering')
  await page.waitForTimeout(850)
  await shot('08-upgrade')
  await page.locator('.upgrade-cta .ui-btn').click()
  await page.waitForTimeout(1200)
  await shot('08b-upgrade-spinning')
  await page.waitForTimeout(2700)
  await shot('08c-upgrade-result')
  await page.locator('.upgrade-top .back-btn').click()
  await page.waitForTimeout(600)
  await page.locator('.game-card', { hasText: 'Дуэль' }).click()
  await page.waitForTimeout(600)
  await shot('08d-duel')
  await page.getByRole('button', { name: /Начать дуэль/ }).click()
  await page.waitForTimeout(600)
  await shot('08e-duel-flipping')
  await page.waitForTimeout(1400)
  await shot('08f-duel-result')
  await page.locator('.back-btn').click()
  await page.waitForTimeout(500)
  await page.locator('.game-card', { hasText: 'Мины' }).click()
  await page.waitForTimeout(600)
  await shot('09-mines-idle')
  await page.getByRole('button', { name: /Начать игру/ }).click()
  await page.waitForTimeout(500)
  await shot('09b-mines-active')
  for (let i = 0; i < 6; i++) {
    const btn = page.locator('.mine-cell:not([disabled])').first()
    if ((await btn.count()) === 0) break
    await btn.click()
    await page.waitForTimeout(350)
    if ((await page.locator('.mine-cell[data-hit="true"]').count()) > 0) break
  }
  await shot('09c-mines-opened')
}

if (scenario === 'all' || scenario === 'cases') {
  await clickNav('Кейсы')
  await shot('10-cases')
  await page.locator('.seg-btn', { hasText: 'Мифический крафт' }).click()
  await page.waitForTimeout(450)
  await shot('10b-craft-empty')
  const craftPicks = ['Jester Hat', 'Jester Hat', 'B-Day Candle']
  for (let i = 0; i < 3; i++) {
    await page.locator('button.craft-slot').first().click()
    await page.waitForTimeout(450)
    await page.locator('.sheet-popup .gift-tile', { hasText: craftPicks[i] }).click()
    await page.waitForTimeout(450)
  }
  await shot('10c-craft-filled')
  await page.locator('.craft-actions .btn-primary').click()
  await page.waitForTimeout(380)
  await shot('10d-craft-melting')
  await page.waitForTimeout(950)
  await shot('10e-craft-reveal')
  await page.locator('.craft-actions .btn-primary').click()
  await page.waitForTimeout(450)
  await page.locator('.seg-btn', { hasText: 'Кейсы' }).first().click()
  await page.waitForTimeout(400)
  await page.locator('.case-tile', { hasText: 'Старт' }).click()
  await page.waitForTimeout(500)
  await shot('11-case-detail')
  await page.getByRole('button', { name: /Открыть кейс/ }).click()
  await page.waitForTimeout(1600)
  await shot('11b-case-spinning')
  await page.waitForTimeout(3500)
  await shot('11c-case-result')
  await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 640))
  await shot('11d-case-chances')
  await page.locator('.section-link', { hasText: 'Всё содержимое' }).click()
  await page.waitForTimeout(700)
  await shot('11e-case-contents')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
}

if (scenario === 'all' || scenario === 'upgrade') {
  await clickNav('Игры')
  await page.locator('.game-card', { hasText: 'Апгрейд' }).click()
  await page.waitForTimeout(1000)
  await shot('12-upgrade')
  await page.locator('.upgrade-cta .ui-btn').click()
  await page.waitForTimeout(1200)
  await shot('12b-upgrade-spinning')
  await page.waitForTimeout(2700)
  await shot('12c-upgrade-result')
}

if (scenario === 'all' || scenario === 'profile') {
  await clickNav('Профиль')
  await page.waitForSelector('.shader-card', { timeout: 30000 })
  await page.waitForTimeout(1400)
  await shot('13-profile')
  const cardBox = await page.locator('.shader-card').boundingBox()
  if (cardBox) {
    await page.mouse.move(cardBox.x + cardBox.width / 2, cardBox.y + cardBox.height / 2)
    await page.waitForTimeout(1300)
    await shot('13a-profile-back')
    await page.mouse.move(8, 8)
    await page.waitForTimeout(1100)
  }
  await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 520))
  await shot('13b-profile-studio')
  await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 1260))
  await shot('13c-profile-upgrade')
  await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 2200))
  await shot('13d-profile-stats')
  await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 0))
  await page.getByRole('button', { name: /Поделиться карточкой/ }).click()
  await page.waitForTimeout(1800)
  await shot('14-share-sheet')
  const img = page.locator('.share-frame img')
  if (await img.count()) {
    const src = await img.getAttribute('src')
    if (src?.startsWith('blob:')) {
      const dataUrl = await page.evaluate(async (url) => {
        const res = await fetch(url)
        const blob = await res.blob()
        return await new Promise((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.readAsDataURL(blob)
        })
      }, src)
      fs.writeFileSync(path.join(OUT, 'share-card.png'), Buffer.from(String(dataUrl).split(',')[1], 'base64'))
      console.log('saved share-card.png')
    }
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
}

if (scenario === 'all' || scenario === 'legend') {
  await clickNav('Кейсы')
  await page.locator('.case-tile', { hasText: 'Легенда' }).click()
  await page.waitForTimeout(600)
  await shot('15-legend-detail')
  await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 640))
  await shot('15b-legend-chances')
  await page.locator('.section-link', { hasText: 'Всё содержимое' }).click()
  await page.waitForTimeout(700)
  await shot('15c-legend-contents')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
}

console.log('errors:', JSON.stringify(errors, null, 2))
await browser.close()
