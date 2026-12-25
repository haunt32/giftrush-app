import { chromium } from 'playwright-core'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const OUT = path.join(os.tmpdir(), 'opencode', 'shots')
fs.mkdirSync(OUT, { recursive: true })
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = 'http://127.0.0.1:5173/'
const browser = await chromium.launch({ executablePath: EDGE, headless: true })

async function open(viewport) {
  const context = await browser.newContext({ viewport, locale: 'ru-RU', deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  return { context, page, errors }
}

// Desktop
{
  const { context, page, errors } = await open({ width: 1440, height: 900 })
  await page.screenshot({ path: path.join(OUT, 'r-desktop-home.png') })
  const metrics = await page.evaluate(() => {
    const phone = document.querySelector('.phone').getBoundingClientRect()
    return {
      phone: {
        x: Math.round(phone.x),
        y: Math.round(phone.y),
        w: Math.round(phone.width),
        h: Math.round(phone.height),
      },
      docW: document.documentElement.scrollWidth,
      winW: window.innerWidth,
    }
  })
  console.log('desktop', metrics, 'errors', errors)
  await context.close()
}

// Narrow phone 360x740
{
  const { context, page, errors } = await open({ width: 360, height: 740 })
  const overflow = async (label) => {
    const res = await page.evaluate(() => {
      const bad = []
      for (const el of document.querySelectorAll('.phone-scroll *')) {
        const r = el.getBoundingClientRect()
        if (r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1)) {
          const style = getComputedStyle(el)
          let clipped = false
          let p = el.parentElement
          while (p) {
            const s = getComputedStyle(p)
            if (s.overflowX === 'hidden' || s.overflowX === 'clip' || s.overflowX === 'auto') {
              clipped = true
              break
            }
            p = p.parentElement
          }
          if (!clipped && style.position !== 'fixed') {
            bad.push(
              `${el.tagName}.${String(el.className).slice(0, 40)}@${Math.round(r.left)}..${Math.round(r.right)}`,
            )
          }
        }
      }
      return {
        docW: document.documentElement.scrollWidth,
        scrollW: document.querySelector('.phone-scroll').scrollWidth,
        clientW: document.querySelector('.phone-scroll').clientWidth,
        bad: bad.slice(0, 6),
      }
    })
    console.log('narrow', label, res)
  }
  await page.screenshot({ path: path.join(OUT, 'r-360-home.png') })
  await overflow('home')

  await page.locator('.nav-item', { hasText: 'Dice' }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(OUT, 'r-360-karma-guide-1.png') })
  await overflow('karma-guide-1')
  for (let i = 2; i <= 4; i++) {
    await page.getByRole('button', { name: 'Далее' }).click()
    await page.waitForTimeout(320)
    await page.screenshot({ path: path.join(OUT, `r-360-karma-guide-${i}.png`) })
    await overflow(`karma-guide-${i}`)
  }
  await page.locator('.karma-onboarding').getByRole('button', { name: 'Пропустить' }).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(OUT, 'r-360-karma-start.png') })
  await overflow('karma-start')
  await page.evaluate(() => {
    window.__q = [0.2, 0.2, 0.6, 0.8, 0.95]
    Math.random = () => (window.__q.length ? window.__q.shift() : 0.5)
  })
  await page.locator('.karma-start').getByRole('button', { name: /Начать забег/ }).click()
  await page.waitForTimeout(800)
  await page.screenshot({ path: path.join(OUT, 'r-360-karma-play.png') })
  await overflow('karma-play')

  await page.locator('.nav-item', { hasText: 'Кейсы' }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(OUT, 'r-360-cases.png') })
  await overflow('cases')
  await page.locator('.seg-btn', { hasText: 'Мифический крафт' }).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(OUT, 'r-360-craft.png') })
  await overflow('craft')
  await page.locator('.seg-btn', { hasText: 'Кейсы' }).first().click()
  await page.waitForTimeout(300)
  await page.locator('.case-tile', { hasText: 'Старт' }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(OUT, 'r-360-case-detail.png') })
  await overflow('case-detail')

  await page.locator('.nav-item', { hasText: 'Игры' }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(OUT, 'r-360-games.png') })
  await overflow('games')
  await page.locator('.game-card', { hasText: 'Апгрейд' }).click()
  await page.waitForTimeout(1100)
  await page.screenshot({ path: path.join(OUT, 'r-360-upgrade.png') })
  await overflow('upgrade')
  await page.locator('.upgrade-top .back-btn').click()
  await page.waitForTimeout(550)
  await page.locator('.game-card', { hasText: 'Мины' }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(OUT, 'r-360-mines.png') })
  await overflow('mines')

  await page.locator('.nav-item', { hasText: 'Профиль' }).click()
  await page.waitForSelector('.shader-card', { timeout: 30000 })
  await page.waitForTimeout(1100)
  await page.screenshot({ path: path.join(OUT, 'r-360-profile.png') })
  await overflow('profile')
  await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 700))
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(OUT, 'r-360-profile-studio.png') })
  await overflow('profile-studio')
  console.log('narrow errors', errors)
  await context.close()
}

await browser.close()
