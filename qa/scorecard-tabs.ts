// Optional integration check against a local preview, set up like
// webgl-loss.ts. Swims two real dives, which takes a few minutes without a GPU.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const port = Number(process.argv[2] || 5091)
const origin = 'http://127.0.0.1:' + port
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-audio-output', '--disable-speech-api', '--enable-unsafe-swiftshader'],
})
try {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 400, height: 300 } })
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript(() => {
    if (!localStorage.getItem('abyss.game.v1')) localStorage.setItem('abyss.game.v1',
      JSON.stringify({ sound: false, soundChosen: true, quality: 'Low', rate: 4, rateChosen: true }))
  })
  const errors: string[] = []
  const open = async () => {
    const page = await context.newPage()
    page.setDefaultTimeout(45000)
    page.on('pageerror', e => errors.push(e.message))
    return page
  }
  const a = await open(), b = await open()

  // Compare two sections from a logbook entry while the other tab adds a
  // dive above both. Neither replay may move on to a neighbouring row.
  // Node can't load the game's TypeScript, so record the dives with Bun.
  const swims = JSON.parse(execFileSync('bun', ['-e', `
    import { demo } from './src/film.ts'
    import { legTimes } from './src/pace.ts'
    console.log(JSON.stringify([1, 4].map(hold => {
      const d = demo('CWTB', 0, 14, undefined, 'AIDA', undefined, 0, hold)
      const l = { code: 'CWTB', site: 0, card: 'white', target: 14, result: 14, time: d.time, points: 14, credits: 10,
        energy: 60, reason: 'Clean dive', mode: 'Training', system: 'AIDA', assist: true, entryReserve: 100,
        trace: d.trace, film: d.film, kit: { ...d.kit, suitMm: 3, beltKg: 2, neckKg: 0 }, weather: { water: 27 } }
      return { ...l, legs: legTimes(l) }
    })))`], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8', maxBuffer: 1 << 26 }))
  await a.goto(origin + '/docs/')
  await a.evaluate((logs: string) => {
    const s = JSON.parse(localStorage.getItem('abyss.game.v1'))
    localStorage.setItem('abyss.game.v1', JSON.stringify({ ...s, logs: JSON.parse(logs) }))
  }, JSON.stringify([{ ...swims[0], when: 3000 }, { ...swims[1], when: 2000 }]))
  await a.goto(origin + '/docs/?entry#logbook')
  await a.locator('.logRow').first().click()
  const section = () => a.locator('.pairedMoment').innerText()
  const compared = await section()
  await b.goto(origin + '/docs/')
  await b.evaluate((row: string) => {
    const s = JSON.parse(localStorage.getItem('abyss.game.v1'))
    s.logs.unshift(JSON.parse(row))
    localStorage.setItem('abyss.game.v1', JSON.stringify({ ...s, credits: 4321 }))
  }, JSON.stringify({ ...swims[0], when: 4000, site: 1 }))
  await a.waitForFunction(() => document.querySelector('#balance').textContent === '4,321')
  for (const [button, name] of [[0, 'This dive'], [1, 'Previous']] as const) {
    await a.locator('.pairedMoment [data-do^=momentReplay]').nth(button).click()
    await a.locator('#game canvas').first().waitFor()
    const shown = await a.locator('#game').innerText()
    assert.match(shown, /Dean’s Blue Hole/)
    assert(shown.toLowerCase().includes(name.toLowerCase()), name)
    await a.keyboard.press('Escape')
    await a.locator('.pairedMoment').waitFor()
    assert.equal(await section(), compared)
  }
  assert.deepEqual(errors, [])
  console.log('PASS · Logbook comparisons keep both dives and return to their entry')
  // Finish a dive in each tab. The scorecard left open in the first must
  // still replay and describe its own dive.
  const finish = async (page, code: string) => {
    await page.goto(origin + '/docs/?dive=' + code + '#surface-0?code=' + code + '&target=10')
    await page.locator('#game canvas').first().waitFor()
    await page.locator('#thrust').waitFor()
    await page.waitForTimeout(1500)
    await page.locator('body').press('Space')
    // Turn early and skip the signals. Any scored dive will do.
    for (let i = 0; i < 90 && !await page.locator('#sheet.diveResult').isVisible(); i++) {
      for (const k of ['KeyT', 'Space', 'Digit1', 'Digit2', 'Digit3']) await page.keyboard.press(k, { delay: 60 })
      await page.waitForTimeout(400)
    }
    await page.locator('#sheet.diveResult').waitFor()
  }
  const card = () => a.locator('#sheet').evaluate((el: HTMLElement) =>
    [...el.querySelectorAll('h2, .diveMoment, .readings, .legCard')].map(x => x.textContent).join('|'))
  await finish(a, 'CWTB')
  await a.bringToFront()
  const mine = await card()
  await finish(b, 'FIM')
  const both = await a.evaluate(() => JSON.parse(localStorage.getItem('abyss.game.v1')).logs.map(l => l.code))
  assert.deepEqual(both.slice(0, 2), ['FIM', 'CWTB'])
  await a.bringToFront()
  assert.equal(await card(), mine)
  await a.locator('#sheet [data-do^=momentReplay]').first().click()
  await a.locator('#game canvas').first().waitFor()
  assert.match(await a.locator('#game').innerText(), /CWTB/)
  assert.doesNotMatch(await a.locator('#game').innerText(), /FIM/)
  await a.keyboard.press('Escape')
  await a.locator('#sheet.diveResult').waitFor()
  assert.equal(await card(), mine)
  assert.deepEqual(errors, [])
  console.log('PASS · An open scorecard and its highlight replay keep their dive')
} finally {
  await browser.close()
}
