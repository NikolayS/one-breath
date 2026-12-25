// Optional browser check of the first seconds underwater, on the current
// source. A photograph or a shader that reaches the GPU after the countdown
// starts can stop the picture just as the lens goes under. Count those
// events instead of milliseconds, so a busy computer can't change the result.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { fresh } from '../src/equipment.ts'
import { key as profileKey } from '../src/profile.ts'
import { bundle, entries } from '../tools/bundle.ts'

const browsers = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const engine = process.argv[2] || 'chromium'
assert(['webkit', 'chromium'].includes(engine))
const origin = 'http://127.0.0.1:5091'
const root = resolve(import.meta.dir, '../docs')
const game = await bundle(entries.game)
const browser = await browsers[engine].launch(engine === 'webkit' ? {
  headless: true, executablePath: process.env.WEBKIT_BIN,
} : {
  headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input',
    '--disable-background-networking', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
// Pool, the two San Diego coasts, Catalina, Angelita and Dahab.
const dives = [[4, 'DYN', 50], [31, 'CWT', 20], [30, 'CWT', 15], [39, 'CWT', 20], [2, 'CWT', 20], [1, 'CWT', 20]]
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname === '/build/game.js') return route.fulfill({ contentType: 'text/javascript', body: game })
    const file = resolve(root, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname))
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.fulfill({ status: 404 })
    return route.fulfill({ path: file })
  })
  await context.addInitScript(([key, profile]) => {
    const block = () => { throw Error('Audio output disabled in this check') }
    for (const name of ['AudioContext', 'webkitAudioContext', 'Audio'])
      Object.defineProperty(window, name, { value: class { constructor() { block() } } })
    HTMLMediaElement.prototype.play = block
    if (window.speechSynthesis) window.speechSynthesis.speak = block
    localStorage.setItem(key, profile)
    const log: string[] = (window as any).gpuWork = []
    const gl = WebGL2RenderingContext.prototype as any
    for (const name of ['texImage2D', 'texSubImage2D', 'linkProgram']) {
      const original = gl[name]
      gl[name] = function (...args: any[]) {
        const picture = args.find(a => a && typeof a === 'object' && (a.naturalWidth || a.width) >= 256)
        if (name === 'linkProgram') log.push('shader')
        else if (picture) log.push((picture.naturalWidth || picture.width) + ' px photograph')
        return original.apply(this, args)
      }
    }
  }, [profileKey, JSON.stringify({ ...fresh(), quality: 'Low', sound: false, soundChosen: true })])
  for (const [site, code, target] of dives) {
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(origin + `/?silent=1#setup?site=${site}&code=${code}&target=${target}&system=AIDA`)
    await page.locator('#sheet [data-do=applystart]').click()
    for (const attempt of ['first', 'second']) {
      await page.locator('#hud.ready').waitFor()
      await page.waitForFunction(() => !document.querySelector('.awaitScenery'))
      // Wait until the last photograph has arrived, then start the count.
      await page.waitForLoadState('networkidle')
      let sent = -1
      while (sent !== (sent = await page.evaluate(() => (window as any).gpuWork.length))) await page.waitForTimeout(400)
      assert(sent > 0, 'The check has to see the uploads during setup')
      await page.evaluate(() => { (window as any).gpuWork.length = 0 })
      await page.keyboard.press('Space')
      await page.locator('#hud.count').waitFor()
      await page.waitForFunction(() => !document.querySelector('#hud')!.matches('.count, .ready'))
      await page.keyboard.down('Space')
      await page.waitForFunction(() => /0:0[1-9]|^0?[1-9]/.test(document.querySelector('#timer')!.textContent))
      await page.waitForTimeout(500)
      await page.keyboard.up('Space')
      const late = await page.evaluate(() => (window as any).gpuWork)
      assert.deepEqual(late, [], `Site ${site} ${code}, ${attempt} dive`)
      if (attempt === 'first') {
        await page.keyboard.press('p')
        await page.locator('#sheet [data-do=restart]').click()
      }
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
  await context.close()
} finally {
  await browser.close()
}
console.log(engine, '· no photograph or shader arrived late in', 2 * dives.length, 'dives at', dives.length, 'sites')
