// Cold links must skip unused home photos, even if the game module
// arrives late. A pause and return can still open the full home scene.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { sites } from '../src/world.ts'

const engine = process.argv[3] || 'chromium'
assert(['chromium', 'webkit'].includes(engine))
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 5091)
const browsers = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const browser = await browsers[engine].launch({
  headless: true,
  executablePath: engine === 'webkit' ? process.env.WEBKIT_BIN : process.env.CHROME_BIN,
  ...(engine === 'chromium' && {
    args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input',
      '--disable-background-networking', '--enable-unsafe-swiftshader'],
  }),
})
const start = origin + '/docs/?silent=1'
const menuArt = /^(?:deans|coast0|locations|places\d+)\.webp$/
try {
  for (const [hash, id] of [['surface-24?code=CWT&target=10', 24], ['float-40', 40], ['', 0]] as const) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block',
    })
    await page.addInitScript(() => {
      const mute = () => { throw Error('Unexpected audio during a silent page load') }
      for (const name of ['AudioContext', 'webkitAudioContext', 'Audio'])
        Object.defineProperty(window, name, { value: class { constructor() { mute() } } })
      HTMLMediaElement.prototype.play = mute
      if (window.speechSynthesis) window.speechSynthesis.speak = mute
    })
    let offline = false
    const seen = new Set<string>(), errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', async r => {
      const url = new URL(r.request().url())
      if (offline && url.pathname.endsWith('/game.js')) return r.abort()
      if (url.origin !== origin) return r.abort()
      if (url.pathname.endsWith('/game.js')) await new Promise(resolve => setTimeout(resolve, 150))
      seen.add(url.pathname.split('/').pop())
      await r.continue()
    })
    await page.goto(start + (hash ? '#' + hash : ''), { timeout: 60000 })
    if (hash) {
      const ready = page.locator('#game #hud:not([inert]) [data-do="pause"]')
      await ready.waitFor({ timeout: 60000 })
      await page.locator('#game .loading').waitFor({ state: 'detached' })
      assert.deepEqual([...seen].filter(path => menuArt.test(path)), [], hash)
      assert.equal(await page.locator('#upcomingCoast[href]').count(), 0)
      await ready.tap()
      await page.locator('dialog[open] [data-do="end"]').tap()
    } else {
      assert(await page.locator('link[rel="preload"][href$="deans.webp"]').count())
      assert(seen.has('deans.webp'))
      await page.locator('#welcome [data-do="guided"]').waitFor()
      await page.locator('#welcome [data-do="simulator"]').tap()
    }
    await page.locator('#home [data-do="start"]').waitFor()
    const name = await page.locator('#name').innerText()
    assert.equal(name.replace(/\s+/g, ' '), sites[id].name)
    assert((await page.locator('#destinations .thumb').count()) >= 5)
    await page.waitForFunction(() => document.documentElement.classList.contains('openingLink') === false)
    if (!hash) {
      // A failed home download must also offer Retry and must never show
      // the inactive advanced menu before the profile has been read.
      offline = true
      await page.goto(start + '&first=1')
      await page.locator('#retryLink').waitFor()
      assert(!await page.locator('#menu').isVisible())
      offline = false
      await page.locator('#retryLink').tap()
      await page.locator('#hero [data-do="start"]').waitFor()
      // A bad link must leave the normal home controls reachable.
      await page.goto(start + '&invalid=1#surface-99999')
      await page.locator('#home [data-do="start"]').waitFor()
      assert.equal(await page.locator('#game').isVisible(), false)
      offline = true
      const records = start + '&retry=1#records'
      await page.goto(records)
      offline = false
      await page.locator('#retryLink').tap()
      await page.locator('#page').waitFor()
      assert.equal(page.url(), records)
      assert.equal(await page.locator('#retryLink').count(), 0)
    }
    assert.deepEqual(errors, [])
    console.log('PASS ·', engine, hash || 'home and invalid link', '·', sites[id].name)
    await page.close()
  }
} finally {
  await browser.close()
}
