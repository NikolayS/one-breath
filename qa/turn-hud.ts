// Optional browser check on the current source: an early turn on a phone, in
// both cameras. The prompt stands clear of the diver's hands, the readouts keep
// their contrast over a hand, the line and the sun, and nothing under a finger
// moves. Every frame is stepped, so a slow computer sees the same dive.
// Run with bun qa/turn-hud.ts [side|first|ascent] [width] and Playwright installed.
// EVIDENCE=folder keeps the frames.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import { entries, root as home } from '../tools/bundle.ts'
import { eliteProfile } from '../src/training.ts'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const origin = 'http://127.0.0.1:6108', root = resolve(home, 'docs')
const out = process.env.EVIDENCE
if (out) mkdirSync(out, { recursive: true })
// The game as it is, with a window on its scene and dive for this check only.
const built = await Bun.build({
  entrypoints: [resolve(home, entries.game)], target: 'browser', format: 'esm', minify: true,
  plugins: [{ name: 'probe', setup(build) {
    build.onLoad({ filter: /src\/app\.ts$/ }, async ({ path }) => ({ loader: 'ts', contents: await Bun.file(path).text() +
      '\nimport { skin as probeSkin } from ' + JSON.stringify(resolve(import.meta.dir, 'skin.ts')) +
      '\nimport { V as probeV } from ' + JSON.stringify(resolve(home, 'src/ocean.ts')) +
      "\nObject.assign(window, { probe: { get scene() { return scene }, get dive() { return dive }, skin: probeSkin, V: probeV } })\n" }))
  } }],
})
assert(built.success, built.logs.join('\n'))
const game = await built.outputs[0].text()

const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input',
    '--disable-background-networking', '--enable-unsafe-swiftshader'],
})
async function open(width: number, height: number, view: string, code?: string, site = 0, target = 10) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const u = new URL(route.request().url())
    const file = resolve(root, u.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(u.pathname))
    if (u.origin !== origin || !file.startsWith(root + sep)) return route.abort()
    if (u.pathname === '/build/game.js') return route.fulfill({ contentType: 'text/javascript', body: game })
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 })
  })
  await context.addInitScript(save => {
    // Use the largest set of instruments for contrast and hand clearance.
    localStorage.setItem('onebreath.diveDisplay', 'expert')
    localStorage.setItem('abyss.game.v1', JSON.stringify({ sound: false, soundChosen: true, quality: 'Low', ...save }))
    const silent = () => { throw Error('Audio is forbidden in QA') }
    for (const name of ['AudioContext', 'webkitAudioContext', 'Audio'])
      Object.defineProperty(window, name, { value: class { constructor() { silent() } } })
    HTMLMediaElement.prototype.play = silent
    if (window.speechSynthesis) window.speechSynthesis.speak = silent
    const actions = window['actions'] = []
    document.addEventListener('click', e => {
      const button = (e.target as Element).closest('button')
      if (button) actions.push(button.dataset.do || button.id)
    })
    // The page's own clock runs until `hold`. After that only `step` moves it.
    const real = performance.now.bind(performance), draw = requestAnimationFrame.bind(window)
    let at: number = null, id = 1e6
    const queue = new Map<number, FrameRequestCallback>()
    performance.now = () => at ?? real()
    window.requestAnimationFrame = run => {
      queue.set(++id, run)
      if (at == null) draw(time => {
        if (at != null || !queue.has(id0)) return
        queue.delete(id0)
        run(time)
      })
      const id0 = id
      return id
    }
    window.cancelAnimationFrame = n => { queue.delete(n) }
    window['clock'] = {
      hold() { at ??= real() },
      step() {
        at += 1000 / 60
        const due = [...queue.values()]
        queue.clear()
        for (const run of due) run(at)
      },
      paint: () => new Promise(done => draw(() => setTimeout(done))),
    }
  }, code ? { assist: true, rate: 1, ...(target > 10 && { training: eliteProfile(code) }) }
    : { training: eliteProfile('CWT') })
  const page = await context.newPage(), errors: string[] = []
  page.setDefaultTimeout(60000)
  page.on('pageerror', e => errors.push(e.message))
  const plan = code ? code + '&target=' + target : 'CWT&target=40'
  await page.goto(origin + '/?silent=1#surface-' + site + '?code=' + plan + (view === 'first' ? '&view=first' : ''))
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#game canvas')?.offsetParent &&
    !document.querySelector('#game .loading') && !document.querySelector<HTMLElement>('#hud')?.inert)
  const wire = await context.newCDPSession(page)
  const down = new Map<number, { id: number, x: number, y: number }>()
  // Name only the finger that changed, as in two-thumbs.ts.
  const send = (type, finger) => wire.send('Input.dispatchTouchEvent', { type, touchPoints: [finger] })
  const press = async (id: number, at: string) => {
    const { x, y, width, height } = await page.locator(at).boundingBox()
    down.set(id, { id, x: Math.round(x + width / 2), y: Math.round(y + height / 2) })
    await send('touchStart', down.get(id))
  }
  const lift = async (id: number) => { await send('touchEnd', down.get(id)); down.delete(id) }
  return { context, page, errors, press, lift }
}

// One stepped frame, and everything there is to see in it.
function look(frames: number) {
  const { clock, probe } = window as any
  for (let i = 0; i < frames; i++) clock.step()
  const { scene, dive, skin, V } = probe, { suit, root } = scene.player
  const box = (r: DOMRect) => [r.left, r.top, r.right, r.bottom]
  const q = (s: string) => document.querySelector<HTMLElement>(s)
  const at = (s: string) => q(s)?.getClientRects().length ? box(q(s).getBoundingClientRect()) : null
  // The lines as they are set, without the empty width beside them.
  const words = (s: string) => {
    if (!at(s)) return []
    const range = document.createRange()
    range.selectNodeContents(q(s))
    return [...range.getClientRects()].filter(r => r.width).map(box)
  }
  const { joints } = suit.mesh.geometry.attributes
  const list = probe.hands ??= Array.from({ length: joints.count }, (_, i) => i).filter(i => /Hand/.test(suit.list[joints.getX(i)].name))
  const points = probe.points ??= new Float32Array(list.length * 3), p = V()
  scene.camera.updateMatrixWorld()
  root.updateMatrixWorld()
  skin(suit, list, points)
  const hands: number[][] = []
  for (let i = 0; i < points.length; i += 9) {
    p.fromArray(points, i).applyMatrix4(root.matrixWorld).project(scene.camera)
    if (Math.abs(p.z) < 1) hands.push([(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2])
  }
  // How far the nearest part of a hand is from a line of the prompt.
  const lines = [...words('#trainer b'), ...words('#trainer small')]
  let gap = Infinity
  for (const [l, t, r, b] of lines) for (const [x, y] of hands)
    gap = Math.min(gap, Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b)))
  const eq = q('#eq') as HTMLButtonElement
  // The Charge button is part of the prompt while it is there.
  const button = at('#mouthfill')
  let beside = Infinity
  if (button) for (const [x, y] of hands)
    beside = Math.min(beside, Math.hypot(Math.max(button[0] - x, 0, x - button[2]), Math.max(button[1] - y, 0, y - button[3])))
  return {
    beside, phase: q('#phase').textContent, depth: dive.d as number, t: dive.t as number, turned: dive.turnAt as number, up: !!dive.up,
    pace: dive.turnPace as number, gap, low: Math.max(...hands.map(h => h[1])), title: q('#trainer b')?.textContent ?? '', hint: q('#trainer small')?.textContent ?? '',
    held: q('#thrust').classList.contains('pressed'), eq: !eq.disabled && eq.classList.contains('alert'),
    thrust: at('#thrust'), turn: at('#turn'), charge: at('#mouthfill'), trainer: lines,
    over: Math.max(document.documentElement.scrollWidth - innerWidth, 0),
    gauges: { instruments: at('.instruments'), resource: at('.resource'), vitals: at('#vitals'), glide: at('#glideMeter'), ruler: at('#ruler') },
  }
}
// The least contrast a readout has against what is behind it, pixel by pixel.
const readouts = { depth: '#value', time: '#timer', speed: '#velocity', reserve: '.resource .spread b:first-child', left: '#energy', rate: '#costRate', heart: '#heart' }
async function contrast(page) {
  const areas = await page.evaluate(names => {
    document.documentElement.classList.add('bare')
    if (!document.querySelector('#bare')) document.head.insertAdjacentHTML('beforeend', '<style id="bare">.bare #hud * { color:transparent !important; text-shadow:none !important } .bare #hud svg, .bare #hud .bar { visibility:hidden }</style>')
    return Object.entries(names as Record<string, string>).map(([name, s]) => {
      const e = document.querySelector<HTMLElement>(s), r = e.getBoundingClientRect(), range = document.createRange()
      range.selectNodeContents(e)
      const t = range.getBoundingClientRect(), mid = (t.top + t.bottom) / 2, tall = Math.min(t.height, parseFloat(getComputedStyle(e).fontSize))
      document.documentElement.classList.remove('bare')
      const ink = getComputedStyle(e).color
      document.documentElement.classList.add('bare')
      return { name, ink, box: [Math.max(r.left, t.left), mid - tall / 2, t.right, mid + tall / 2] }
    })
  }, readouts)
  // Nothing below the last readout is needed.
  const { width } = page.viewportSize(), height = Math.ceil(Math.max(...areas.map(a => a.box[3]))) + 2
  const shot = (await page.screenshot({ clip: { x: 0, y: 0, width, height } })).toString('base64')
  return page.evaluate(async ({ areas, shot }) => {
    document.documentElement.classList.remove('bare')
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob())
    const canvas = new OffscreenCanvas(image.width, image.height), g = canvas.getContext('2d')
    g.drawImage(image, 0, 0)
    const light = (r, gr, b) => [r, gr, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
    return Object.fromEntries(areas.map(({ name, ink, box: [l, t, r, b] }) => {
      const { data } = g.getImageData(Math.floor(l), Math.floor(t), Math.ceil(r - l), Math.ceil(b - t))
      const [R, G, B] = ink.match(/[\d.]+/g).map(Number), text = light(R, G, B) + .05
      const all = []
      for (let i = 0; i < data.length; i += 4) {
        const back = light(data[i], data[i + 1], data[i + 2]) + .05
        all.push(Math.max(text, back) / Math.min(text, back))
      }
      // One bright pixel in fifty is a bubble or an edge, not a background.
      return [name, all.sort((a, b) => a - b)[Math.floor(all.length / 50)]]
    }))
  }, { areas, shot })
}

// Sample the actual phone layout, including the extra row of the glide meter.
// A panel's backing is a pseudo-element. Its box can be considerably larger
// than the text above it, so check both against the mask and palm centres.
function ascentFrame() {
  const { clock, probe } = window as any
  for (let i = 0; i < 4; i++) clock.step()
  const { scene, dive, V } = probe
  const { camera, player: { root, head, arms } } = scene
  const q = (sel: string) => document.querySelector<HTMLElement>(sel)
  const sample = { phase: dive.phase, depth: dive.d, canFill: dive.canFill,
    layers: !!q('#thermocline').getClientRects().length && !!q('#paceInfo').getClientRects().length }
  const controls = ['#thrust', '#eq', '#turn'].map(s => q(s).getBoundingClientRect().toJSON())
  if (!dive.up) return { ...sample, controls, panels: 0, points: [] }
  camera.updateMatrixWorld()
  root.updateMatrixWorld(true)
  const points = [head.localToWorld(V(0, .1, .04)), ...arms.map(({ fingers }) =>
    root.localToWorld(fingers[2][0].pos.clone().lerp(fingers[0][2].pos, .5)))]
  const panels = ['.instruments', '.resource'].flatMap(s => {
    const node = q(s), style = getComputedStyle(node, '::before')
    if (!node.getClientRects().length || style.content === 'none' || !+style.opacity) return []
    const rect = node.getBoundingClientRect()
    return [new DOMRect(rect.left + parseFloat(style.left), rect.top + parseFloat(style.top),
      parseFloat(style.width), parseFloat(style.height))]
  })
  const labels = [...document.querySelectorAll('#ruler span, #index')].map(node => node.getBoundingClientRect())
  for (const sel of ['.instruments', '.resource', '#vitals', '#glideMeter', '#mouthfill', '#trainer', '#ruler']) {
    const node = q(sel)
    if (!node?.getClientRects().length) continue
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), range = document.createRange()
    while (walk.nextNode()) {
      range.selectNodeContents(walk.currentNode)
      for (const r of range.getClientRects()) if (r.width) labels.push(r)
    }
  }
  return { ...sample, controls, panels: panels.length, points: points.map(point => {
    const p = point.project(camera), x = innerWidth * (.5 + .5 * p.x), y = innerHeight * (.5 - .5 * p.y)
    const covers = (r: DOMRect) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    return { panel: panels.some(covers), text: labels.some(covers), cropped: Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > 1 }
  }) }
}

async function checkAscent(width: number, height: number, code: string, site = 0, target = 10) {
  const name = code + '-' + width + 'x' + height + (site ? '-' + site + '-' + target + 'm' : '')
  const { context, page, press, lift, errors } = await open(width, height, 'side', code, site, target)
  try {
    await page.addStyleTag({ content: '#hud *, #hud *::before { transition:none !important }' })
    await page.evaluate(() => window['clock'].hold())
    await press(1, '#thrust')
    const marks = target > 10 ? [target - .5, target - 8, 14, 4] : [9.5, 8.1, 4, 1]
    let finished = false, samples = 0, finish = 0, layered = 0
    let fixed: ReturnType<typeof ascentFrame>['controls']
    for (let i = 0; i < (target > 10 ? 120 : 45) * 15; i++) {
      const r: ReturnType<typeof ascentFrame> = await page.evaluate(ascentFrame)
      if (r.phase === 'protocol') { finished = true; break }
      if (r.canFill && r.depth >= 25) {
        await press(2, '#mouthfill')
        await lift(2)
      }
      if (r.phase === 'plate' && !fixed) {
        assert(Math.abs(r.depth - target) < .1, name + ' wrong target')
        fixed = r.controls
        await press(2, '#turn')
        await lift(2)
      }
      if (!fixed) continue
      assert.deepEqual(r.controls, fixed, name + ' moved a button')
      if (!r.points.length) continue
      if (out && r.depth <= marks[0])
        await page.screenshot({ path: resolve(out, name + '-' + marks.shift() + '.jpg'), type: 'jpeg', quality: 80 })
      const at = name + ' at ' + r.depth.toFixed(2) + ' m'
      assert.equal(r.points.length, 3, at + ' missing a hand or mask')
      if (r.depth >= 2) {
        assert.equal(r.panels, 2, at + ' missing instrument backing')
        if (r.layers) layered++
        samples++
      } else finish++
      r.points.forEach((p, j) => {
        const what = at + (j ? ' palm ' + j : ' mask')
        check(!p.cropped && !p.text, what + ' cropped or behind text')
        check(!p.panel, what + ' behind an instrument')
      })
    }
    await lift(1)
    if (site) assert(layered > 10, name + ' did not cross the extra instrument rows')
    assert(finished && samples > 70 && finish > 12, name + ' incomplete ascent')
    assert.deepEqual(errors, [])
    console.log(name, samples, 'ascent samples and', finish, 'at the finish')
  } finally {
    await context.close()
  }
}

const [onlyView, onlyWidth] = process.argv.slice(2), failures: string[] = []
const check = (ok: unknown, what: string) => { if (!ok) failures.push(what) }
try {
  if (!onlyView || onlyView === 'ascent') {
    for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 760], [430, 932]]) {
      if (onlyWidth && +onlyWidth !== w) continue
      for (const code of ['CNF', 'FIM', 'CWT', 'CWTB']) await checkAscent(w, h, code)
      // Short enough for the alternate framing, but the full-width
      // speed readout still extends over the pulling arm.
      if (w === 375) await checkAscent(w, 600, 'FIM')
      // Both Angelita and El Pit add a water label and a thermocline
      // row to the left panel. Check a full crossing of those layers.
      if (w === 320) await checkAscent(w, h, 'FIM', 2, 40)
      if (w === 390) {
        await checkAscent(w, h, 'CWT', 2, 40)
        await checkAscent(w, h, 'CWT', 35, 30)
      }
    }
  }
  for (const view of ['side', 'first']) for (const [width, height] of [[320, 568], [320, 693], [390, 760], [430, 932]]) {
    if (onlyView && onlyView !== view || onlyWidth && +onlyWidth !== width) continue
    const name = view + '-' + width + 'x' + height
    const began = performance.now()
    const { context, page, errors, press, lift } = await open(width, height, view)
    // Transitions run on the real clock, and would lag behind the stepped one.
    await page.addStyleTag({ content: '#hud *, #hud *::before { transition:none !important }' })
    await page.evaluate(() => {
      window['clock'].hold()
      // A button may change state during a turn. It shouldn't write the
      // same accessibility or visibility state to the DOM on every frame.
      window['controlWrites'] = 0
      new MutationObserver(records => { window['controlWrites'] += records.length })
        .observe(document.querySelector('#hud'), {
          subtree: true, attributeFilter: ['hidden', 'disabled', 'aria-pressed'],
        })
    })
    await press(1, '#thrust')
    type Seen = Awaited<ReturnType<typeof step>>
    const step = (n = 2) => page.evaluate(look, n) as Promise<ReturnType<typeof look>>
    let beside = Infinity, now: Seen, fixed: Seen, nearest = { gap: Infinity } as Seen, worst = {} as Record<string, [number, string]>
    let last: { title: string, charge: boolean, left: number }
    const titles = new Set<string>(), lowest = {} as Record<string, Seen>
    const keep = async (label: string) => {
      if (out) await page.screenshot({ path: resolve(out, name + '-' + label + '.jpg'), type: 'jpeg', quality: 80 })
      const c = await contrast(page) as Record<string, number>
      for (const k in c) if (!(c[k] >= worst[k]?.[0])) worst[k] = [+c[k].toFixed(2), label]
    }
    const tap = async (at: string) => { await press(2, at); await lift(2) }
    const watch = () => {
      if (now.phase === 'Descent') fixed ??= now
      if (!fixed) return
      check(now.held, name + ': the kick was let go at ' + now.depth.toFixed(1))
      for (const k of ['thrust', 'turn']) check(String(now[k]) === String(fixed[k]), name + ': ' + k + ' moved at ' + now.depth.toFixed(1))
      check(!now.over, name + ': wider than the screen')
      const { instruments: i, resource: r } = now.gauges
      if (i && r) check(i[2] <= r[0], name + ': the two groups of readouts meet by ' + (i[2] - r[0]).toFixed(1) + ' px at ' + now.depth.toFixed(1))
      for (const [l, , r, b] of now.trainer) check(l >= 0 && (!now.charge || b <= now.charge[1] || r <= now.charge[0]) && b <= now.thrust[1], name + ': "' + now.title + '" is over a button')
      // A prompt that stays may not change sides while it is being read.
      const left = Math.min(...now.trainer.map(r => r[0]))
      if (now.title && last?.title === now.title && last.charge === !!now.charge)
        check(Math.abs(left - last.left) < 30, name + ': "' + now.title + '" jumped from ' + last.left.toFixed(0) + ' to ' + left.toFixed(0) + ' px')
      last = { title: now.title, charge: !!now.charge, left }
      if (now.depth > 3) {
        titles.add(now.title + ' · ' + now.hint + ' [' + now.trainer.length + ' lines]')
        if (now.gap < nearest.gap) nearest = now
        beside = Math.min(beside, now.beside)
        const key = now.turned < 0 ? 'down' : 'turn'
        if (!(now.low < lowest[key]?.low)) lowest[key] = now
      }
    }
    const marks = [8.1, 10, 12, 14.1]
    while (true) {
      now = await step()
      watch()
      if (now.eq) await tap('#eq')
      if (now.depth >= marks[0]) await keep('down-' + marks.shift())
      if (!marks.length) break
      assert(now.t < 60, 'The dive never came to 14 m')
    }
    await page.evaluate(() => window['actions'].splice(0))
    await tap('#turn')
    for (const age of [.2, .45, .52, .6, .7, .9, 1.1, 1.3, 1.6, 2, 2.6, 3.4]) {
      do { now = await step(); watch() } while (now.turned < 0 || now.t - now.turned < age * now.pace)
      await keep('turn-' + age.toFixed(2))
    }
    const writes = await page.evaluate(() => window['controlWrites'])
    check(writes < 40, name + ': ' + writes + ' control state writes during the turn')
    const actions = await page.evaluate(() => window['actions'].splice(0))
    check(actions.filter(a => a === 'turn').length === 1 && actions.length === 1, name + ': actions ' + actions)
    check(now.up && now.held, name + ': no ascent on the held kick')
    check(nearest.gap >= 8, name + ': a hand is ' + nearest.gap.toFixed(1) + ' px from "' + nearest.title + '" at ' + nearest.depth.toFixed(1) + ' m')
    check(beside > 0, name + ': a hand is behind the Charge button')
    for (const [k, [ratio, label]] of Object.entries(worst)) check(ratio >= 4.5, name + ': ' + k + ' has a contrast of ' + ratio + ' at ' + label)
    console.log(name, ((performance.now() - began) / 1000).toFixed(1) + ' s', '· nearest hand (px)', +nearest.gap.toFixed(1), 'at', nearest.depth.toFixed(1), nearest.title, '· nearest to Charge', +beside.toFixed(1), '· least contrast', JSON.stringify(worst))
    if (process.env.VERBOSE) console.log([...titles].join('\n') + '\n' + Object.entries(lowest).map(([k, n]) => k + ' lowest hand ' + n.low.toFixed(0) + ' at ' + n.depth.toFixed(1) +
      ', row from ' + n.thrust[1].toFixed(0) + ', charge from ' + (n.charge?.[1].toFixed(0) ?? '-') + ', prompt from ' + Math.min(...n.trainer.map(r => r[1])).toFixed(0)).join('\n'))
    await lift(1)
    assert.deepEqual(errors, [])
    await context.close()
  }
} finally {
  await browser.close()
}
const list = [...new Set(failures)]
assert(!list.length, list.join('\n'))
console.log('PASS · Phone instruments, swimmer and touch controls ·', onlyView || 'early turns and ascents')
