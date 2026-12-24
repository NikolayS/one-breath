// Optional browser integration test. Real Web Audio nodes, no audio device.
// Run with bun qa/audio-return.ts [webkit|chromium] and Playwright installed.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'

const browsers = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const engine = process.argv[2] || 'chromium'
assert(['webkit', 'chromium'].includes(engine))
const origin = 'http://127.0.0.1:5091'
const root = resolve(import.meta.dir, '../docs')
const browser = await browsers[engine].launch({
  headless: true,
  executablePath: engine === 'webkit' ? process.env.WEBKIT_BIN : process.env.CHROME_BIN,
  ...(engine === 'chromium' && {
    args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output',
      '--disable-audio-input', '--disable-background-networking', '--enable-unsafe-swiftshader'],
  }),
})
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  })
  await context.route('**/*', route => {
    const u = new URL(route.request().url())
    const file = resolve(root, u.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(u.pathname))
    if (u.origin !== origin || !file.startsWith(root + sep)) return route.abort()
    return route.fulfill({ path: file })
  })
  await context.addInitScript(() => {
    const test = (window['outputTest'] = {
      hidden: false, frozen: false, failed: false, blocked: false,
      state: 'running', gain: 0, opened: 0, resets: 0, resumes: 0,
    })
    Object.defineProperty(document, 'hidden', { get: () => test.hidden })
    class OfflineOutput {
      constructor() {
        const graph = new OfflineAudioContext(2, 128, 44100)
        test.opened++
        test.state = 'running'
        test.frozen = false
        let master = true, last = 0
        return new Proxy(graph, {
          set(target, key, value) { return Reflect.set(target, key, value) },
          get(target, key) {
            if (key === 'state') return test.state
            if (key === 'currentTime') {
              if (!test.frozen && test.state === 'running') last = performance.now() / 1000
              return last
            }
            if (key === 'suspend') return async () => {
              test.resets++
              if (!test.failed) test.state = 'suspended'
            }
            if (key === 'resume') return async () => {
              test.resumes++
              if (test.blocked) throw Error('Touch required')
              test.state = 'running'
              test.frozen = false
            }
            if (key === 'close') return async () => {}
            if (key === 'createGain' && master) return () => {
              master = false
              const node = target.createGain()
              // Keep the AudioParam wrapper alive across WebKit GC.
              const param = window['masterParam'] = node.gain
              const ramp = param.setTargetAtTime.bind(param)
              param.setTargetAtTime = (level, time, scale) => {
                test.gain = level
                return ramp(level, time, scale)
              }
              return node
            }
            const value = target[key]
            return typeof value === 'function' ? value.bind(target) : value
          },
        })
      }
    }
    for (const name of ['AudioContext','webkitAudioContext'])
      Object.defineProperty(window, name, { value: OfflineOutput, configurable: true })
    HTMLMediaElement.prototype.play = () => { throw Error('Media playback forbidden in QA') }
    if (window.speechSynthesis) window.speechSynthesis.speak = () => { throw Error('Speech forbidden in QA') }
  })
  const page = await context.newPage()
  page.setDefaultTimeout(40000)
  page.on('console', msg => { if (msg.type() === 'error') console.log(msg.text().slice(0, 120)) })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const read = () => page.evaluate(() => window['outputTest'])
  const background = () => page.evaluate(() => {
    const t = window['outputTest']
    t.hidden = true
    t.state = 'interrupted'
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pagehide'))
  })
  const foreground = () => page.evaluate(() => {
    window['outputTest'].hidden = false
    window.dispatchEvent(new Event('pageshow'))
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
  })
  for (const hash of ['surface-0?code=CWTB&target=10', 'float-2', 'ascent?site=1&code=CWT&target=80&system=AIDA']) {
    // Keep stored mute choices from one case out of the next.
    await page.goto(origin + '/?test=' + hash.split('?')[0] + '#' + hash)
    const speaker = page.locator('#game :is([data-do=audioGame], #playSound)')
    await speaker.waitFor()
    const initial = await read()
    assert(initial.gain > 0, JSON.stringify({ initial, errors, toast: await page.locator('#toast').textContent() }))
    await background()
    const parked = await read()
    assert.equal(parked.gain, 0, JSON.stringify({ hash, parked, errors, initial, hidden: await page.evaluate(() => document.hidden) }))
    await foreground()
    assert.equal((await read()).state, 'running')
    assert((await read()).gain > 0)
    await page.evaluate(() => { window['outputTest'].frozen = true })
    await page.waitForFunction(() => window['outputTest'].resets && !window['outputTest'].frozen)
    assert.equal((await read()).opened, 1)
    if (hash.startsWith('surface')) {
      await page.evaluate(() => { Object.assign(window['outputTest'], { failed: true, frozen: true }) })
      const retry = page.getByRole('button', { name: 'Tap to resume sound' })
      await retry.waitFor()
      if (process.env.QA_CAPTURE) await page.screenshot({ path: process.env.QA_CAPTURE })
      await retry.tap()
      assert.equal((await read()).opened, 2)
      assert((await read()).gain > 0)
      await page.locator('#thrust').tap()
      await background()
      await foreground()
      await page.locator('[data-do=resume]').waitFor()
      assert.equal((await read()).gain, 0)
      await page.locator('[data-do=resume]').tap()
      assert((await read()).gain > 0)
    } else {
      await background()
      await page.evaluate(() => { window['outputTest'].blocked = true })
      await foreground()
      await page.locator('.audioWaiting').waitFor()
      if (hash.startsWith('float')) {
        await page.evaluate(() => { window['outputTest'].blocked = false })
        await page.touchscreen.tap(190, 340)
      } else {
        await speaker.tap()
        assert.equal((await read()).opened, 2)
      }
      await page.waitForFunction(() => !document.querySelector('.audioWaiting'))
      assert.equal((await read()).state, 'running')
    }
    if (hash.startsWith('float')) await page.keyboard.press('m')
    else await speaker.tap()
    assert.equal((await read()).gain, 0)
    const before = await read()
    await background()
    await foreground()
    assert.equal((await read()).gain, 0)
    assert.equal((await read()).resumes, before.resumes)
    await page.evaluate(() => localStorage.clear())
    assert.deepEqual(errors, [])
    console.log('PASS', engine, hash, before)
  }
} finally {
  await browser.close()
}
