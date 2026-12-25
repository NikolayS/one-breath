// Optional browser check on the current source: one thumb stays on Kick while a
// second finger works the other controls. Real touch points, no audio device.
// Run with bun qa/two-thumbs.ts [chromium|webkit] and Playwright installed.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import { bundle, entries } from '../tools/bundle.ts'
import { eliteProfile } from '../src/training.ts'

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
  await page.goto(origin + '/?silent=1#' + hash)
  await page.locator('#game canvas').first().waitFor()

  // Playwright has no public way to hold two fingers. Chromium takes touch
  // points over CDP and WebKit over its own protocol, with the same message.
  // Name only the finger that changed. WebKit would press the others again.
  const wire = engine === 'chromium' ? await context.newCDPSession(page) :
    page['_connection'].toImpl(page).delegate._pageProxySession
  const down = new Map<number, { id: number, x: number, y: number }>()
  const touch = (type, touchPoints) => wire.send('Input.dispatchTouchEvent', { type, touchPoints })
  // Wait for the control to be on screen with nothing over it, and at rest.
  // The buttons move once more when the first frame puts their labels on.
  const spot = async (selector: string): Promise<{ x: number, y: number }> => (await page.waitForFunction(q => {
    const button = document.querySelector<HTMLButtonElement>(q)
    const box = button?.getBoundingClientRect()
    if (!box?.width) return null
    const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2)
    const before = window['spot'], now = window['spot'] = [q, x, y].join()
    return before === now && button.contains(document.elementFromPoint(x, y)) ? { x, y } : null
  }, selector, { polling: 'raf' })).jsonValue()
  const session = {
    page, errors, spot,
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
      const shown = (s: string) => !!q(s)?.offsetParent && !q(s).hidden && !q(s).disabled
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
const only = process.argv[3]
const check = async (name: string, run: () => Promise<void>) => {
  if (only && !name.includes(only)) return
  const from = performance.now()
  await run()
  console.log('PASS ·', name, '· ' + ((performance.now() - from) / 1000).toFixed(1) + ' s')
}

try {
  // The thumb goes down on the first breath and never leaves the glass, not
  // even for the surface protocol. A second finger does everything else.
  await check('10 m and a white card without lifting the thumb', async () => {
    const s = await open('surface-0?code=CWTB&target=10')
    await s.press(1, '#thrust')
    let taps = await dive(s, h => h.phase === 'Bottom plate' || h.depth > 9.3)
    assert(taps >= 2, 'The gauge should have asked for at least two equalizations')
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

  await check('mouthfill, game speed, pause and early turn beside a held Kick', async () => {
    // A beginner is called back up before the mouthfill is due.
    const s = await open('surface-0?code=CWT&target=60', { training: eliteProfile('CWT') })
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
    await s.page.touchscreen.tap(...Object.values(await s.page.evaluate(() => {
      const box = document.querySelector('#thrust').getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    })) as [number, number])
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

  // A finger on open water isn't on the button that appears beneath it.
  await check('a control that appears under a finger waits for its own tap', async () => {
    const s = await open('surface-0?code=CWTB&target=30')
    // Kick from the keyboard, so that there is only one finger on the glass.
    await s.page.keyboard.down('Space')
    await s.until('document.querySelector("#phase").textContent === "Descent"')
    // Where Turn early will be, a moment from now.
    const spot = await s.page.evaluate(() => {
      const turn = document.querySelector<HTMLElement>('#turn')
      if (!turn.hidden) throw Error('Turn early is already there')
      turn.hidden = false
      const box = turn.getBoundingClientRect()
      turn.hidden = true
      return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
    })
    await s.press(1, spot)
    await s.until('!document.querySelector("#turn").hidden')
    assert(await s.page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y).closest('#turn'), spot))
    await s.actions()
    await s.lift(1)
    await s.drawn()
    assert.deepEqual(await s.actions(), [])
    assert.equal((await s.hud()).phase, 'Descent')
    await s.close()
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

  // A player who taps Kick all the way up can't stop the moment the signals
  // take its place. That tap is one more stroke, and every later one an answer.
  // A pool dive can surface at once.
  const surfaced = async () => {
    const s = await open('surface-4?code=STA&target=60')
    // Where each press landed, and when on the judge's clock.
    await s.page.evaluate(() => {
      const landed = window['landed'] = []
      addEventListener('pointerdown', e => landed.push([(e.target as Element).closest?.<HTMLElement>('button')?.dataset.do,
        15 - parseFloat(document.querySelector('#signalTime')?.textContent)]), true)
    })
    await s.tap(1, '#thrust')
    await s.tap(1, '#turn')
    await s.until('document.querySelector("#surfaceSignals")?.offsetParent')
    await s.page.evaluate(() => { window['landed'].length = window['actions'].length = 0 })
    return s
  }
  const early = async (s: Session, ...expected: string[]) => {
    const landed: [string, number][] = await s.page.evaluate(() => window['landed'].splice(0))
    assert.deepEqual(landed.map(([on]) => on), expected)
    assert(landed.every(([, at]) => at < .65), 'Too slow a machine to tap in time: ' + JSON.stringify(landed))
  }
  const showOK = '.signalButtons button:nth-child(2)', sayOK = '.signalButtons button:nth-child(3)'
  // Whatever is due, until the scorecard opens.
  const answer = async (s: Session) => {
    while (!(await s.hud()).dialog && (await s.hud()).judged) await s.tap(1, '.signalButtons button.alert')
    await s.until('document.querySelector("dialog[open] h2")')
    return s.log()
  }

  for (const by of ['finger', 'mouse']) await check('a stray tap for Kick is no signal, by ' + by, async () => {
    const s = await surfaced()
    const down = async (at: string) => {
      if (by === 'finger') return s.press(1, at)
      const { x, y } = await s.spot(at)
      await s.page.mouse.move(x, y)
      await s.page.mouse.down()
    }
    const up = () => by === 'finger' ? s.lift(1) : s.page.mouse.up()
    await down(showOK)
    await up()
    // A longer stroke lands just as early and lifts when signals count.
    await down(sayOK)
    await early(s, 'signal.1', 'signal.2')
    await s.until('parseFloat(document.querySelector("#signalTime").textContent) < 14.1')
    await up()
    await s.drawn()
    assert.deepEqual([await s.actions(), (await s.hud()).signal, (await s.hud()).dialog], [[], 0, ''])
    // By now the player has seen the signals. This one is wrong.
    await down(showOK)
    await up()
    await s.until('document.querySelector("dialog[open] h2")')
    assert.deepEqual(await s.actions(), ['signal.1'])
    const { card, reason } = await s.log()
    assert.deepEqual({ card, reason }, { card: 'red', reason: 'The surface signals were out of order.' })
    await s.close()
  })

  await check('a prompt answer never waits, nor does a pause change it', async () => {
    const s = await surfaced()
    await s.press(1, showOK)
    await s.tap(2, '.signalButtons button.alert')
    await s.lift(1)
    await early(s, 'signal.1', 'signal.0')
    assert.deepEqual(await s.actions(), ['signal.0'])
    await s.tap(1, '#hud [data-do=pause]')
    const clock = () => s.page.textContent('#signalTime')
    const stopped = await clock()
    assert.equal((await s.hud()).dialog, 'Paused')
    await s.tap(1, 'dialog [data-do=resume]')
    assert(parseFloat(stopped) - parseFloat(await clock()) < .4, 'The judge kept counting')
    const { card, reason, surface } = await answer(s)
    // Up before the target, with every signal in order.
    assert.deepEqual({ card, reason }, { card: 'yellow', reason: 'Surfaced before the target.' })
    assert((surface.clip ?? surface.mask) > 14.3)
    await s.close()
  })

  await check('the number keys are judged at once', async () => {
    const s = await surfaced()
    await s.page.keyboard.press('1')
    await s.page.keyboard.press('3')
    await s.until('JSON.parse(localStorage.getItem("abyss.game.v1")).logs?.[0]')
    const { card, surface } = await s.log()
    assert.equal(card, 'red')
    assert((surface.clip ?? surface.mask) > 14.3 && surface.end > 14.3, JSON.stringify(surface))
    await s.close()
  })

  await check('10 m, tapping Kick to the surface and once more, for a white card', async () => {
    const s = await open('surface-0?code=CWTB&target=10')
    await s.press(1, '#thrust')
    await dive(s, h => h.phase === 'Bottom plate' || h.depth > 9.3)
    await s.tap(2, '#turn')
    await dive(s, h => /Ascent/.test(h.phase))
    await s.lift(1)
    const kick = await s.spot('#thrust')
    let strokes = 0
    for (let judged = false; !judged; strokes++) {
      await s.press(1, kick)
      await s.page.waitForTimeout(110)
      await s.lift(1)
      judged = await s.page.waitForFunction('document.querySelector("#surfaceSignals")?.offsetParent', null,
        { polling: 'raf', timeout: 600 }).then(() => true, () => false)
    }
    assert(strokes > 3, 'Only ' + strokes + ' strokes to the surface')
    // On Kick's old place, and on the signal that is wrong whatever that did.
    for (const at of [kick, sayOK]) {
      await s.press(1, at)
      await s.lift(1)
    }
    const { card, reason } = await answer(s)
    assert.deepEqual({ card, reason }, { card: 'white', reason: 'Tag returned. All surface signals accepted.' })
    await s.close()
  })

  // A thumb that lifts between strokes has to find Kick where it left it. The
  // buttons beside it come and go at 0.8 m, at the plate and in a turn.
  for (const [how, viewport, turnAt] of [
    ['upright', { width: 390, height: 760 }, 10], ['sideways', { width: 760, height: 390 }, 3], ['on a desk', { width: 1200, height: 675 }, 3],
  ] as const) await check('every control keeps its place, ' + how, async () => {
    const s = await open('surface-0?code=CWTB&target=10', {}, viewport)
    await s.page.evaluate(() => {
      const places = window['places'] = {}
      const look = () => {
        if (!document.querySelector('#hud').matches('.ready, .count, .protocol')) for (const id of ['thrust', 'eq', 'turn']) {
          const button = document.getElementById(id), { left, right } = button.getBoundingClientRect()
          if (!button.hidden) (places[id] ??= []).push((left + right) / 2)
        }
        requestAnimationFrame(look)
      }
      look()
    })
    await s.press(1, '#thrust')
    await dive(s, h => h.phase === 'Bottom plate' || h.depth > turnAt)
    await s.tap(2, '#turn')
    await dive(s, h => h.judged)
    await s.lift(1)
    const places: Record<string, number[]> = await s.page.evaluate(() => window['places'])
    for (const [id, x] of Object.entries(places)) {
      assert(x.length > 30, id + ' was hardly there')
      assert(Math.max(...x) - Math.min(...x) < 3, id + ' moved from ' + Math.min(...x) + ' to ' + Math.max(...x))
    }
    assert.deepEqual(Object.keys(places), ['thrust', 'eq', 'turn'])
    // What takes Kick's place at the surface is the signal that is due.
    const due = await s.page.evaluate(x => {
      const { left, right } = document.querySelector('.signalButtons button.alert').getBoundingClientRect()
      return [left, right].map(edge => Math.round(edge - x))
    }, places.thrust.at(-1))
    assert(due[0] < 0 && due[1] > 0, 'Kick gave way to another signal than the first: ' + due)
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
