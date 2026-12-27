// Optional integration check against a local preview, set up like
// webgl-loss.ts. Damaged saves and restores when browser storage is full.
// One part swims a real dive, which takes a minute or more without a GPU.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const port = Number(process.argv[2] || 5091)
const origin = 'http://127.0.0.1:' + port
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-audio-output', '--disable-speech-api', '--enable-unsafe-swiftshader'] })
const errors: string[] = []
const dive = (target: number, when: number) => ({
  code: 'CWTB', site: 0, card: 'white', target, result: target, time: 40, points: target, credits: 10, energy: 60,
  when, reason: 'Clean dive', mode: 'Training', system: 'AIDA', trace: [[0, 0, 100], [20, target, 80], [40, 0, 60]],
})
try {
  // Fill storage so a small new save fits but a copy of the damaged one doesn't.
  const broken = '{"credits":9,"logs":[' + ' '.repeat(40000)
  const fresh = async (setup: (args) => void, args: unknown, options = {}) => {
    const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true, ...options })
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(origin + '/docs/assets/three.LICENSE.txt')
    await page.evaluate(setup, args)
    return page
  }
  const fill = ({ save, free }: { save: string, free: number }) => {
    localStorage.setItem('abyss.game.v1', save)
    let used = ''
    for (let step = 4 << 20; step >= 1; step >>= 1) {
      try {
        localStorage.setItem('filler', used + 'x'.repeat(step))
        used += 'x'.repeat(step)
      } catch {}
    }
    localStorage.setItem('filler', used.slice(free))
  }
  const main = page => page.evaluate(() => localStorage.getItem('abyss.game.v1'))
  const c = await fresh(fill, { save: broken, free: 12000 })
  await c.goto(origin + '/docs/')
  await c.locator('#damagedCopy').waitFor()
  assert.equal(await main(c), broken)
  await c.reload()
  await c.locator('#damagedCopy').waitFor()
  assert.equal(await main(c), broken, 'Still there after a reload')
  const [saved] = await Promise.all([c.waitForEvent('download'), c.locator('#damagedCopy').click()])
  assert.equal(readFileSync(await saved.path(), 'utf8'), broken)
  assert.equal(await main(c), broken, 'A download alone must not release it')
  await c.locator('#damagedDone').click()
  assert.equal(JSON.parse(await main(c)).credits, 1250)
  await c.context().close()
  console.log('PASS · A damaged save stays put until the player has it')

  // Leaving a dive open stores its fatigue, but never in a damaged save.
  const quiet = { sound: false, soundChosen: true, quality: 'Low' }
  const partly = JSON.stringify({ ...quiet, credits: 9, logs: ' '.repeat(40000) })
  // Without a GPU the page stands still while the scene is built, longest in
  // a large window. Nothing can be found or pressed until then.
  const e = await fresh(fill, { save: partly, free: 12000 }, { viewport: { width: 400, height: 300 } })
  e.setDefaultTimeout(90000)
  await e.goto(origin + '/docs/#surface-0?code=CWTB&target=10')
  await e.locator('#thrust').waitFor()
  await e.waitForTimeout(1500)
  await e.locator('body').press('Space')
  // Hold on through the countdown, as a player does. The prompts are worded
  // for touch in a small window, so follow the dive's own clock and depth.
  await e.locator('#hud:not(.ready)').waitFor()
  await e.keyboard.down('Space')
  await e.waitForFunction(() => {
    const [minutes, seconds] = document.querySelector('#timer').textContent.split(':').map(Number)
    return minutes * 60 + seconds >= 3 && parseFloat(document.querySelector('#value').textContent) >= 2
  })
  await e.keyboard.up('Space')
  assert(await main(e) === partly, 'A dive must not touch a damaged save')
  await e.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  assert(await main(e) === partly, 'A dive left open must not touch a damaged save')
  // The same dive does leave its fatigue in a healthy save.
  await e.evaluate((save: string) => localStorage.setItem('abyss.game.v1', save), JSON.stringify({ ...quiet, credits: 9 }))
  await e.goto(origin + '/docs/assets/three.LICENSE.txt')
  assert(JSON.parse(await main(e)).recovery?.deficit > 0, 'The dive was under way')
  await e.context().close()
  console.log('PASS · A dive left open leaves a damaged save alone')

  // The same full storage for a restore with a replay in it.
  const film = Array.from({ length: 600 }, (_, i) => [i * 50, 100, 0, 900, 0, 0, i < 300 ? 0 : i < 599 ? 2 : 6, 0, 0, i * 5, 1, 0, 0])
  const trace = Array.from({ length: 112 }, (_, i) => [i / 4, i / 12, 100 - i / 4])
  const file = { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
    app: 'one-breath', version: 1, savedAt: 1, photos: {},
    profile: { credits: 9988, logs: [{ ...dive(12, 5000), film, trace }], surveys: {} } })) }
  for (const free of [8000, 200000]) {
    const d = await fresh(fill, { save: JSON.stringify({ credits: 555, sound: false, soundChosen: true }), free })
    await d.goto(origin + '/docs/#settings')
    await d.locator('#saveBackup').waitFor()
    const old = await main(d)
    await d.setInputFiles('#backupFile', file)
    await d.locator('#restoreNow').waitFor()
    const tight = free < 10000
    assert.equal(await d.locator('#omitted').count(), tight ? 1 : 0)
    if (tight) assert.match(await d.locator('#omitted').innerText(), /1 replay/)
    assert.equal(await main(d), old, 'Nothing changes before the player agrees')
    await d.locator('#restoreNow').click()
    await d.waitForFunction(() => document.querySelector('#balance').textContent === '9,988')
    assert.match(await d.locator('#toast').innerText(), tight ? /without 1 replay/ : /^Progress restored$/)
    await d.reload()
    await d.waitForFunction(() => document.querySelector('#balance').textContent === '9,988')
    const [log] = JSON.parse(await main(d)).logs
    assert.equal(log.film?.length || 0, tight ? 0 : 600)
    if (!tight) assert.equal(log.trace.length, 112)
  }
  // Keep both, with a replay on either side. Little room for the second one.
  const mine = { credits: 1260, ...quiet, logs: [{ ...dive(11, 9000), film, trace }] }
  for (const free of [8000, 200000]) {
    const m = await fresh(fill, { save: JSON.stringify(mine), free })
    await m.goto(origin + '/docs/#settings')
    await m.locator('#saveBackup').waitFor()
    const before = await main(m), tight = free < 10000
    await m.setInputFiles('#backupFile', file)
    await m.locator('#keepBoth').waitFor()
    assert.equal(await m.locator('#leftOut').count(), tight ? 1 : 0)
    if (tight) {
      assert.match(await m.locator('#leftOut').innerText(), /1 replay.*keep both files/s)
      assert.equal(await m.locator('#keepBoth').innerText(), 'Keep both without them')
    }
    if (process.env.PICTURES) await m.screenshot({ path: process.env.PICTURES + '/keep-both-' + (tight ? 'tight' : 'roomy') + '.png' })
    // The progress here can still be saved first, with its replay.
    const [first] = await Promise.all([m.waitForEvent('download'), m.locator('#saveFirst').click()])
    const original = JSON.parse(readFileSync(await first.path(), 'utf8'))
    assert.deepEqual(original.profile.logs.map(l => [l.when, l.film.length]), [[9000, 600]])
    assert.equal(await main(m), before, 'Nothing changes before the player agrees')
    await m.locator('#keepBoth').click()
    await m.waitForFunction(() => /together/.test(document.querySelector('#toast').textContent))
    assert.match(await m.locator('#toast').innerText(), tight ? /without 1 replay/ : /^Your progress is together$/)
    await m.reload()
    await m.waitForFunction(() => document.querySelector('#balance').textContent !== '0')
    const { logs } = JSON.parse(await main(m))
    assert.deepEqual(logs.map(l => [l.when, l.film?.length || 0]), [[9000, 600], [5000, tight ? 0 : 600]])
    if (tight) {
      // The same file again: still no room, and it still says so.
      await m.goto(origin + '/docs/#settings')
      await m.setInputFiles('#backupFile', file)
      assert.match(await m.locator('#leftOut').innerText(), /1 replay/)
    }
    await m.context().close()
  }
  assert.deepEqual(errors, [])
  console.log('PASS · A restore or a join names what is left out before changing anything')
} finally {
  await browser.close()
}
