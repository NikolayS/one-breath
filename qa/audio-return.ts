// Optional browser integration test on the current source. Real Web Audio
// nodes, no audio device.
// Run with bun qa/audio-return.ts [webkit|chromium] and Playwright installed.
// Add part of a name below, such as "float" or "wide", to run a single case.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import { bundle, entries } from '../tools/bundle.ts'

const browsers = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const engine = process.argv[2] || 'chromium'
assert(['webkit', 'chromium'].includes(engine))
const origin = 'http://127.0.0.1:5091'
const root = resolve(import.meta.dir, '../docs')
const game = await bundle(entries.game)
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
    if (u.pathname === '/build/game.js') return route.fulfill({ contentType: 'text/javascript', body: game })
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 })
  })
  await context.addInitScript(() => {
    const test = (window['outputTest'] = {
      hidden: false, frozen: false, failed: false, blocked: false, clockReads: 0,
      state: 'running', gain: 0, opened: 0, resets: 0, resumes: 0, denyOpen: true, attempts: 0,
      call: false, frame: false, hiddenAttempts: 0,
    })
    // Count clock readings by the scene's own frames, not by the watchdog.
    const draw = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = run => draw(time => {
      test.frame = true
      try { run(time) } finally { test.frame = false }
    })
    const session = Object.assign(new EventTarget(), { state: 'active' })
    Object.defineProperty(navigator, 'audioSession', { value: session })
    // Simulated switches must still let WebKit hide a real outgoing page.
    Object.defineProperty(document, 'hidden', { get: () => test.hidden || document.visibilityState === 'hidden' })
    // A buoy link opened in the background comes to the front as the
    // HUD is built, before the scene can listen for visibility changes.
    if (location.search === '?test=surface') {
      test.hidden = true
      const opening = new MutationObserver(() => {
        if (!document.querySelector<HTMLElement>('#game #hud')?.inert) return
        opening.disconnect()
        test.hidden = false
        document.dispatchEvent(new Event('visibilitychange'))
      })
      opening.observe(document, { childList: true, subtree: true })
    }
    class OfflineOutput {
      constructor() {
        if (document.hidden) test.hiddenAttempts++
        test.attempts++
        if (test.denyOpen) throw new DOMException('Device unavailable', 'NotAllowedError')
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
              if (test.frame) test.clockReads++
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
              if (test.call) return new Promise(() => {})
              test.state = 'running'
              if (!test.failed) test.frozen = false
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
  const phone = { width: 390, height: 800 }, wide = { width: 844, height: 390 }
  for (const [name, hash, size] of [
    ['surface', 'surface-0?code=CWTB&target=10', phone],
    ['wide surface', 'surface-0?code=CWTB&target=10', wide],
    ['float', 'float-2', phone],
    ['ascent', 'ascent?site=1&code=CWT&target=80&system=AIDA', phone],
  ] as const) {
    if (process.argv[3] && !name.includes(process.argv[3])) continue
    await page.setViewportSize(size)
    const water = [Math.round(size.width * 0.487), Math.round(size.height * 0.425)] as const
    // Keep stored mute choices from one case out of the next.
    const diagnostic = name === 'wide surface'
    await page.goto(origin + '/?test=' + name.replace(' ', '-') + (diagnostic ? '&check=phone' : '') + '#' + hash)
    const speaker = page.locator('#game :is([data-do=audioGame], #playSound)')
    // The top of a dive has no room for the speaker on a phone, unless the
    // sound is lost. To mute, the player pauses.
    const onPause = size === phone && name !== 'ascent'
    const switchSound = async (on: boolean) => {
      if (!onPause) return speaker.tap()
      assert(!await speaker.isVisible(), 'A working speaker takes room from the name of the place')
      const menu = page.locator('dialog[open] [data-do=resume]')
      if (!await menu.isVisible()) await page.locator('#hud [data-do=pause]').tap()
      await menu.waitFor()
      await page.locator('#audio').tap()
      assert.equal(await page.locator('#audio').isChecked(), on)
      assert.equal((await read()).gain, 0, 'The water must wait for Resume')
      await menu.tap()
      await menu.waitFor({ state: 'hidden' })
    }
    await speaker.waitFor()
    const retry = page.getByRole('button', { name: 'Tap to resume sound' })
    await retry.waitFor()
    assert.equal(await retry.textContent(), 'Resume sound')
    // The instruments are painted once under the loading screen.
    await page.locator('#game .loading').waitFor({ state: 'detached' })
    assert.equal(await retry.evaluate(button => {
      const box = button.getBoundingClientRect()
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return button.contains(top) ? '' : top?.outerHTML.slice(0, 120) ?? 'nothing'
    }), '', 'Recovery must be visible and tappable')
    assert.equal((await read()).opened, 0)
    assert.equal((await read()).hiddenAttempts, 0, 'Opening the device in a background tab')
    await page.evaluate(() => { window['outputTest'].denyOpen = false })
    if (hash.startsWith('float')) await page.touchscreen.tap(...water)
    else await retry.tap()
    await retry.waitFor({ state: 'hidden' })
    const initial = await read()
    assert.equal(initial.opened, 1)
    assert(initial.gain > 0, JSON.stringify({ initial, errors, toast: await page.locator('#toast').textContent() }))
    await background()
    const parked = await read()
    assert.equal(parked.gain, 0, JSON.stringify({ hash, parked, errors, initial, hidden: await page.evaluate(() => document.hidden) }))
    await foreground()
    assert.equal((await read()).state, 'running')
    assert((await read()).gain > 0)
    // The page restores while still hidden. Simulate a missing second
    // visibility event and a late window focus after the app switch.
    await background()
    await page.evaluate(() => {
      window.dispatchEvent(new Event('pageshow'))
      window.dispatchEvent(new Event('focus'))
    })
    assert.equal((await read()).gain, 0)
    await page.evaluate(() => {
      window['outputTest'].hidden = false
      window.dispatchEvent(new Event('focus'))
    })
    const restored = await read()
    assert.equal(restored.state, 'running')
    assert(restored.gain > 0 && restored.opened === initial.opened)
    await foreground()
    assert.equal((await read()).resumes, restored.resumes)
    await page.evaluate(() => { window['outputTest'].frozen = true })
    await page.waitForFunction(() => window['outputTest'].resets && !window['outputTest'].frozen)
    assert.equal((await read()).opened, 1)
    // Lose the previous context while hidden. The OS still owns the
    // output when the window returns, then the first new open fails.
    await background()
    await page.evaluate(() => {
      Object.assign(window['outputTest'], { state: 'closed', denyOpen: true })
      Object.assign(navigator['audioSession'], { state: 'interrupted' })
    })
    const prior = await read()
    await foreground()
    await retry.waitFor()
    assert.equal((await read()).attempts, prior.attempts)
    await page.evaluate(() => {
      const session = navigator['audioSession']
      Object.assign(session, { state: 'active' })
      session.dispatchEvent(new Event('statechange'))
    })
    assert.equal((await read()).attempts, prior.attempts + 1)
    await retry.tap()
    assert.equal((await read()).gain, 0)
    await page.evaluate(() => { window['outputTest'].denyOpen = false })
    if (hash.startsWith('surface')) await page.touchscreen.tap(...water)
    else await retry.tap()
    await retry.waitFor({ state: 'hidden' })
    assert.equal((await read()).opened, 2)
    assert((await read()).gain > 0)
    // A visible window can lose its device without a page transition.
    // Pair each focus with a real window blur. Focus inside the toolbar
    // and duplicate focus events must leave the retry to the player.
    const switchWindow = (state: string, denyOpen: boolean) => page.evaluate(({ state, denyOpen }) => {
      window.dispatchEvent(new Event('blur'))
      Object.assign(window['outputTest'], { state, denyOpen })
      window.dispatchEvent(new Event('focus'))
      return { ...window['outputTest'] }
    }, { state, denyOpen })
    // The audio session may be released without a statechange event
    // after the page has already returned to the foreground.
    await background()
    const preCall = await read()
    await page.evaluate(() => {
      window['outputTest'].state = 'closed'
      Object.assign(navigator['audioSession'], { state: 'interrupted' })
    })
    await foreground()
    await retry.waitFor()
    assert.equal((await read()).attempts, preCall.attempts)
    await page.evaluate(() => { Object.assign(navigator['audioSession'], { state: 'active' }) })
    await retry.waitFor({ state: 'hidden', timeout: 5000 })
    const afterCall = await read()
    assert.equal(afterCall.attempts, preCall.attempts + 1)
    assert(afterCall.gain > 0 && afterCall.state === 'running')
    // Keep the scene moving while a call owns the device. An apparently
    // running clock must receive no mix updates until the call ends.
    const atCall = await page.evaluate(() => {
      const session = navigator['audioSession']
      Object.assign(session, { state: 'interrupted' })
      session.dispatchEvent(new Event('statechange'))
      Object.assign(window['outputTest'], { frozen: true, call: true })
      return window['outputTest'].clockReads
    })
    await page.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    })
    assert.equal((await read()).clockReads, atCall)
    await page.evaluate(() => {
      const session = navigator['audioSession']
      Object.assign(window['outputTest'], { frozen: false, call: false })
      Object.assign(session, { state: 'active' })
      session.dispatchEvent(new Event('statechange'))
    })
    await page.waitForFunction(reads => window['outputTest'].clockReads > reads, atCall)
    assert.equal((await read()).opened, afterCall.opened)
    // iOS can forget to report the end of a call or of an app switch. The game
    // has to say that it is silent, and one tap on it has to reach the browser.
    await page.evaluate(() => {
      const session = navigator['audioSession']
      Object.assign(session, { state: 'interrupted' })
      session.dispatchEvent(new Event('statechange'))
      Object.assign(window['outputTest'], { state: 'interrupted', call: true })
    })
    await retry.waitFor()
    const forgotten = await read()
    await page.evaluate(() => { window['outputTest'].call = false })
    if (hash.startsWith('ascent')) await page.keyboard.press('Shift')
    else await page.touchscreen.tap(...water)
    assert.equal((await read()).state, 'running', 'A tap was turned away')
    assert((await read()).resumes > forgotten.resumes && (await read()).gain > 0)
    await retry.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => navigator['audioSession'].state), 'interrupted')
    assert.equal((await read()).opened, forgotten.opened)
    await page.waitForFunction(reads => window['outputTest'].clockReads > reads, (await read()).clockReads)
    await page.evaluate(() => { Object.assign(navigator['audioSession'], { state: 'active' }) })
    // The device stops with the page, and starts again when it returns.
    await page.evaluate(() => {
      window['outputTest'].hidden = true
      document.dispatchEvent(new Event('visibilitychange'))
    })
    assert.equal((await read()).gain, 0)
    await page.waitForFunction(() => window['outputTest'].state === 'suspended')
    await foreground()
    assert((await read()).state === 'running' && (await read()).gain > 0)
    const active = await read()
    const interrupted = await switchWindow('interrupted', false)
    assert.equal(interrupted.state, 'running')
    assert.equal(interrupted.attempts, active.attempts)
    const renewed = await switchWindow('closed', false)
    assert.equal(renewed.state, 'running')
    assert(renewed.gain > 0 && renewed.opened === active.opened + 1)
    const refused = await switchWindow('closed', true)
    assert.equal(refused.attempts, renewed.attempts + 1)
    await retry.waitFor()
    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'))
      const control = document.querySelector('.audioWaiting')
      control.dispatchEvent(new Event('blur'))
      control.dispatchEvent(new Event('focus'))
    })
    assert.equal((await read()).attempts, refused.attempts)
    const reopened = await switchWindow('closed', false)
    assert.equal(reopened.state, 'running')
    assert(reopened.gain > 0 && reopened.opened === renewed.opened + 1)
    await retry.waitFor({ state: 'hidden' })
    if (hash.startsWith('surface')) {
      await page.evaluate(() => { Object.assign(window['outputTest'], { failed: true, frozen: true }) })
      await retry.waitFor()
      if (process.env.QA_CAPTURE) await page.screenshot({ path: process.env.QA_CAPTURE })
      await retry.tap()
      assert.equal((await read()).opened, reopened.opened + 1)
      assert((await read()).gain > 0)
      await page.locator('#thrust').tap()
      await background()
      await foreground()
      await page.locator('[data-do=resume]').waitFor()
      const report = page.locator('#deviceCheck')
      assert.equal(await report.count(), Number(diagnostic))
      if (diagnostic) {
        const text = await report.textContent()
        assert.match(text, /Surface[^]*?fps/)
        assert.match(text, /Audio returns · [1-9]/)
        assert.match(text, /Resume sound shown · yes/)
        await report.locator('summary').tap()
        assert(await report.evaluate(e => e.scrollWidth <= e.clientWidth + 1))
      }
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
        await page.touchscreen.tap(...water)
      } else {
        await speaker.tap()
        assert.equal((await read()).opened, reopened.opened + 1)
        // An impatient second tap must not mute it again. The M key always does.
        await speaker.evaluate(async (button: HTMLElement) => {
          while (document.querySelector('.audioWaiting')) await new Promise(requestAnimationFrame)
          button.click()
        })
        assert((await read()).gain > 0)
        await page.keyboard.press('m')
        assert.equal((await read()).gain, 0)
        await page.keyboard.press('m')
        assert((await read()).gain > 0)
      }
      await page.waitForFunction(() => !document.querySelector('.audioWaiting'))
      assert.equal((await read()).state, 'running')
    }
    if (hash.startsWith('float')) await page.keyboard.press('m')
    else await switchSound(false)
    assert.equal((await read()).gain, 0)
    const before = await read()
    await switchWindow('closed', false)
    assert.equal((await read()).attempts, before.attempts)
    await background()
    await foreground()
    assert.equal((await read()).gain, 0)
    assert.equal((await read()).resumes, before.resumes)
    assert.equal((await read()).attempts, before.attempts)
    // A clock can advance without audible output. Give players a way to
    // request a fresh device explicitly, even on a seemingly healthy page.
    if (hash.startsWith('surface')) await page.locator('[data-do=resume]').tap()
    assert.equal((await read()).gain, 0)
    await switchSound(true)
    assert.equal((await read()).opened, before.opened + 1)
    assert((await read()).gain > 0)
    await switchSound(false)
    assert.equal((await read()).gain, 0)
    await page.evaluate(() => localStorage.clear())
    assert.deepEqual(errors, [])
    console.log('PASS', engine, name, hash, before)
  }
  await page.goto(origin + '/?test=paused#ascent?site=1&code=CWT&target=80&system=AIDA&at=139&pause=1')
  await page.getByRole('button', { name: 'Play replay' }).waitFor()
  await background()
  await foreground()
  assert.equal((await read()).attempts, 0, 'A link to a paused replay must not start an output')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
