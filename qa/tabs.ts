// Optional integration check against a local preview, set up like
// webgl-loss.ts. Two tabs share a save and an open logbook.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const port = Number(process.argv[2] || 5091)
const origin = 'http://127.0.0.1:' + port
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-audio-output', '--disable-speech-api'] })
const picture = 'data:image/jpeg;base64,AAAA'
const dive = (target: number, when: number) => ({
  code: 'CWTB', site: 0, card: 'white', target, result: target, time: 40, points: target, credits: 10, energy: 60,
  when, reason: 'Clean dive', mode: 'Training', system: 'AIDA', trace: [[0, 0, 100], [20, target, 80], [40, 0, 60]],
})
try {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript((save: string) => {
    if (!localStorage.getItem('abyss.game.v1')) {
      localStorage.setItem('abyss.game.v1', save)
      localStorage.setItem('abyss.survey.v1.0-0', 'data:image/jpeg;base64,BBBB')
    }
    const count = window as unknown as { writes: number }
    count.writes = 0
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'abyss.game.v1') count.writes++
      return write.call(this, k, v)
    }
  }, JSON.stringify({ sound: false, soundChosen: true, logs: [dive(12, 2000), dive(11, 1000)],
    surveys: { '0-0': { stars: 1, when: 1, depth: 2 } } }))
  const errors: string[] = []
  const open = async (hash: string) => {
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(origin + '/docs/' + hash)
    return page
  }
  const a = await open(''), b = await open('')
  for (const page of [a, b]) await page.locator('#kitLine button').first().waitFor()
  const writes = async () => await a.evaluate('writes') + await b.evaluate('writes')
  await a.waitForTimeout(500)
  const before = await writes()
  await a.waitForTimeout(1500)
  assert.equal(await writes(), before, 'Idle home screens must not keep saving')
  console.log('PASS · Idle tabs stay quiet after', before, 'saves')

  // Open the 11 m dive, then let the other tab add a newer one.
  await b.goto(origin + '/docs/#logbook')
  await b.locator('.logRow').nth(1).click()
  const profile = await a.evaluate(() => JSON.parse(localStorage.getItem('abyss.game.v1')))
  profile.logs.unshift(dive(13, 3000))
  await a.evaluate((save: string) => localStorage.setItem('abyss.game.v1', save),
    JSON.stringify({ ...profile, credits: 4321 }))
  await b.waitForFunction(() => document.querySelector('#balance').textContent === '4,321')
  await b.locator('#sheet [data-do=close]').first().click()
  await b.locator('.logRow').nth(1).click()
  assert.match(await b.locator('#sheet').innerText(), /11 m/)
  await b.locator('#sheet [data-do=close]').first().click()
  console.log('PASS · Open logbook rows keep their dives')

  // A backup from someone with another album.
  await a.goto(origin + '/docs/#settings')
  await a.setInputFiles('#backupFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
    app: 'one-breath', version: 1, savedAt: 1, photos: { '1-0': picture },
    profile: { credits: 77, logs: [], surveys: { '1-0': { stars: 4, when: 1, depth: 2 } } } })) })
  await a.locator('#restoreNow').click()
  await b.waitForFunction(() => document.querySelector('#balance').textContent === '77')
  assert.deepEqual(await a.evaluate(() => Object.keys(localStorage).filter(k => k.includes('.survey.'))), ['abyss.survey.v1.1-0'])
  await a.goto(origin + '/docs/#explore/album')
  await a.locator('.album').waitFor()
  assert.equal(await a.locator('.album .photoOpen').count(), 1)
  assert.deepEqual(errors, [])
  console.log('PASS · Restoring replaces the photo album in both tabs')
} finally {
  await browser.close()
}
