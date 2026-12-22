// Optional integration check against a local preview, set up like
// webgl-loss.ts. Swims two real dives, which takes a few minutes without a GPU.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const port = Number(process.argv[2] || 5091)
const origin = 'http://127.0.0.1:' + port
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_BIN, args: ['--mute-audio', '--enable-unsafe-swiftshader'],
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
  await a.locator('[data-do=momentReplay]').click()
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
