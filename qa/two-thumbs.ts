// Optional browser check on the current source: one thumb stays on Kick while a
// second finger works the other controls. Real touch points, no audio device.
// Run with bun qa/two-thumbs.ts [chromium|webkit] and Playwright installed.
// Add "venues" for one full dive per site. Optional numeric IDs limit the run.
// Add "freefall" for the longer 45 m camera and gesture check.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import { bundle, entries } from '../tools/bundle.ts'
import { eliteProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { fresh } from '../src/equipment.ts'
import { clubGoggles } from '../src/eyewear.ts'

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

async function open(hash: string, save = {}, viewport = { width: 390, height: 760 }) {
  const context = await browser.newContext({
    viewport, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  })
  await context.route('**/*', route => {
    const u = new URL(route.request().url())
    const file = resolve(root, u.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(u.pathname))
    if (u.origin !== origin || !file.startsWith(root + sep)) return route.abort()
    if (u.pathname === '/build/game.js') return route.fulfill({ contentType: 'text/javascript', body: game })
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 })
  })
  await context.addInitScript(save => {
    localStorage.setItem('abyss.game.v1', JSON.stringify({ sound: false, soundChosen: true, quality: 'Low', ...save }))
    const silent = () => { throw Error('Audio is forbidden in QA') }
    for (const name of ['AudioContext', 'webkitAudioContext', 'Audio'])
      Object.defineProperty(window, name, { value: class { constructor() { silent() } } })
    HTMLMediaElement.prototype.play = silent
    if (window.speechSynthesis) window.speechSynthesis.speak = silent
    // Count what reaches the controls, whoever sent it.
    const actions = window['actions'] = []
    document.addEventListener('click', e => {
      const button = (e.target as Element).closest('button')
      if (button) actions.push(button.dataset.do || button.id)
    })
  }, save)
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  // The canvas is there before the dive is. A finger that lands sooner meets
  // the loading screen and is lost. A busy computer can take a while to open a
  // dive. That has its own limit, and a failure says what is on the page.
  const from = performance.now()
  await page.goto(origin + '/?silent=1#' + hash, { timeout: 60000 })
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#game canvas')?.offsetParent &&
    !document.querySelector('#game .loading') && !document.querySelector<HTMLElement>('#hud')?.inert, null, { timeout: 60000 })
    .catch(async () => {
      throw Error(hash + ' did not open: ' + JSON.stringify({ errors, ...await page.evaluate(() => ({
        address: location.hash, canvas: !!document.querySelector('#game canvas'), loading: !!document.querySelector('#game .loading'),
        inert: document.querySelector<HTMLElement>('#hud')?.inert, dialog: document.querySelector<HTMLElement>('dialog[open]')?.innerText,
      })) }))
    })
  const wait = (performance.now() - from) / 1000
  if (wait > 10) console.log('SLOW ·', hash, 'took', wait.toFixed(1), 's to open')

  // Playwright has no public way to hold two fingers. Chromium takes touch
  // points over CDP and WebKit over its own protocol, with the same message.
  // Name only the finger that changed. WebKit would press the others again.
  const wire = engine === 'chromium' ? await context.newCDPSession(page) :
    page['_connection'].toImpl(page).delegate._pageProxySession
  const down = new Map<number, { id: number, x: number, y: number }>()
  const touch = (type, touchPoints) => wire.send('Input.dispatchTouchEvent', { type, touchPoints })
  // Wait for the control to be on screen with nothing over it.
  const spot = async (selector: string): Promise<{ x: number, y: number }> => (await page.waitForFunction(q => {
    const button = document.querySelector<HTMLButtonElement>(q)
    const box = button?.getBoundingClientRect()
    if (!box?.width) return null
    const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2)
    return button.contains(document.elementFromPoint(x, y)) ? { x, y } : null
  }, selector, { polling: 'raf' })).jsonValue()
  const session = {
    page, errors,
    async press(id: number, at: string | { x: number, y: number }) {
      down.set(id, { id, ...(typeof at === 'string' ? await spot(at) : at) })
      await touch('touchStart', [down.get(id)])
    },
    async lift(id: number) {
      const finger = down.get(id)
      down.delete(id)
      await touch('touchEnd', [finger])
    },
    async slide(id: number, x: number, y: number) {
      down.set(id, { id, x, y })
      await touch('touchMove', [down.get(id)])
    },
    async cancel() {
      const all = [...down.values()]
      down.clear()
      await touch('touchCancel', engine === 'chromium' ? [] : all)
    },
    async tap(id: number, at: string) {
      await session.press(id, at)
      await session.lift(id)
      await session.drawn()
    },
    // The readouts follow on the next frame, and a late click before it.
    drawn: () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(done), 40)))),
    actions: (): Promise<string[]> => page.evaluate(() => window['actions'].splice(0)),
    hud: () => page.evaluate(() => {
      const q = (s: string) => document.querySelector<HTMLButtonElement>(s)
      const shown = (s: string) => !!q(s)?.offsetParent && !q(s).disabled
      return {
        phase: q('#phase')?.textContent, depth: parseFloat(q('#value')?.textContent) || 0,
        held: !!q('#thrust')?.classList.contains('pressed'),
        eq: shown('#eq') && q('#eq').classList.contains('alert'), turn: shown('#turn'),
        fill: q('#fillText')?.textContent ?? '', charge: shown('#mouthfill') && q('#mouthfill').classList.contains('available'),
        signal: [...document.querySelectorAll('.signalButtons button')].findIndex(b => b.classList.contains('alert')),
        judged: !!q('#surfaceSignals')?.offsetParent, dialog: q('dialog[open] h2')?.textContent ?? '',
      }
    }),
    log: () => page.evaluate(() => JSON.parse(localStorage.getItem('abyss.game.v1')).logs?.[0]),
    until: (test: string) => page.waitForFunction(test, null, { polling: 'raf' }),
    async close() {
      assert.deepEqual(errors, [])
      await context.close()
    },
  }
  return session
}
type Session = Awaited<ReturnType<typeof open>>
// Work every timed control with the second finger until the test is met.
async function dive(s: Session, done: (h: Awaited<ReturnType<Session['hud']>>) => boolean, seconds = 45) {
  const end = performance.now() + seconds * 1000
  let equalized = 0
  while (performance.now() < end) {
    const h = await s.hud()
    if (done(h)) return equalized
    if (h.eq) {
      await s.tap(2, '#eq')
      equalized++
      assert(!(await s.hud()).eq, 'Equalize ignored the second finger at ' + h.depth + ' m')
    }
    await s.page.evaluate(() => new Promise(requestAnimationFrame))
  }
  throw Error('Timed out: ' + JSON.stringify(await s.hud()))
}
// This intentionally runs at real time. Sample the displayed frame intervals,
// not the 90 Hz simulation steps. A slow render is diagnostic, not a timeout.
async function venues(ids: number[]) {
  const sizes = [[390, 844], [320, 568], [375, 667], [844, 390], [430, 932], [768, 1024]]
  // Exercise the different waters, pool and short lines first.
  const order = [...new Set([2, 1, 31, 30, 0, 39, 4, 28, 64, 65, ...sites.map(s => s.id)])]
  const failures: number[] = []
  for (const id of ids.length ? ids : order) {
    const site = sites[id]
    assert(site, 'Unknown site ' + id)
    const slot = (order.indexOf(id) + (engine === 'webkit' ? 3 : 0)) % sizes.length
    const [width, height] = sizes[slot]
    const quality = [0, 4, 5].includes(slot) ? 'High' : 'Low'
    const code = site.pool ? 'DYN' : ['CWT', 'CWTB', 'FIM', 'CNF'][(id + Number(engine === 'webkit')) % 4]
    const target = site.pool ? 50 : site.limit < 10 ? 5 : 10
    const link = 'surface-' + id + '?code=' + code + '&target=' + target + (slot % 2 ? '&view=first' : '')
    const start = performance.now()
    const s = await open(link, { training: eliteProfile(code), quality, rate: 1 }, { width, height })
    const opening = Math.round(performance.now() - start)
    try {
      const meter = await s.page.evaluateHandle(() => {
        const state = { times: [] as number[], lost: false }
        document.addEventListener('webglcontextlost', () => state.lost = true, true)
        let last = performance.now()
        const frame = (t: number) => {
          if (t > last) state.times.push(t - last)
          last = t
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
        return state
      })
      await s.press(1, '#thrust')
      let eq = 0
      if (!site.pool) {
        eq = await dive(s, h => h.phase === 'Bottom plate')
        await s.tap(2, '#turn')
      }
      await dive(s, h => h.judged, 60)
      // Clip and goggles use the same button twice.
      const steps = await s.page.evaluate(() => document.querySelectorAll('.signalButtons button').length +
        Number(!!document.querySelector('#faceAction')))
      for (let i = 0; i < steps; ++i) await s.tap(2, '.signalButtons button.alert')
      await s.until('document.querySelector("dialog[open] h2")')
      await s.lift(1)
      const log = await s.log()
      const metrics = await meter.evaluate(({ times, lost }) => {
        times.sort((a, b) => a - b)
        const pct = (p: number) => Math.round(times[Math.floor(times.length * p)])
        return { lost, frames: times.length, p50: pct(.50), p95: pct(.95), p99: pct(.99),
          max: Math.round(times.at(-1)), long: times.filter(ms => ms > 80).length }
      })
      console.log('RESULT', JSON.stringify({ id, site: site.name, code, target, engine, width, height,
        quality, eq, opening, card: log?.card, result: log?.result, ...metrics }))
      assert(!metrics.lost && metrics.frames > 0 && log?.card === 'white' && log.code === code && log.result === target)
      await s.close()
    } catch (err) {
      failures.push(id)
      console.error('FAIL', link, await s.hud().catch(() => null), err)
      await s.page.context().close()
    }
  }
  assert.deepEqual(failures, [])
}

// The camera button used to miss a tap after Kick lifted in WebKit. Replay
// two entire cycles with real touch points, including drags and pinches
// between switches. Keep manual EQ, the turn and the surface signals live.
async function freefall() {
  const s = await open('surface-1?code=CWT&target=45&view=first',
    { training: eliteProfile('CWT'), rate: 1 }, { width: 390, height: 844 })
  await s.page.locator('#hud [data-do=pause]').tap()
  await s.page.locator('dialog [data-do=fullView]').tap()
  await s.page.locator('#hud [data-do=rate]').waitFor()
  await s.press(1, '#thrust')
  const names = ['Broadcast', 'Track', 'Chase', 'First person']
  let switches = 0, charged = false, turned = false, held = true
  const end = performance.now() + 190000
  while (performance.now() < end) {
    const h = await s.hud()
    assert(!h.dialog, h.dialog)
    if (h.judged) break
    if (h.eq) await s.tap(2, '#eq')
    else if (!charged && h.charge) {
      await s.tap(2, '#mouthfill')
      charged = true
    } else if (held && (turned ? h.depth < 10 : h.depth > 19)) {
      await s.lift(1)
      held = false
    } else if (!turned && h.phase === 'Bottom plate') {
      await s.tap(2, '#turn')
      await s.press(1, '#thrust')
      held = turned = true
    } else if (!turned && /freefall/i.test(h.phase) && switches < 8) {
      await s.tap(2, '#hud [data-do=view]')
      assert.equal(await s.page.locator('#cameraStatus').textContent(), names[switches % 4] + ' camera')
      if (switches < 3) {
        await s.press(4, { x: 150, y: 340 })
        for (let i = 1; i <= 10; i++) await s.slide(4, 150 + 14 * i, 340 + 6 * i)
        await s.lift(4)
        await s.drawn()
        await s.press(5, { x: 135, y: 340 })
        await s.press(6, { x: 240, y: 340 })
        for (let i = 1; i <= 6; ++i) {
          await s.slide(5, 135 - i * 5, 340)
          await s.slide(6, 240 + i * 9, 340)
        }
        await s.lift(5)
        await s.lift(6)
        await s.drawn()
      }
      switches++
    } else await s.drawn()
  }
  assert((await s.hud()).judged, 'Surface protocol did not start')
  for (let i = 0; i < 3; i++) await s.tap(2, '.signalButtons button.alert')
  await s.until('document.querySelector("dialog[open] h2")')
  const { card, result } = await s.log()
  assert.deepEqual([switches, charged, turned, card, result], [8, true, true, 'white', 45])
  await s.close()
  console.log('PASS · 45 m freefall, eight camera switches, turn and surface protocol')
}

const only = process.argv[3]
const check = async (name: string, run: () => Promise<void>) => {
  if (only && !name.includes(only)) return
  const from = performance.now()
  await run()
  console.log('PASS ·', name, '· ' + ((performance.now() - from) / 1000).toFixed(1) + ' s')
}

try {
  if (only === 'venues') await venues(process.argv.slice(4).map(Number))
  if (only === 'freefall') await freefall()
  // The thumb goes down on the first breath and never leaves the glass, not
  // even for the surface protocol. A second finger does everything else.
  await check('10 m and a white card without lifting the thumb', async () => {
    const s = await open('surface-0?code=CWTB&target=10')
    // The plate cue has to be legible as soon as the second thumb can act.
    await s.page.evaluate(() => {
      const button = document.querySelector<HTMLElement>('#turn')
      const fades = window['turnFades'] = []
      button.addEventListener('transitionrun', e => {
        if (e.target === button && button.classList.contains('alert') && e.propertyName !== 'transform')
          fades.push(e.propertyName)
      })
    })
    await s.press(1, '#thrust')
    let taps = await dive(s, h => h.phase === 'Bottom plate' || h.depth > 9.3)
    assert(taps >= 2, 'The gauge should have asked for at least two equalizations')
    assert.deepEqual(await s.page.evaluate(() => window['turnFades']), [], 'The tag cue fades in during the turn window')
    await s.tap(2, '#turn')
    taps += await dive(s, h => /Ascent|Turn/.test(h.phase))
    assert((await s.hud()).held, 'The turn took the thumb off Kick')
    await dive(s, h => h.judged)
    assert.deepEqual((await s.actions()).filter(a => a !== 'eq'), ['turn'], 'One tap, one turn')
    for (const i of [0, 1, 2]) {
      assert.equal((await s.hud()).signal, i)
      await s.tap(2, '.signalButtons button:nth-child(' + (i + 1) + ')')
    }
    await s.until('document.querySelector("dialog[open] h2")')
    await s.lift(1)
    assert.deepEqual(await s.actions(), ['signal.0', 'signal.1', 'signal.2'])
    const { card, result, eq } = await s.log()
    assert.deepEqual({ card, result, eq }, { card: 'white', result: 10, eq: taps })
    await s.close()
  })

  await check('clip then goggles on the same surface button', async () => {
    const bag = fresh()
    bag.equipped[2] = clubGoggles
    const s = await open('surface-0?code=CWTB&target=10', { equipped:bag.equipped, owned:bag.owned })
    try {
      await s.press(1,'#thrust')
      await dive(s,h=>h.phase==='Bottom plate' || h.depth>9.3)
      await s.tap(2,'#turn')
      await dive(s,h=>h.judged)
      await s.lift(1)
      for (const [step,button] of [0,0,1,2].entries()) {
        await s.page.waitForFunction(i=>document.querySelector('#trainer b')?.textContent === 'Signal '+(i+1)+' of 4',step,{ timeout:2400 })
          .catch(async () => { throw Error('Step ' + step + ' · ' + (await s.page.locator('body').innerText()).slice(-480) +
            ' · ' + (await s.actions()).join(', ')) })
        const label = ['Nose clip','Goggles','Show OK','Say “I’m OK”'][step]
        const active = s.page.locator('.signalButtons button.alert')
        assert((await active.textContent()).includes(label))
        assert((await s.page.locator('#trainer').innerText()).includes(label))
        assert.equal((await s.hud()).signal,button)
        await s.tap(2,'.signalButtons button.alert')
      }
      await s.until('document.querySelector("dialog[open] h2")')
      assert.equal((await s.log()).card,'white')
    } finally { await s.close() }
  })

  await check('FIM against lift keeps the thumb on Pull until the tag', async () => {
    // Beyond the first lesson, positive lift can undo the glide just before the plate.
    const s = await open('surface-0?code=FIM&target=10', { assist: true, guided: true, rate: 2 })
    try {
      await s.press(1, '#thrust')
      const cue = await s.page.waitForFunction(() => {
        const title = document.querySelector('#trainer b')?.textContent
        if (title !== 'Plate ahead' && !document.querySelector('#turn.alert')) return false
        return {
          title,
          hint: document.querySelector('#trainer small')?.textContent,
          button: document.querySelector('#turn')?.textContent,
        }
      }, null, { timeout: 30000 })
      const row = await cue.jsonValue()
      assert.equal(row.title, 'Plate ahead')
      assert.equal(row.hint, 'Keep pulling until Tag & turn appears.')
      assert.doesNotMatch(row.button, /Tag & turn/)
      await s.until('document.querySelector("#turn.alert")?.textContent.includes("Tag & turn")')
      await s.tap(2, '#turn')
      await dive(s, h => /Ascent|Turn/.test(h.phase))
      assert((await s.hud()).held, 'Tagged but lost the pull on the way up')
      await s.lift(1)
    } finally {
      await s.close()
    }
  })

  await check('FIM shows the pull cue beside the deep-dive controls', async () => {
    const s = await open('surface-0?code=FIM&target=40', {
      assist: true, rate: 1, training: eliteProfile('FIM'),
    })
    try {
      await s.tap(1, '#thrust')
      await s.until('parseFloat(document.querySelector("#value").textContent) >= 2.5')
      await s.tap(1, '#thrust')
      // Read the geometry in the same frame as the first prompt.
      const ready = await s.page.waitForFunction(() => {
        const q = (id: string) => document.querySelector<HTMLElement>(id)
        if (q('#glideLabel')?.textContent !== 'Pull now') return false
        const cue = q('#glideMeter').getBoundingClientRect()
        const fill = q('#mouthfill').getBoundingClientRect()
        const collisions = ['.resource', '#ruler', '#trainer', '#thrust', '#mouthfill'].filter(id => {
          const box = q(id).getBoundingClientRect()
          return box.top < cue.bottom && box.bottom > cue.top && box.left < cue.right && box.right > cue.left
        })
        return {
          coach: q('#trainer b')?.innerText,
          instruction: q('#trainer small')?.innerText,
          onScreen: cue.width > 0 && cue.height > 0 && cue.right <= innerWidth && cue.top >= 0 && cue.bottom <= innerHeight,
          fill: fill.width > 0 && fill.height >= 44,
          collisions,
        }
      }, null, { timeout: 15000 })
      assert.deepEqual(await ready.jsonValue(), {
        coach: 'Pull now', instruction: 'Tap Pull once, then glide.',
        onScreen: true, fill: true, collisions: [],
      })
      await s.tap(1, '#thrust')
      const catchFrame = await s.page.evaluate(() => ({
        label: document.querySelector('#glideLabel')?.textContent,
        coach: document.querySelector('#trainer')?.textContent,
      }))
      assert.equal(catchFrame.label, 'Timed pull')
      assert.doesNotMatch(catchFrame.coach, /Pull now|Next glide mark/)
    } finally {
      await s.close()
    }
  })

  await check('mouthfill, game speed, pause and early turn beside a held Kick', async () => {
    // A beginner is called back up before the mouthfill is due.
    const s = await open('surface-0?code=CWT&target=60', { training: eliteProfile('CWT') })
    const speed = s.page.locator('#hud [data-do=rate]')
    assert(!await speed.isVisible(), 'Real-time Simple view should stay compact')
    await s.page.locator('#hud [data-do=pause]').tap()
    await s.page.locator('dialog [data-do=fullView]').tap()
    await speed.waitFor()
    await s.actions()
    await s.press(1, '#thrust')
    await s.until('document.querySelector("#value")?.textContent.startsWith("1.")')
    // The charge is on screen but still locked. An early press must not wait
    // in the button for it to unlock.
    await s.press(2, '#mouthfill')
    await dive(s, h => h.depth > 2)
    await s.lift(2)
    assert.match((await s.hud()).fill, /\d\/2 EQ/)
    for (const rate of ['2×', '3×', '2×']) {
      if (rate === '2×' && (await s.page.textContent('#rate')) === '3×') break
      await s.tap(2, '#hud [data-do=rate]')
      assert.equal(await s.page.textContent('#rate'), rate)
    }
    await dive(s, h => h.charge)
    await s.tap(2, '#mouthfill')
    assert.match((await s.hud()).fill, /(100|9\d)%/, 'The second finger must charge the mouthfill')
    assert((await s.hud()).held)

    // Pausing takes the stroke off the thumb. Resume has to work while the
    // thumb still rests on the glass, and Kick needs a fresh press.
    await s.tap(2, '#hud [data-do=pause]')
    let h = await s.hud()
    assert.equal(h.dialog, 'Paused')
    assert(!h.held)
    await s.tap(2, 'dialog [data-do=resume]')
    h = await s.hud()
    assert.equal(h.dialog, '')
    assert(!h.held)
    await s.lift(1)
    await s.press(1, '#thrust')
    assert((await s.hud()).held)
    await s.tap(2, '#turn')
    await dive(s, h => /Early turn|Ascent/.test(h.phase))
    assert((await s.hud()).held)
    const actions = await s.actions()
    for (const [name, times] of Object.entries({ fill: 1, pause: 1, resume: 1, turn: 1, rate: 2 }))
      assert.equal(actions.filter(a => a === name).length, times, name)
    await s.lift(1)
    assert(!(await s.hud()).held)
    await s.page.locator('#hud [data-do=pause]').tap()
    await s.page.locator('dialog [data-do=simpleView]').tap()
    assert(await speed.isVisible(), 'Lost the 3× control when simplifying the menu')
    assert.equal(await speed.textContent(), '3×')
    await speed.tap()
    await speed.waitFor({ state: 'hidden' })
    assert.equal(await speed.textContent(), '1×')
    await s.close()
  })

  await check('fingers that cancel, slide off, swap or arrive first', async () => {
    const s = await open('surface-0?code=CWTB&target=30')
    await s.press(1, '#thrust')
    await s.until('!document.querySelector("#turn").hidden')
    await s.actions()
    // The system can take every touch away. Nothing stays down or fires late.
    await s.press(2, '#hud [data-do=view]')
    await s.cancel()
    assert(!(await s.hud()).held)
    assert.deepEqual(await s.actions(), [])
    // A finger that slides away from a button has changed its mind.
    await s.press(1, '#thrust')
    await s.press(2, '#hud [data-do=view]')
    await s.slide(2, 200, 300)
    await s.lift(2)
    assert((await s.hud()).held)
    assert.deepEqual(await s.actions(), [])
    await s.lift(1)
    // Kick can land before the other finger is off its own button.
    await s.press(2, '#hud [data-do=view]')
    await s.press(1, '#thrust')
    await s.lift(2)
    assert((await s.hud()).held, 'The other finger stopped the kick')
    assert.deepEqual(await s.actions(), ['view'])
    // Looking around with one finger must not lock the buttons either.
    await s.lift(1)
    await s.press(3, { x: 195, y: 330 })
    await s.press(1, '#thrust')
    await s.tap(2, '#hud [data-do=view]')
    assert.deepEqual(await s.actions(), ['view'])
    await s.lift(3)
    assert((await s.hud()).held, 'Letting go of the view stopped the kick')
    // A lone finger can land just after Kick lifts, without a native
    // click in WebKit. It still has to advance exactly one view.
    await s.lift(1)
    await s.tap(2, '#hud [data-do=view]')
    assert.deepEqual(await s.actions(), ['view'])
    await s.press(1, '#thrust')
    // One thumb takes over Kick from the other.
    await s.press(2, '#thrust')
    await s.lift(1)
    assert((await s.hud()).held, 'The second thumb is on Kick')
    await s.lift(2)
    assert(!(await s.hud()).held)
    // Leaving the app pauses a dive with both fingers still down. They lift
    // over the menu later, and Resume waits for a tap of its own.
    await s.press(1, '#thrust')
    await s.press(2, '#hud [data-do=view]')
    for (const hidden of [true, false]) await s.page.evaluate(hidden => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
    await s.lift(2)
    await s.lift(1)
    await s.drawn()
    assert.deepEqual([(await s.hud()).dialog, (await s.hud()).held], ['Paused', false])
    assert.deepEqual(await s.actions(), [])
    await s.page.locator('dialog [data-do=resume]').tap()
    await s.press(1, '#thrust')
    assert((await s.hud()).held)
    assert.deepEqual(await s.actions(), ['resume'])
    await s.lift(1)
    await s.close()
  })

  await check('one finger, a mouse and a keyboard still act once', async () => {
    const s = await open('surface-0?code=CWTB&target=30')
    await s.page.locator('#thrust').tap()
    await s.until('!document.querySelector("#turn").hidden')
    await s.actions()
    const once = async (how: string, run: () => Promise<unknown>, expected = ['eq']) => {
      await run()
      await s.drawn()
      assert.deepEqual(await s.actions(), expected, how)
    }
    await once('tap', () => s.page.locator('#eq').tap())
    await once('mouse', () => s.page.locator('#eq').click())
    await once('Enter', async () => { await s.page.locator('#eq').focus(); await s.page.keyboard.press('Enter') })
    // What a screen reader sends has no finger behind it, even right after a tap.
    await once('screen reader', async () => {
      await s.page.locator('#eq').tap()
      await s.page.evaluate(() => document.querySelector<HTMLButtonElement>('#eq').click())
    }, ['eq', 'eq'])
    await once('view', () => s.page.locator('#hud [data-do=view]').tap(), ['view'])
    await once('pause', () => s.page.locator('#hud [data-do=pause]').tap(), ['pause'])
    assert.equal((await s.hud()).dialog, 'Paused', 'The tap that paused also closed the menu')
    await once('resume', () => s.page.locator('dialog [data-do=resume]').tap(), ['resume'])
    await once('turn', () => s.page.locator('#turn').tap(), ['turn'])
    await s.close()
  })

  // Turn early comes up dimmed with the countdown and works from 0.8 m. A
  // finger that was there before either moment has not asked for a turn.
  await check('a control that appears under a finger waits for its own tap', async () => {
    for (const from of ['the buoy', 'the countdown']) {
      const s = await open('surface-0?code=CWTB&target=30')
      const shown = '!document.querySelector("#turn").hidden', works = shown + ' && !document.querySelector("#turn").disabled'
      // Where Turn early will be, a moment from now.
      const spot = await s.page.evaluate(() => {
        const turn = document.querySelector<HTMLElement>('#turn')
        if (!turn.hidden) throw Error('Turn early is already there')
        // Lay the row out as in a dive: Kick, Equalize and Turn, nothing else.
        const row = [...turn.parentElement.children] as HTMLElement[], before = row.map(e => e.hidden)
        for (const e of row) e.hidden = !['thrust', 'eq', 'turn'].includes(e.id)
        const box = turn.getBoundingClientRect()
        row.forEach((e, i) => { e.hidden = before[i] })
        return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
      })
      if (from === 'the buoy') await s.press(1, spot)
      // Kick from the keyboard, so that there is only one finger on the glass.
      await s.page.keyboard.down('Space')
      await s.until(shown)
      if (from === 'the countdown') {
        assert(await s.page.evaluate(() => document.querySelector<HTMLButtonElement>('#turn').disabled), 'Turn early works too soon')
        await s.press(1, '#turn')
      }
      await s.until(works)
      assert(await s.page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y).closest('#turn'), spot), 'The finger is beside Turn early')
      await s.actions()
      await s.lift(1)
      await s.drawn()
      assert.deepEqual(await s.actions(), [], 'Held since ' + from)
      assert.equal((await s.hud()).phase, 'Descent')
      // A tap of its own still turns the diver.
      await s.tap(1, '#turn')
      assert.deepEqual(await s.actions(), ['turn'])
      await s.close()
    }
  })

  // Show OK appears where Kick was. A stroke that ends at the surface must not
  // press it. Out of order, it would cost the player a red card.
  await check('a last kick never presses the button that replaces it', async () => {
    const s = await open('surface-0?code=CWTB&target=10')
    await s.press(1, '#thrust')
    await dive(s, h => h.depth > 3)
    await s.tap(2, '#turn')
    await dive(s, h => /Ascent|Buoyant/.test(h.phase) && h.depth < 2.2)
    await s.lift(1)
    await s.actions()
    await s.press(1, '#thrust')
    await dive(s, h => h.judged)
    await s.lift(1)
    await s.drawn()
    assert.deepEqual(await s.actions(), [])
    assert.deepEqual([(await s.hud()).signal, (await s.hud()).dialog], [0, ''])
    await s.close()
  })

  // The same thumb swims in open water, through the Arch and on the reef.
  await check('controls beside a held Swim', async () => {
    for (const [hash, swim, tap, met] of [
      ['float-2', '#thrust', '#snorkel', 'document.querySelector("#snorkel").getAttribute("aria-pressed") === "true"'],
      ['float-2', '#thrust', '#cruise', 'document.querySelector("#cruise").getAttribute("aria-pressed") === "true"'],
      ['arch', '#aSwim', '#aTurn', 'document.querySelector("#aInfo").textContent === "Turning around"'],
      ['swim-8', '#sSwim', '#sZoom', 'document.querySelector("#sZoom").textContent !== "1×"'],
    ]) {
      const s = await open(hash)
      await s.press(1, swim)
      await s.tap(2, tap)
      await s.until(met)
      assert.equal((await s.actions()).length, 1, hash)
      await s.lift(1)
      await s.close()
    }
  })
} finally {
  await browser.close()
}
