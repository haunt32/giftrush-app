import { chromium } from 'playwright-core'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const OUT = path.join(os.tmpdir(), 'opencode', 'shots')
fs.mkdirSync(OUT, { recursive: true })
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173/'
const KEY = 'giftrush-demo-v2'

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

const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`)
}

async function wait(ms = 400) {
  await page.waitForTimeout(ms)
}
async function shot(name) {
  await wait(350)
  await page.screenshot({ path: path.join(OUT, `${name}.png`) })
}
async function state() {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY)
}
async function nav(label) {
  await page.locator('.lgd-link', { hasText: label }).click()
  await wait(500)
}
async function setQueue(values) {
  await page.evaluate((queue) => {
    if (!window.__origRandom) window.__origRandom = Math.random
    window.__queue = queue
    Math.random = () => (window.__queue && window.__queue.length ? window.__queue.shift() : 0.5)
  }, values)
}
async function restoreRandom() {
  await page.evaluate(() => {
    if (window.__origRandom) Math.random = window.__origRandom
  })
}
function totalGifts(s) {
  return Object.values(s.inventory).reduce((a, b) => a + b, 0)
}
function countOf(s, id) {
  return Object.entries(s.inventory)
    .filter(([key]) => key.split('@')[0] === id)
    .reduce((acc, [, count]) => acc + count, 0)
}
function fmtRu(value) {
  return Math.round(value)
    .toLocaleString('ru-RU')
    .replace(/\u00A0/g, ' ')
}

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await wait(800)

check(
  'Живой регион тостов смонтирован до первого уведомления',
  (await page.locator('.toast-layer[role="status"]').count()) === 1 &&
    (await page.locator('.toast-layer').innerText()) === '',
)

/* ---------------- 1. Старт: главная = игра, доход в профиле ---------------- */
const s0 = await state()
check(
  'Стартовое состояние: баланс, очки, доход 24 ч и мета Dice of Karma',
  s0.balance === 64450 &&
    s0.points === 520 &&
    s0.pointsEarned === 520 &&
    s0.bankedIncome > 4680 &&
    s0.karma.unlocked.join(',') === 'pilgrim,six,pair' &&
    s0.karma.run === null &&
    s0.karma.bestStage === 0,
  `balance=${s0?.balance} banked=${s0?.bankedIncome?.toFixed?.(1)} skulls=${s0?.karma?.unlocked?.join(',')}`,
)
check(
  'Главная: сбор награды, кнопки «Кейсы» и «Dice of Karma», топ клуба',
  (await page.locator('.home-reward').count()) === 1 &&
    (await page.locator('.home-tile').count()) === 2 &&
    (await page.locator('.home-tile', { hasText: 'Кейсы' }).count()) === 1 &&
    (await page.locator('.home-tile', { hasText: 'Dice of Karma' }).count()) === 1 &&
    (await page.locator('.home-top .rank-row').count()) >= 4,
)
await shot('f-01-home')

// Сбор награды коллекции прямо на главной
const claimBtn = page.locator('.home-reward__btn')
const claimText = await claimBtn.innerText()
await claimBtn.click()
await wait(300)
const s1 = await state()
check(
  'Главная: «Забрать» начисляет награду и опустошает банк',
  s1.balance > s0.balance && s1.bankedIncome < 50,
  `${claimText.replace(/\s+/g, ' ')} → balance=${s1.balance} banked=${s1.bankedIncome.toFixed(1)}`,
)
check('Тост о заборе награды показан', (await page.locator('.toast').count()) > 0)

// Рейтинг с главной
await page.locator('.section-link', { hasText: 'Весь топ' }).click()
await wait(700)
const sheetRows = await page.locator('.sheet-popup .rank-list .rank-row').count()
check(
  'Лист рейтинга: строки, своя строка выделена, переключение на очки',
  sheetRows > 10 && (await page.locator('.sheet-popup .rank-row[data-me="true"]').count()) === 1,
  `rows=${sheetRows}`,
)
await page.locator('.sheet-body .seg-btn', { hasText: 'Очки' }).click()
await wait(350)
check('Рейтинг переключается на очки', (await page.locator('.sheet-popup .rank-row[data-me="true"]').count()) === 1)
await shot('f-02-leaderboard')
await page.keyboard.press('Escape')
await wait(400)
check('Рейтинг закрывается по Escape', (await page.locator('.sheet-popup').count()) === 0)

// Метрика, выбранная на главной, открывает лист рейтинга на той же вкладке.
await page.locator('.home-top .seg-btn', { hasText: 'Очки' }).click()
await wait(250)
await page.locator('.section-link', { hasText: 'Весь топ' }).click()
await wait(600)
const homeMetricSheet = await page.evaluate(() => {
  const popup = document.querySelector('.sheet-popup')
  const pressed = [...(popup?.querySelectorAll('.seg-btn') ?? [])]
    .find((btn) => btn.getAttribute('aria-pressed') === 'true')
    ?.textContent?.trim()
  const titleId = popup?.getAttribute('aria-labelledby')
  return {
    pressed,
    subtitle: popup?.querySelector('.sheet-subtitle')?.textContent?.trim() ?? '',
    title: titleId ? document.getElementById(titleId)?.textContent?.trim() : null,
  }
})
check(
  'Лист рейтинга с главной открывается на выбранной метрике и имеет доступное имя',
  homeMetricSheet.pressed === 'Очки' &&
    homeMetricSheet.subtitle.includes('очков') &&
    homeMetricSheet.title === 'Рейтинг клуба',
  JSON.stringify(homeMetricSheet),
)
await page.keyboard.press('Escape')
await wait(350)

/* ---------------- 2. Dice of Karma: отдельная вкладка из кнопки на главной ---------------- */
await page.locator('.home-tile--karma').click()
await wait(650)
const guide1 = (await page.locator('.karma-onboarding').innerText()).replace(/\s+/g, ' ')
const sGuide = await state()
check(
  'Кнопка «Dice of Karma» на главной открывает вкладку Dice с обучением при первом входе',
  (await page.locator('.karma-onboarding').getAttribute('data-step')) === '1' &&
    guide1.toUpperCase().includes('ШАГ 1 ИЗ 4') &&
    guide1.includes('Восемь кругов') &&
    (await page.locator('.karma-onboarding__dot').count()) === 4 &&
    (await page.locator('.karma-start').count()) === 0 &&
    sGuide.karma.tutorialSeen === false &&
    (await page.locator('.lgd-link[aria-current="page"]').innerText()).toUpperCase().includes('DICE'),
  `step=${await page.locator('.karma-onboarding').getAttribute('data-step')} seen=${sGuide.karma.tutorialSeen}`,
)
await shot('f-03a-karma-guide')
await page.getByRole('button', { name: 'Далее' }).click()
await wait(300)
const guide2 = (await page.locator('.karma-onboarding').innerText()).replace(/\s+/g, ' ')
await page.getByRole('button', { name: 'Далее' }).click()
await wait(300)
const guide3 = (await page.locator('.karma-onboarding').innerText()).replace(/\s+/g, ' ')
await page.getByRole('button', { name: 'Далее' }).click()
await wait(300)
const guide4 = (await page.locator('.karma-onboarding').innerText()).replace(/\s+/g, ' ')
check(
  'Обучение Dice of Karma: 4 шага — цель, кубики, комбинации, черепа и награда',
  guide2.toUpperCase().includes('ШАГ 2 ИЗ 4') &&
    guide2.includes('Оставляйте лучшее') &&
    guide2.includes('3 руки и 2 переброса') &&
    guide3.toUpperCase().includes('ШАГ 3 ИЗ 4') &&
    guide3.includes('Фишки × множитель') &&
    guide3.includes('Фулл-хаус') &&
    guide4.toUpperCase().includes('ШАГ 4 ИЗ 4') &&
    guide4.includes('Выбирайте череп') &&
    guide4.includes('75–250 монет') &&
    guide4.includes('+500 и +20 за побег') &&
    (await page.locator('.karma-onboarding .ui-btn--default').innerText()).includes('Начать забег'),
  `steps: ${[guide2, guide3, guide4].map((t) => t.slice(0, 28)).join(' | ')}`,
)
await shot('f-03b-karma-guide-last')
await page.locator('.karma-onboarding').getByRole('button', { name: 'Пропустить' }).click()
await wait(400)
const afterSkip = await state()
check(
  '«Пропустить» в обучении открывает экран старта и запоминает флаг',
  (await page.locator('.karma-start').count()) === 1 &&
    (await page.locator('.karma-onboarding').count()) === 0 &&
    afterSkip.karma.tutorialSeen === true &&
    (await page.locator('.karma-title').count()) === 1,
)
await page.getByRole('button', { name: /^Как играть/ }).click()
await wait(350)
const reopenStep = await page.locator('.karma-onboarding').getAttribute('data-step')
await page.locator('.karma-onboarding').getByRole('button', { name: 'Пропустить' }).click()
await wait(350)
check(
  '«Как играть» повторно открывает обучение с первого шага',
  reopenStep === '1' && (await page.locator('.karma-start').count()) === 1,
  `reopen step=${reopenStep}`,
)
await setQueue([0.2, 0.2, 0.6, 0.8, 0.95]) // 2, 2, 4, 5, 6 → пара двоек
await page.locator('.karma-start').getByRole('button', { name: /Начать забег/ }).click()
await wait(750)
const run1 = (await state()).karma.run
const calc1 = (await page.locator('.karma-calc').innerText()).replace(/\s+/g, ' ')
check(
  'Забег начат: 5 кубиков, 3 руки, 2 переброса, стартовые черепа',
  run1 &&
    run1.stage === 1 &&
    run1.phase === 'playing' &&
    run1.target === 150 &&
    run1.handsLeft === 3 &&
    run1.rerollsLeft === 2 &&
    run1.dice.join(',') === '2,2,4,5,6' &&
    run1.skulls.join(',') === 'pilgrim,six',
  `dice=${run1?.dice?.join(',')} target=${run1?.target}`,
)
check(
  'Комбинация «Пара» и счёт 22 × 4 = 88 учтены в интерфейсе',
  calc1.includes('Пара') && calc1.includes('22') && calc1.includes('88'),
  calc1.slice(0, 80),
)

// Оставляем две двойки и перебрасываем остальные в 2, 6, 6 → фулл-хаус
await page.locator('.karma-die').nth(0).click()
await page.locator('.karma-die').nth(1).click()
await wait(150)
const keptState = (await state()).karma.run.kept
check('Кости отмечаются «оставить»', keptState.join(',') === 'true,true,false,false,false', keptState.join(','))
await setQueue([0.2, 0.95, 0.95])
await page.getByRole('button', { name: /Перебросить/ }).click()
await wait(750)
const run2 = (await state()).karma.run
const calc2 = (await page.locator('.karma-calc').innerText()).replace(/\s+/g, ' ')
check(
  'Переброс: отмеченные кости сохранены, остальные дали фулл-хаус 52 × 8 = 416',
  run2.dice.join(',') === '2,2,2,6,6' &&
    run2.rerollsLeft === 1 &&
    run2.handsLeft === 3 &&
    calc2.includes('Фулл-хаус') &&
    calc2.includes('416') &&
    calc2.includes('Путник: +12 фишек'),
  `dice=${run2.dice.join(',')} rerolls=${run2.rerollsLeft} · ${calc2.slice(0, 90)}`,
)
await shot('f-03-karma-fullhouse')

const beforeClear = await state()
await page.getByRole('button', { name: /Засчитать/ }).click()
await wait(500)
const afterClear = await state()
const clearRun = afterClear.karma.run
check(
  'Круг 1 пройден: счёт 416, +75 монет, +5 очков и выбор из трёх черепов',
  clearRun.phase === 'chooseSkull' &&
    clearRun.score === 416 &&
    clearRun.offer.length === 3 &&
    afterClear.balance - beforeClear.balance === 75 &&
    afterClear.pointsEarned - beforeClear.pointsEarned === 5 &&
    afterClear.karma.bestStage === 1 &&
    afterClear.karma.unlocked.includes('odd') &&
    (await page.locator('.skull-offer').count()) === 3,
  `phase=${clearRun.phase} offer=${clearRun.offer.join(',')} unlocked=${afterClear.karma.unlocked.join(',')}`,
)
const rewardText = (await page.locator('.karma-reward').innerText()).replace(/\s+/g, ' ')
check(
  'Экран награды показывает монеты, очки и новый череп «Нечёт»',
  rewardText.includes('+75 монет') && rewardText.includes('+5 очков') && rewardText.includes('Нечёт'),
  rewardText.slice(0, 100),
)
await shot('f-04-karma-reward')

// Пропускаем череп и проверяем круг 2 на слабых руках: 1,1,2,3,4 («Пара» 22 × 2 = 44)
const weak = [0, 0, 0.2, 0.4, 0.6, 0, 0, 0.2, 0.4, 0.6, 0, 0, 0.2, 0.4, 0.6]
await setQueue(weak)
await page.getByRole('button', { name: /Пропустить/ }).click()
await wait(750)
const run3 = (await state()).karma.run
const calc3 = (await page.locator('.karma-calc').innerText()).replace(/\s+/g, ' ')
check(
  'Пропуск черепа начинает круг 2 с целью 210 и той же колодой',
  run3.stage === 2 &&
    run3.target === 210 &&
    run3.score === 0 &&
    run3.handsLeft === 3 &&
    run3.rerollsLeft === 2 &&
    run3.handInStage === 1 &&
    run3.skulls.join(',') === 'pilgrim,six' &&
    run3.dice.join(',') === '1,1,2,3,4' &&
    calc3.includes('Пара') &&
    calc3.includes('44'),
  `skulls=${run3.skulls.join(',')} dice=${run3.dice.join(',')} · ${calc3.slice(0, 60)}`,
)

await page.getByRole('button', { name: /Засчитать/ }).click() // рука 1 → 44, бросок руки 2
await wait(750)
const afterHand1 = (await state()).karma.run
await page.getByRole('button', { name: /Засчитать/ }).click() // рука 2 → 88, бросок руки 3
await wait(750)
const afterHand2 = (await state()).karma.run
await page.getByRole('button', { name: /Засчитать/ }).click() // рука 3 → 132 < 210, поражение
await wait(600)
const lostState = await state()
const lostRun = lostState.karma.run
const endText = (await page.locator('.karma-end').innerText()).replace(/\s+/g, ' ')
check(
  'Три слабые руки не берут цель 210: забег проигран, награды за круг 1 сохранены',
  afterHand1.handsLeft === 2 &&
    afterHand1.score === 44 &&
    afterHand1.handInStage === 2 &&
    afterHand2.handsLeft === 1 &&
    afterHand2.score === 88 &&
    afterHand2.handInStage === 3 &&
    lostRun.phase === 'lost' &&
    lostRun.score === 132 &&
    lostState.stats.karmaLosses === 1 &&
    lostState.karma.bestStage === 1 &&
    endText.includes('Кальма забрала вас') &&
    endText.includes('не хватило 78'),
  `score=${lostRun?.score} phase=${lostRun?.phase} losses=${lostState.stats.karmaLosses}`,
)
await shot('f-05-karma-lost')

// Полный побег: все кубики — шестёрки (Кальма 132 × 22 = 2 904), каждый круг с первой руки
await restoreRandom()
await page.evaluate(() => {
  Math.random = () => 0.99
})
const beforeEscape = await state()
await page.getByRole('button', { name: /Новый забег/ }).click()
await wait(750)
let guard = 0
let runNow = (await state()).karma.run
while (runNow && runNow.phase !== 'won' && guard < 40) {
  guard += 1
  if (runNow.phase === 'playing') {
    await page.getByRole('button', { name: /Засчитать/ }).click()
    await wait(700)
  } else if (runNow.phase === 'chooseSkull') {
    if (guard === 3) await shot('f-06-karma-offers')
    await page.locator('.skull-offer').first().click()
    await wait(700)
  } else {
    break
  }
  runNow = (await state()).karma.run
}
const afterEscape = await state()
const wonText = (await page.locator('.karma-end').innerText()).replace(/\s+/g, ' ')
const escapeCoins = afterEscape.balance - beforeEscape.balance
const escapePoints = afterEscape.pointsEarned - beforeEscape.pointsEarned
check(
  'Побег из Подземелья: 8 кругов, бонус, все 14 черепов открыты',
  runNow &&
    runNow.phase === 'won' &&
    runNow.stage === 8 &&
    afterEscape.stats.karmaWins === 1 &&
    afterEscape.karma.wins === 1 &&
    afterEscape.karma.bestStage === 8 &&
    afterEscape.karma.unlocked.length === 14 &&
    afterEscape.karma.unlocked.includes('gate') &&
    escapeCoins === 1800 &&
    escapePoints === 88 &&
    wonText.includes('Врата открыты') &&
    wonText.includes('+1 800 монет') &&
    wonText.includes('+88 очков'),
  `loops=${guard} coins=+${escapeCoins} points=+${escapePoints} unlocked=${afterEscape.karma.unlocked.length}/14`,
)
check('Основная кнопка победы — «Новый забег»', (await page.locator('.karma-end .ui-btn--default').innerText()).includes('Новый забег'))
await shot('f-07-karma-won')

// Колода черепов: все 14 в коллекции, сдача забега
await page.getByRole('button', { name: /Колода черепов/ }).click()
await wait(600)
const deckRows = await page.locator('.sheet-popup .skull-deck-list .skull-row').count()
check('Лист «Колода черепов»: 14 записей коллекции', deckRows === 14, `rows=${deckRows}`)
await shot('f-08-karma-deck')
await page.keyboard.press('Escape')
await wait(350)
await restoreRandom()

/* ---------------- 3. Игры: апгрейд внутри хаба игр ---------------- */
await nav('Игры')
check(
  'Хаб игр: три карточки — Апгрейд, Дуэль, Мины',
  (await page.locator('.game-card').count()) === 3 &&
    (await page.locator('.game-card--upgrade').count()) === 1 &&
    (await page.locator('.game-card', { hasText: 'Дуэль' }).count()) === 1 &&
    (await page.locator('.game-card', { hasText: 'Мины' }).count()) === 1,
)
await page.locator('.game-card', { hasText: 'Апгрейд' }).click()
await wait(700)
const upgradeAnim = await page.evaluate(() => ({
  panel: getComputedStyle(document.querySelector('.upgrade-panel')).animationName,
  wheel: getComputedStyle(document.querySelector('.upgrade-wheel')).animationName,
  notice: document.querySelectorAll('.upgrade-screen .notice, .upgrade-screen .hint-line').length,
  text: document.querySelector('.upgrade-screen').innerText.replace(/\s+/g, ' '),
}))
check(
  'Апгрейд: эффекты входа (колесо и панель) и минимум лишнего текста',
  upgradeAnim.panel.includes('upg-panel-in') &&
    upgradeAnim.wheel.includes('upg-wheel-in') &&
    upgradeAnim.notice === 0 &&
    !upgradeAnim.text.includes('Шанс успеха') &&
    !upgradeAnim.text.includes('RTP'),
  `panel=${upgradeAnim.panel} wheel=${upgradeAnim.wheel} notice=${upgradeAnim.notice}`,
)
await shot('f-09-upgrade')
const hubChance = async () =>
  (await page.locator('.upgrade-wheel__hub').innerText()).replace(/\s+/g, ' ').trim()
check('Апгрейд: стартовый шанс 50% (Loot Bag → Scared Cat)', (await hubChance()).startsWith('50%'), await hubChance())
check(
  'Апгрейд: основная кнопка видна без прокрутки',
  await page.evaluate(() => {
    const btn = document.querySelector('.upgrade-cta .ui-btn').getBoundingClientRect()
    const nav = document.querySelector('.bottom-nav-wrap').getBoundingClientRect()
    return btn.bottom <= nav.top + 1 && btn.top >= 0
  }),
)
await page.locator('button.quick-gift[aria-label^="Ставка: Jester Hat"]').click()
await wait(350)
check('Быстрая ставка: Jester Hat → Scared Cat = 1%', (await hubChance()).startsWith('1%'), await hubChance())
const targetTiles = page.locator('.target-tile')
const targetCount = await targetTiles.count()
check('Каталог целей: 100 целей с шансом ≥ 1% для Jester Hat', targetCount === 100, `tiles=${targetCount}`)
check('Цель с шансом ниже 1% (Heart Locket) скрыта', (await page.locator('.target-tile', { hasText: 'Heart Locket' }).count()) === 0)
await page.locator('.target-tile', { hasText: "Durov's Cap" }).click()
await wait(550)
check('Шанс для Jester Hat → Durov’s Cap = 1%', (await hubChance()).startsWith('1%'), await hubChance())
await page.locator('.target-tile', { hasText: 'Toy Bear' }).click()
await wait(550)
check('Шанс для Jester Hat → Toy Bear = 14%', (await hubChance()).startsWith('14%'), await hubChance())

await page.locator('button.quick-gift[aria-label^="Ставка: Loot Bag"]').click()
await wait(350)
const autoChance = await hubChance()
await page.locator('.chance-preset', { hasText: '50%' }).click()
await wait(350)
const presetChance = await hubChance()
check(
  'Пресет 50% подбирает цель Scared Cat (50%)',
  autoChance.startsWith('76%') && presetChance.startsWith('50%') && (await page.locator('.chance-preset[data-active="true"]').innerText()).trim() === '50%',
  `auto=${autoChance} → preset=${presetChance}`,
)

await page.evaluate(() => {
  window.__upRandom = Math.random
  Math.random = () => 0
})
const beforeUpgrade = await state()
await page.locator('.upgrade-cta .ui-btn').click()
await wait(1200)
await shot('f-10-upgrade-spinning')
await wait(2800)
const afterUpgrade = await state()
const upgradeBanner = (await page.locator('.result-banner').innerText().catch(() => '')).replace(/\s+/g, ' ')
check(
  'Апгрейд (успех): цель в коллекции, ставка списана, +381 очко',
  countOf(beforeUpgrade, 'loot_bag') === 1 &&
    countOf(afterUpgrade, 'loot_bag') === 0 &&
    countOf(afterUpgrade, 'scared_cat') === countOf(beforeUpgrade, 'scared_cat') + 1 &&
    afterUpgrade.pointsEarned - beforeUpgrade.pointsEarned === 381 &&
    afterUpgrade.points - beforeUpgrade.points === 381 &&
    afterUpgrade.stats.upgradesWon === 1 &&
    upgradeBanner.includes('в коллекции'),
  `loot_bag ${countOf(beforeUpgrade, 'loot_bag')}→${countOf(afterUpgrade, 'loot_bag')}, scared_cat ${countOf(beforeUpgrade, 'scared_cat')}→${countOf(afterUpgrade, 'scared_cat')}, points +${afterUpgrade.pointsEarned - beforeUpgrade.pointsEarned}`,
)
await shot('f-11-upgrade-won')
await page.evaluate(() => {
  Math.random = window.__upRandom
})

/* ---------------- 4. Мины и Дуэль внутри хаба игр ---------------- */
await page.locator('.upgrade-top .back-btn').click()
await wait(600)
check('Возврат из апгрейда в хаб игр', (await page.locator('.game-card').count()) === 3)
await shot('f-12-games-hub')
await page.locator('.game-card', { hasText: 'Мины' }).click()
await wait(600)
await page.locator('.stake-option', { hasText: 'Макс' }).click()
await wait(200)
const activeAfterMax = await page.locator('.stake-option[data-active="true"]').allInnerTexts()
check(
  'StakeSelector: Макс подсвечен, когда баланс не пресет',
  activeAfterMax.length === 1 && activeAfterMax[0].includes('Макс'),
  JSON.stringify(activeAfterMax),
)
await page.locator('.stake-option').filter({ hasText: /^500$/ }).click()
await wait(200)
const activeAfter500 = await page.locator('.stake-option[data-active="true"]').allInnerTexts()
check('StakeSelector: пресет 500 подсвечен', activeAfter500.length === 1 && activeAfter500[0].includes('500'))

let cashedOut = false
let cashDetail = ''
for (let attempt = 0; attempt < 6 && !cashedOut; attempt++) {
  const startBtn = page.getByRole('button', { name: /Играть снова|Начать игру/ })
  const beforeRound = await state()
  await startBtn.click()
  await wait(450)
  await page.locator('.mine-cell:not([disabled])').first().click()
  await wait(350)
  const cashBtn = page.getByRole('button', { name: /^Забрать/ })
  if ((await cashBtn.count()) > 0) {
    const cashText = (await cashBtn.innerText()).replace(/\s+/g, ' ')
    await cashBtn.click()
    await wait(500)
    const afterCash = await state()
    cashedOut =
      afterCash.balance - beforeRound.balance === 40 &&
      afterCash.pointsEarned - beforeRound.pointsEarned === 10 &&
      afterCash.stats.minesWon === beforeRound.stats.minesWon + 1
    cashDetail = `попытка ${attempt + 1}: ${cashText} → balance ${beforeRound.balance}→${afterCash.balance}, points +${afterCash.pointsEarned - beforeRound.pointsEarned}`
  }
}
check('Мины: кэшаут 500 × 1,08 = 540 (+40) и +10 очков', cashedOut, cashDetail)
await shot('f-13-mines-won')

let hitMine = false
let mineDetail = ''
for (let attempt = 0; attempt < 4 && !hitMine; attempt++) {
  const beforeRound = await state()
  await page.getByRole('button', { name: /Играть снова|Начать игру/ }).click()
  await wait(450)
  for (let i = 0; i < 12; i++) {
    const cells = page.locator('.mine-cell:not([disabled])')
    if ((await cells.count()) === 0) break
    await cells.first().click()
    await wait(240)
    if ((await page.locator('.result-banner[data-tone="lose"]').count()) > 0) {
      const afterRound = await state()
      hitMine = afterRound.balance - beforeRound.balance === -500
      mineDetail = `попытка ${attempt + 1}: balance ${beforeRound.balance}→${afterRound.balance}`
      break
    }
    if ((await page.locator('.result-banner[data-tone="win"]').count()) > 0) break
  }
}
check('Мины: попадание в мину списывает ставку 500', hitMine, mineDetail)
await shot('f-14-mines-lost')

/* ---------------- 5. Дуэль ---------------- */
await page.locator('.back-btn').click()
await wait(500)
await page.locator('.game-card', { hasText: 'Дуэль' }).click()
await wait(600)
await page.locator('button[aria-label^="Изменить ставку"]').click()
await wait(600)
check('Дуэль: пикер подарка открыт', (await page.locator('.sheet-popup .gift-tile').count()) > 0)
await page.locator('.sheet-popup .gift-tile', { hasText: 'Heart Locket' }).click()
await wait(600)
const duelText = await page.locator('.screen').innerText()
check('Дуэль: соперник подобран по стоимости (Algorithm Cup)', duelText.includes('Algorithm Cup') && duelText.includes('Heart Locket'))
await shot('f-15-duel-heart-locket')

await page.locator('button[aria-label^="Изменить ставку"]').click()
await wait(550)
await page.locator('.sheet-popup .gift-tile', { hasText: 'Jester Hat' }).click()
await wait(550)
await page.evaluate(() => {
  window.__duelRandom = Math.random
  Math.random = () => 0.1
})
const beforeDuelWin = await state()
await page.getByRole('button', { name: /Начать дуэль/ }).click()
await wait(1900)
const afterDuelWin = await state()
const winBanner = (await page.locator('.result-banner').innerText().catch(() => '')).replace(/\s+/g, ' ')
check(
  'Дуэль (победа): ставка осталась, подарок соперника и +14 очков',
  countOf(afterDuelWin, 'jester_hat') === countOf(beforeDuelWin, 'jester_hat') &&
    countOf(afterDuelWin, 'big_year') === countOf(beforeDuelWin, 'big_year') + 1 &&
    totalGifts(afterDuelWin) === totalGifts(beforeDuelWin) + 1 &&
    afterDuelWin.pointsEarned - beforeDuelWin.pointsEarned === 14 &&
    afterDuelWin.stats.duelsWon === 1 &&
    winBanner.includes('Оба подарка ваши'),
  `jester ×${countOf(beforeDuelWin, 'jester_hat')}→×${countOf(afterDuelWin, 'jester_hat')}, big_year ×${countOf(afterDuelWin, 'big_year')}, points +${afterDuelWin.pointsEarned - beforeDuelWin.pointsEarned}`,
)
await shot('f-16-duel-won')
await page.getByRole('button', { name: /Ещё дуэль/ }).click()
await wait(500)
await page.evaluate(() => {
  Math.random = () => 0.9
})
const beforeDuelLoss = await state()
await page.getByRole('button', { name: /Начать дуэль/ }).click()
await wait(1900)
const afterDuelLoss = await state()
check(
  'Дуэль (поражение): ставка «слита», подарок соперника не начислен',
  countOf(afterDuelLoss, 'jester_hat') === countOf(beforeDuelLoss, 'jester_hat') - 1 &&
    totalGifts(afterDuelLoss) === totalGifts(beforeDuelLoss) - 1 &&
    afterDuelLoss.stats.duelsLost === 1,
  `jester ×${countOf(beforeDuelLoss, 'jester_hat')}→×${countOf(afterDuelLoss, 'jester_hat')}, всего ${totalGifts(beforeDuelLoss)}→${totalGifts(afterDuelLoss)}`,
)
await shot('f-17-duel-lost')
await page.evaluate(() => {
  Math.random = window.__duelRandom
})

/* ---------------- 6. Кейсы и мифический крафт ---------------- */
await nav('Кейсы')
check(
  'Кейсы: 16 кейсов с ценой-пилюлей и шансом «только очки»',
  (await page.locator('.case-tile').count()) === 16 &&
    (await page.locator('.case-tile__price').count()) === 16 &&
    (await page.locator('.case-tile__risk').count()) === 16 &&
    (await page.locator('.case-tile__risk').first().innerText()).includes('25%'),
)
await shot('f-18-cases')
await page.locator('.seg-btn', { hasText: 'Мифический крафт' }).click()
await wait(450)
check(
  'Крафт: три пустых слота и неактивная кнопка',
  (await page.locator('button.craft-slot').count()) === 3 && (await page.locator('.craft-actions .btn-primary').isDisabled()),
)
const craftPicks = ['Jester Hat', 'Jester Hat', 'B-Day Candle']
for (let i = 0; i < 3; i++) {
  await page.locator('button.craft-slot').first().click()
  await wait(450)
  await page.locator('.sheet-popup .gift-tile', { hasText: craftPicks[i] }).click()
  await wait(450)
}
check(
  'Крафт: три слота заполнены, кнопка активна',
  (await page.locator('.craft-slot[data-filled="true"]').count()) === 3 && !(await page.locator('.craft-actions .btn-primary').isDisabled()),
)
await shot('f-19-craft-filled')
await page.evaluate(() => {
  window.__craftRandom = Math.random
  Math.random = () => 0 // первый подарок каталога — Ice Cream (720)
})
const beforeCraft = await state()
await page.locator('.craft-actions .btn-primary').click()
await wait(320)
check('Крафт: идёт плавка (3 слота плавятся)', (await page.locator('.craft-slot--melting').count()) === 3 && (await page.locator('.craft-melting-note').count()) === 1)
await shot('f-20-craft-melting')
await wait(1000)
const afterCraft = await state()
const craftReveal = (await page.locator('.craft-reveal').innerText().catch(() => '')).replace(/\s+/g, ' ')
check(
  'Крафт: 3 подарка + 15 000 → случайный Ice Cream, очки не меняются',
  afterCraft.balance - beforeCraft.balance === -15000 &&
    countOf(beforeCraft, 'jester_hat') === 2 &&
    countOf(afterCraft, 'jester_hat') === 0 &&
    countOf(afterCraft, 'bday_candle') === countOf(beforeCraft, 'bday_candle') - 1 &&
    countOf(afterCraft, 'ice_cream') === countOf(beforeCraft, 'ice_cream') + 1 &&
    afterCraft.stats.craftsDone === 1 &&
    afterCraft.pointsEarned === beforeCraft.pointsEarned &&
    craftReveal.includes('Ice Cream'),
  `balance ${beforeCraft.balance}→${afterCraft.balance}, всего подарков ${totalGifts(beforeCraft)}→${totalGifts(afterCraft)}, reveal: ${craftReveal.slice(0, 50)}`,
)
await shot('f-21-craft-reveal')
await page.locator('.craft-actions .btn-primary').click()
await wait(450)
check('Крафт: «Сплавить ещё» очищает слоты', (await page.locator('.craft-slot[data-filled="true"]').count()) === 0)
await page.evaluate(() => {
  Math.random = window.__craftRandom
})

await page.locator('.seg-btn', { hasText: 'Кейсы' }).first().click()
await wait(400)
await page.locator('.case-tile', { hasText: 'Старт' }).click()
await wait(600)
check(
  'Кейс: рулетка из 60 айтемов, RTP и риск в шапке',
  (await page.locator('.roulette-item').count()) === 60 &&
    (await page.locator('.roulette-marker').count()) === 1 &&
    (await page.locator('.case-meta').innerText()).includes('96.7%') &&
    (await page.locator('.case-meta').innerText()).includes('Риск 25%'),
)
await shot('f-22-case-detail')
const beforeCase = await state()
const openBtn = page.locator('.case-actions .btn-primary')
const openLabel = (await openBtn.innerText()).replace(/\s+/g, ' ')
await page.evaluate(() => {
  window.__caseRandom = Math.random
  Math.random = () => 0 // гарантированно подарок, чтобы проверить выдачу и коллекцию
})
await openBtn.click()
await openBtn.click({ force: true, timeout: 1200 }).catch(() => {})
await wait(1600)
check('Кейс: во время спина кнопка заблокирована', await page.locator('.case-actions .btn-primary').isDisabled())
await shot('f-23-case-spinning')
await wait(3600)
const afterCase = await state()
const caseText = await page.locator('.screen').innerText()
check(
  'Кейс: списана ровно одна цена 1 000 и начислено +20 очков',
  beforeCase.balance - afterCase.balance === 1000 && afterCase.pointsEarned - beforeCase.pointsEarned === 20,
  `${beforeCase.balance}→${afterCase.balance} (${openLabel}), points +${afterCase.pointsEarned - beforeCase.pointsEarned}`,
)
check(
  'Кейс: результат показан и подарок добавлен в коллекцию',
  /Вам выпал/i.test(caseText) &&
    (await page.locator('.roulette-item[data-won="true"]').count()) === 1 &&
    totalGifts(afterCase) === totalGifts(beforeCase) + 1 &&
    afterCase.stats.casesOpened === 1,
  `всего подарков ${totalGifts(beforeCase)}→${totalGifts(afterCase)}`,
)
await shot('f-24-case-result')
await page.evaluate(() => {
  Math.random = window.__caseRandom
})

// Три кейса за раз: одна рулетка разъезжается в три дорожки, три карточки результата и общая стоимость.
const beforeTriple = await state()
await page.locator('.case-qty .seg-btn', { hasText: '3 кейса' }).click()
await wait(350)
const tripleCta = (await page.locator('.case-actions .btn-primary').innerText()).replace(/\s+/g, ' ')
check(
  'Кейс: выбор 1/2/3 кейса за раз меняет итог и подпись кнопки',
  (await page.locator('.case-qty .seg-btn').count()) === 3 &&
    (await page.locator('.case-qty .seg-btn[aria-pressed="true"]').innerText()).trim() === '3 кейса' &&
    (await page.locator('.case-qty__total').innerText()).replace(/\s+/g, ' ').includes('3 000') &&
    tripleCta.includes('Открыть 3 кейса') &&
    tripleCta.includes('3 000') &&
    (await page.locator('.result-card').count()) === 0,
  tripleCta,
)
await shot('f-24a-case-qty3')
await setQueue([0.1, 0.5, 0.9, 0.5, 0.99]) // 2 подарка (обычный + редкий) и 150 очков
await page.locator('.case-actions .btn-primary').click()
await wait(1200)
const spinStage = await page.evaluate(() => {
  const stage = document.querySelector('.roulette-stage')
  return {
    lanes: document.querySelectorAll('.roulette-lane').length,
    phase: stage?.getAttribute('data-phase'),
    fanned: stage?.getAttribute('data-fanned'),
    qty: stage?.getAttribute('data-qty'),
  }
})
check(
  'Кейс ×3: во время спина одна рулетка разъехалась в 3 дорожки, кнопка и выбор заблокированы',
  (await page.locator('.case-actions .btn-primary').isDisabled()) &&
    (await page.locator('.case-qty .seg-btn').first().isDisabled()) &&
    (await page.locator('.case-qty .seg').getAttribute('aria-disabled')) === 'true' &&
    spinStage.lanes === 3 &&
    spinStage.phase === 'spinning' &&
    spinStage.fanned === 'true' &&
    spinStage.qty === '3',
  JSON.stringify(spinStage),
)
await shot('f-23b-triple-spinning')
await wait(4000)
const afterTriple = await state()
const tripleUi = {
  cards: await page.locator('.result-card').count(),
  giftCards: await page.locator('.result-card:not(.result-card--points)').count(),
  pointCards: await page.locator('.result-card--points').count(),
  names: (await page.locator('.result-card__name').allInnerTexts()).join(' | '),
  summary: (await page.locator('.result-deck__summary').innerText()).replace(/\s+/g, ' '),
  cta: (await page.locator('.case-actions .btn-primary').innerText()).replace(/\s+/g, ' '),
  won: await page.locator('.roulette-item[data-won="true"]').count(),
  lanes: await page.locator('.roulette-lane').count(),
  banners: await page.locator('.result-banner').count(),
}
check(
  'Кейс ×3: списано 3 000, начислено +210 очков, выданы 2 подарка',
  beforeTriple.balance - afterTriple.balance === 3000 &&
    afterTriple.pointsEarned - beforeTriple.pointsEarned === 210 &&
    afterTriple.stats.casesOpened - beforeTriple.stats.casesOpened === 3 &&
    totalGifts(afterTriple) === totalGifts(beforeTriple) + 2 &&
    countOf(afterTriple, 'party_sparkler') === countOf(beforeTriple, 'party_sparkler') + 1 &&
    countOf(afterTriple, 'ufc_strike') === countOf(beforeTriple, 'ufc_strike') + 1,
  `balance ${beforeTriple.balance}→${afterTriple.balance}, points +${afterTriple.pointsEarned - beforeTriple.pointsEarned}, всего подарков ${totalGifts(beforeTriple)}→${totalGifts(afterTriple)}`,
)
check(
  'Кейс ×3: три дорожки с выигрышами, три карточки (2 подарка + очки), сводка и «Открыть ещё 3 кейса»',
  tripleUi.cards === 3 &&
    tripleUi.giftCards === 2 &&
    tripleUi.pointCards === 1 &&
    tripleUi.names.includes('Party Sparkler') &&
    tripleUi.names.includes('150 очков') &&
    tripleUi.names.includes('UFC Strike') &&
    tripleUi.summary.includes('2 подарка в коллекции') &&
    tripleUi.summary.includes('1 без подарка') &&
    tripleUi.summary.includes('+210 очков') &&
    tripleUi.cta.includes('Открыть ещё 3 кейса') &&
    tripleUi.cta.includes('3 000') &&
    tripleUi.lanes === 3 &&
    tripleUi.won === 3 &&
    tripleUi.banners === 0,
  `${tripleUi.names} | ${tripleUi.summary} | ${tripleUi.cta}`,
)
await shot('f-24d-triple-result')
await restoreRandom()
await page.locator('.case-qty .seg-btn', { hasText: '1 кейс' }).click()
await wait(350)
check(
  'Кейс: возврат к 1 кейсу очищает карточки, собирает одну ленту и возвращает цену 1 000',
  (await page.locator('.result-card').count()) === 0 &&
    (await page.locator('.roulette-lane').count()) === 1 &&
    (await page.locator('.case-actions .btn-primary').innerText()).replace(/\s+/g, ' ').includes('1 000') &&
    !(await page.locator('.case-actions .btn-primary').innerText()).includes('Открыть 3'),
)

await page.locator('.case-odds-link').click()
await wait(700)
const dropCards = await page.locator('.sheet-popup .drop-card').count()
const pointCards = await page.locator('.sheet-popup .drop-card--points').count()
check(
  'Лист состава: 80 подарков и 3 исхода «только очки» у «Старта»',
  dropCards === 83 && pointCards === 3,
  `cards=${dropCards}, points=${pointCards}`,
)
await page.keyboard.press('Escape')
await wait(350)

// Дорогой кейс за 100 000: шанс потерять ставку и получить только очки.
const seeded = await state()
seeded.balance = 500000
await page.evaluate(({ key, next }) => localStorage.setItem(key, JSON.stringify(next)), {
  key: KEY,
  next: seeded,
})
await page.reload({ waitUntil: 'networkidle' })
await wait(800)
await nav('Кейсы')
await page.locator('.case-tile', { hasText: 'Пламя Феникса' }).click()
await wait(600)
const phoenixMeta = (await page.locator('.case-meta').innerText()).replace(/\s+/g, ' ')
check(
  'Кейс за 100 000: RTP 82.3% и риск только очков 44%',
  phoenixMeta.includes('100 000') && phoenixMeta.includes('82.3%') && phoenixMeta.includes('Риск 44%'),
  phoenixMeta,
)
await shot('f-24b-phoenix-case')
const beforeLossCase = await state()
await page.evaluate(() => {
  window.__caseRandom = Math.random
  Math.random = () => 0.999 // последний исход — «только очки» (500)
})
await page.locator('.case-actions .btn-primary').click()
await wait(5200)
const afterLossCase = await state()
const lossBanner = (await page.locator('.result-banner').innerText().catch(() => '')).replace(/\s+/g, ' ')
check(
  'Пламя Феникса: ставка 100 000 сгорела, подарок не выдан, начислены только очки (2 000 + 500)',
  beforeLossCase.balance - afterLossCase.balance === 100000 &&
    totalGifts(afterLossCase) === totalGifts(beforeLossCase) &&
    afterLossCase.pointsEarned - beforeLossCase.pointsEarned === 2500 &&
    /Без подарка/i.test(lossBanner) &&
    (await page.locator('.roulette-item--points[data-won="true"]').count()) === 1,
  `balance ${beforeLossCase.balance}→${afterLossCase.balance}, points +${afterLossCase.pointsEarned - beforeLossCase.pointsEarned}, banner=${lossBanner.slice(0, 60)}`,
)
await shot('f-24c-phoenix-loss')
await page.evaluate(() => {
  Math.random = window.__caseRandom
})
await page.locator('.case-detail-screen .back-btn').click()
await wait(500)

/* ---------------- 7. Персистентность после перезагрузки ---------------- */
const beforeReload = await state()
await page.reload({ waitUntil: 'networkidle' })
await wait(800)
const afterReload = await state()
check(
  'Состояние сохраняется после перезагрузки (включая мету черепов)',
  JSON.stringify(afterReload.inventory) === JSON.stringify(beforeReload.inventory) &&
    afterReload.stats.casesOpened === beforeReload.stats.casesOpened &&
    afterReload.points === beforeReload.points &&
    afterReload.karma.unlocked.join(',') === beforeReload.karma.unlocked.join(',') &&
    afterReload.karma.bestStage === beforeReload.karma.bestStage &&
    afterReload.karma.run?.phase === beforeReload.karma.run?.phase,
  `balance=${afterReload.balance} points=${afterReload.points} bestStage=${afterReload.karma.bestStage}`,
)

/* ---------------- 8. Профиль: карточка, студия, прокачка, шаринг ---------------- */
await nav('Профиль')
const tgText = (await page.locator('.tg-id').innerText()).replace(/\s+/g, ' ')
const cardText = (await page.locator('.cs-card').innerText()).replace(/\s+/g, ' ')
check(
  'Профиль: Telegram-шапка, 3D-карта с шейдером, балансом и стикерами, места в топе',
  tgText.includes('Денис') &&
    tgText.includes('@denisrush') &&
    cardText.includes('GIFT WALLET') &&
    cardText.includes(fmtRu(afterReload.balance)) &&
    (await page.locator('.pf-rank-badge').count()) === 2 &&
    (await page.locator('.cs-sticker').count()) >= 1 &&
    (await page.locator('.cs-card canvas').count()) >= 1 &&
    (await page.locator('.pf-points-badge').count()) === 1,
  `${tgText.slice(0, 60)} | ${cardText.slice(0, 60)}`,
)
check('Профиль: фон «Хвоя» заблокирован до первого улучшения', await page.locator('.theme-swatch', { hasText: 'Хвоя' }).isDisabled())
await shot('f-26-profile')
const cardNumberFirst = (await page.locator('.cs-card .cs-number').first().innerText()).trim()

// 3D-карта: наведение не переворачивает, клик и клавиатура переворачивают, дизайн не меняется.
const designBeforeFlip = afterReload.profile.designIndex
const cardLabelBefore = await page.locator('.cs-card').getAttribute('aria-label')
await page.locator('.cs-card').hover()
await wait(500)
const cardLabelAfterHover = await page.locator('.cs-card').getAttribute('aria-label')
await page.locator('.cs-card').click()
await wait(750)
const cardFlippedLabel = await page.locator('.cs-card').getAttribute('aria-label')
const cardFlipLive = await page.locator('.cs-live').innerText()
const cardTitleFlipped = await page.locator('.cs-card').getAttribute('title')
const stateAfterCardClick = await state()
await page.keyboard.press('ArrowRight')
await wait(250)
const designAfterArrow = (await state()).profile.designIndex
await page.keyboard.press('Escape')
await wait(750)
const cardFrontLabel = await page.locator('.cs-card').getAttribute('aria-label')
check(
  '3D-карта: наведение не переворачивает, клик переворачивает, дизайн и Escape работают как надо',
  cardLabelBefore.includes('Баланс') &&
    cardLabelAfterHover === cardLabelBefore &&
    cardFlippedLabel.includes('обратная сторона') &&
    cardFlipLive.includes('Обратная сторона') &&
    (cardTitleFlipped ?? '').includes('вернуть лицевую сторону') &&
    cardFrontLabel.includes('Баланс') &&
    stateAfterCardClick.profile.designIndex === designBeforeFlip &&
    designAfterArrow === designBeforeFlip,
  `label=${(cardFlippedLabel ?? '').slice(0, 48)}…, design=${stateAfterCardClick.profile.designIndex}`,
)

await page.locator('.cs-card').focus()
await page.keyboard.press('Enter')
await wait(650)
const cardKbFlipped = await page.locator('.cs-card').getAttribute('aria-label')
await page.keyboard.press('Space')
await wait(650)
const cardKbBack = await page.locator('.cs-card').getAttribute('aria-label')
check(
  '3D-карта: Enter и Space переворачивают карту без смены дизайна',
  cardKbFlipped.includes('обратная сторона') &&
    cardKbBack.includes('Баланс') &&
    (await state()).profile.designIndex === designBeforeFlip,
  `design=${(await state()).profile.designIndex}`,
)

const stateBeforeUpgrade = await state()
const rows = page.locator('.stack-row')
const rowCount = await rows.count()
let pickedIndex = -1
let pickedCost = 0
let pickedName = ''
for (let i = 0; i < rowCount; i++) {
  const btn = rows.nth(i).locator('button[aria-label^="Улучшить"]')
  if ((await btn.count()) === 0) continue
  const small = await btn.locator('small').innerText()
  const cost = Number(small.replace(/\D/g, ''))
  if (cost > 0 && cost <= stateBeforeUpgrade.points) {
    pickedIndex = i
    pickedCost = cost
    pickedName = (await rows.nth(i).locator('.stack-row__name').innerText()).trim()
    break
  }
}
check('Прокачка: есть доступный по очкам подарок', pickedIndex >= 0, `${pickedName} за ${pickedCost} очков`)
if (pickedIndex >= 0) {
  await rows.nth(pickedIndex).locator('button[aria-label^="Улучшить"]').click()
  await wait(450)
  const afterStackUpgrade = await state()
  check(
    'Прокачка: подарок получил уровень, очки списаны',
    afterStackUpgrade.points === stateBeforeUpgrade.points - pickedCost &&
      afterStackUpgrade.pointsEarned === stateBeforeUpgrade.pointsEarned &&
      afterStackUpgrade.stats.giftsUpgraded === 1 &&
      Object.keys(afterStackUpgrade.inventory).some((key) => key.endsWith('@2')),
    `points ${stateBeforeUpgrade.points}→${afterStackUpgrade.points}, уровни: ${Object.keys(afterStackUpgrade.inventory).filter((k) => k.includes('@')).join(',')}`,
  )
  await shot('f-27-profile-upgraded-stack')
}

check('Профиль: после улучшения фон «Хвоя» открыт', !(await page.locator('.theme-swatch', { hasText: 'Хвоя' }).isDisabled()))
await page.locator('.theme-swatch', { hasText: 'Хвоя' }).click()
await wait(350)
await page.locator('.accent-swatch', { hasText: 'Золото' }).click()
await wait(350)
const themed = await state()
const pfCard = await page.evaluate(() => {
  const screen = document.querySelector('.profile-screen')
  const cs = getComputedStyle(screen)
  const face = document.querySelector('.cs-face--front')
  return {
    from: cs.getPropertyValue('--pf-from').trim().toUpperCase(),
    to: cs.getPropertyValue('--pf-to').trim().toUpperCase(),
    background: face ? getComputedStyle(face).backgroundColor : '',
    hasCanvas: Boolean(document.querySelector('.cs-card canvas')),
  }
})
check(
  'Кастомизация: фон forest и акцент gold применились к 3D-карте',
  themed.profile.bgId === 'forest' &&
    themed.profile.accentId === 'gold' &&
    themed.profile.designIndex === 1 &&
    pfCard.from === '#1F7A4C' &&
    pfCard.to === '#082115' &&
    pfCard.background === 'rgb(8, 33, 21)' &&
    pfCard.hasCanvas,
  `bg=${themed.profile.bgId}, accent=${themed.profile.accentId}, design=${themed.profile.designIndex}, from=${pfCard.from}, to=${pfCard.to}`,
)
await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 0))
await shot('f-28-profile-themed')

/* Дизайн 3D-карты: пикер в студии, клик по карте только переворачивает, сохранение после перезагрузки */
await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 0))
await wait(300)
await page.locator('.design-swatch', { hasText: 'Вихрь' }).click()
await wait(400)
const designPicked = await state()
const pickedUi = await page.evaluate(() => ({
  design: document.querySelector('.cs-card')?.getAttribute('data-design'),
  title: document.querySelector('.cs-card')?.getAttribute('title') ?? '',
  active: document.querySelector('.design-swatch[aria-pressed="true"]')?.textContent?.trim() ?? '',
}))
check(
  'Дизайн карты: пикер «Вихрь» меняет шейдер и сохраняется в состоянии',
  designPicked.profile.designIndex === 7 &&
    pickedUi.design === '7' &&
    pickedUi.title.includes('Вихрь') &&
    pickedUi.active === 'Вихрь',
  `designIndex=${designPicked.profile.designIndex}, active=${pickedUi.active}, title=${pickedUi.title}`,
)

await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 0))
await wait(350)
await page.locator('.cs-card').click()
await wait(650)
const afterCardClick = await state()
const afterClickUi = await page.evaluate(() => ({
  flipped: (document.querySelector('.cs-card')?.getAttribute('aria-label') ?? '').includes('обратная сторона'),
  design: document.querySelector('.cs-card')?.getAttribute('data-design'),
  active: document.querySelector('.design-swatch[aria-pressed="true"]')?.textContent?.trim() ?? '',
}))
check(
  'Карта: клик переворачивает её, но не меняет дизайн «Вихрь» в пикере',
  afterCardClick.profile.designIndex === 7 &&
    afterClickUi.flipped &&
    afterClickUi.design === '7' &&
    afterClickUi.active === 'Вихрь',
  `designIndex=${afterCardClick.profile.designIndex}, active=${afterClickUi.active}, flipped=${afterClickUi.flipped}`,
)

await page.reload({ waitUntil: 'networkidle' })
await wait(700)
await nav('Профиль')
const reloadedDesign = await state()
const reloadedTitle = await page.locator('.cs-card').getAttribute('title')
check(
  'Дизайн карты: выбранный шейдер сохраняется после перезагрузки',
  reloadedDesign.profile.designIndex === 7 && (reloadedTitle ?? '').includes('Вихрь'),
  `designIndex=${reloadedDesign.profile.designIndex}, title=${reloadedTitle}`,
)

const beforeFeatured = (await state()).profile.featured
await page.locator('.gift-tile[aria-pressed="true"]').first().click()
await wait(350)
const afterRemove = (await state()).profile.featured
await page
  .locator('.gift-tile[aria-label^="Добавить на карту"]:not([aria-label*="Heart Locket"])')
  .first()
  .click()
await wait(400)
const afterAdd = (await state()).profile.featured
check(
  'Стикеры карты: снятие и добавление другого подарка (максимум 3)',
  afterRemove.length === beforeFeatured.length - 1 &&
    afterAdd.length === 3 &&
    afterRemove.every((id) => afterAdd.includes(id)) &&
    afterAdd[2] !== 'heart_locket' &&
    (await page.locator('.gift-tile[data-selected="true"] .gift-tile__order').count()) === 2,
  `${beforeFeatured.join(',')} → ${afterAdd.join(',')}`,
)
await page.locator('.gift-tile[data-selected="true"]').first().scrollIntoViewIfNeeded()
await wait(300)
await shot('f-29-profile-studio')

await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 0))
await page.getByRole('button', { name: /Поделиться карточкой/ }).click()
await wait(2000)
const shareInfo = await page.evaluate(async () => {
  const img = document.querySelector('.share-frame img')
  if (!img) return null
  const res = await fetch(img.src)
  const blob = await res.blob()
  return { w: img.naturalWidth, h: img.naturalHeight, type: blob.type, size: blob.size }
})
check(
  'Карточка профиля: PNG 1080 × 1350',
  shareInfo && shareInfo.w === 1080 && shareInfo.h === 1350 && shareInfo.type === 'image/png' && shareInfo.size > 20000,
  JSON.stringify(shareInfo),
)
const shareDialogTitle = await page.evaluate(() => {
  const dialog = document.querySelector('[role="dialog"]')
  const labelledBy = dialog?.getAttribute('aria-labelledby')
  return labelledBy ? document.getElementById(labelledBy)?.textContent?.trim() : null
})
check('Лист шаринга имеет доступное имя «Карточка профиля»', shareDialogTitle === 'Карточка профиля', String(shareDialogTitle))
await shot('f-30-share-sheet')
const imgSrc = await page.locator('.share-frame img').getAttribute('src')
if (imgSrc?.startsWith('blob:')) {
  const dataUrl = await page.evaluate(async (url) => {
    const res = await fetch(url)
    const blob = await res.blob()
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.readAsDataURL(blob)
    })
  }, imgSrc)
  fs.writeFileSync(path.join(OUT, 'share-card.png'), Buffer.from(String(dataUrl).split(',')[1], 'base64'))
}
await page.keyboard.press('Escape')
await wait(400)

const profileSeg = page.locator('.card .seg .seg-btn', { hasText: 'Очки' })
await profileSeg.scrollIntoViewIfNeeded()
await profileSeg.click()
await wait(350)
check('Рейтинг в профиле: переключение на очки и своя строка', (await page.locator('.card .rank-row[data-me="true"]').count()) === 1)
const segState = await page.evaluate(() => {
  const seg = document.querySelector('.card .seg')
  if (!seg) return null
  return {
    index: seg.style.getPropertyValue('--seg-index'),
    count: seg.style.getPropertyValue('--seg-count'),
    thumb: Boolean(seg.querySelector('.seg__thumb')),
    pressed: seg.querySelector('.seg-btn[aria-pressed="true"]')?.textContent?.trim() ?? '',
  }
})
check(
  'Сегменты рейтинга: белая пилюля скользит к активному сегменту (--seg-index)',
  segState?.thumb === true && segState.index === '1' && segState.count === '2' && segState.pressed === 'Очки',
  JSON.stringify(segState),
)
check('Статистика: восемь показателей', (await page.locator('.stats-grid .stat-card').count()) === 8)
await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, el.scrollHeight))
await shot('f-31-profile-bottom')

/* ---------------- 9. Сброс демо ---------------- */
const resetBtn = page.locator('button.reset-btn', { hasText: 'Сбросить демо-прогресс' })
await resetBtn.click()
await wait(300)
check('Сброс: первое нажатие вооружает кнопку', (await page.locator('button.reset-btn[data-armed="true"]', { hasText: 'Нажмите ещё раз' }).count()) === 1)
await shot('f-32-profile-reset-armed')
await page.locator('button.reset-btn', { hasText: 'Нажмите ещё раз' }).click()
await wait(600)
const afterReset = await state()
check(
  'Сброс: баланс, очки, подарки, статистика, профиль и мета черепов вернулись к старту',
  afterReset.balance === 64450 &&
    afterReset.points === 520 &&
    afterReset.pointsEarned === 520 &&
    afterReset.stats.casesOpened === 0 &&
    afterReset.stats.giftsUpgraded === 0 &&
    afterReset.stats.karmaWins === 0 &&
    afterReset.karma.bestStage === 0 &&
    afterReset.karma.unlocked.join(',') === 'pilgrim,six,pair' &&
    afterReset.karma.run === null &&
    afterReset.inventory.heart_locket === 1 &&
    afterReset.inventory.jester_hat === 3 &&
    afterReset.inventory.loot_bag === 1 &&
    afterReset.profile.bgId === 'graphite' &&
    afterReset.profile.accentId === 'lime' &&
    afterReset.profile.designIndex === 0 &&
    afterReset.profile.featured.join(',') === 'heart_locket,scared_cat,loot_bag',
  `balance=${afterReset.balance} points=${afterReset.points} bg=${afterReset.profile.bgId} accent=${afterReset.profile.accentId} design=${afterReset.profile.designIndex} skulls=${afterReset.karma.unlocked.join(',')}`,
)
const resetText = await page.locator('.screen').innerText()
check('Сброс: UI профиля обновился', resetText.includes('64 450') && resetText.includes('Оформление карты'))
const cardNumberAfterReset = (await page.locator('.cs-card .cs-number').first().innerText()).trim()
check(
  'Номер карты не изменился после сброса и смены баланса',
  cardNumberAfterReset === cardNumberFirst,
  `${cardNumberFirst} → ${cardNumberAfterReset}`,
)
check(
  'После сброса активен дизайн «Шёлк» (data-design=0)',
  (await page.locator('.cs-card').getAttribute('data-design')) === '0' &&
    (await page.locator('.design-swatch[aria-pressed="true"]').innerText()).trim() === 'Шёлк',
)
await page.locator('.phone-scroll').evaluate((el) => el.scrollTo(0, 0))
await shot('f-33-profile-after-reset')

console.log('\n=== SUMMARY ===')
const failed = results.filter((r) => !r.ok)
console.log(`${results.length - failed.length}/${results.length} passed`)
if (failed.length) console.log('FAILED:', JSON.stringify(failed, null, 2))
console.log('console errors:', JSON.stringify(errors))
await browser.close()
process.exit(failed.length ? 1 : 0)
