// Optional browser check on the built game. The network is blocked and
// assets come from docs/ so a stale preview server cannot affect the test.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import { ascentDemo } from '../src/film.ts'
import { fresh } from '../src/equipment.ts'
import { key as profileKey } from '../src/profile.ts'
import { splitClock } from '../src/pace.ts'

const browsers = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const engine = process.argv[2] || 'chromium'
assert(['webkit', 'chromium'].includes(engine))
const origin = 'http://127.0.0.1:5091'
const root = resolve(import.meta.dir, '../docs')
const browser = await browsers[engine].launch(engine === 'webkit' ? {
  headless: true, executablePath: process.env.WEBKIT_BIN,
} : {
  headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input',
    '--disable-background-networking', '--enable-unsafe-swiftshader'],
})
try {
  const context = await browser.newContext({
    viewport: { width: 884, height: 455 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    const file = resolve(root, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname))
    if (url.origin !== origin || !file.startsWith(root + sep)) return route.abort()
    return route.fulfill({ path: file })
  })
  await context.addInitScript(() => {
    const block = () => { throw Error('Audio output disabled in layout tests') }
    for (const name of ['AudioContext', 'webkitAudioContext', 'Audio'])
      Object.defineProperty(window, name, { value: class { constructor() { block() } } })
    HTMLMediaElement.prototype.play = block
    if (window.speechSynthesis) window.speechSynthesis.speak = block
  })
  const page = await context.newPage()
  // The FPS counter is now opt-in. Exercise it when changing cameras.
  await page.addInitScript(key => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ showFPS: true, sound: false, soundChosen: true }))
  }, profileKey)
  page.setDefaultTimeout(45000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin + '/?silent=1#ascent?site=0&code=CWT&target=80&system=AIDA')
  const turn = page.locator('#keyframe')
  await turn.click()
  await page.waitForFunction(() => document.querySelector('#readout')?.textContent.startsWith('80.0 m'))
  // While studying the blade, compare the exact same instant through
  // the mask or on the broadcast. Either shortcut may be nested.
  const camera = () => new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('view')
  const blade = page.locator('#bladeView')
  const orbit = page.locator('#orbit')
  const moment = await page.locator('.scrub input').inputValue()
  await blade.tap()
  assert.equal(camera(), 'fin')
  for (const mode of ['fin', 'fin-orbit', 'orbit']) {
    if (mode === 'fin-orbit') await orbit.tap()
    if (mode === 'orbit') await blade.tap()
    for (const [outer, inner] of [['v', 'b'], ['b', 'v']]) {
      const path = []
      for (const key of [outer, inner, inner, outer]) {
        await page.keyboard.press(key)
        path.push(camera())
      }
      const views = outer === 'v' ? ['first', 'broadcast'] : ['broadcast', 'first']
      assert.deepEqual(path, [...views, views[0], mode])
      assert.equal(await blade.getAttribute('aria-pressed'), String(mode !== 'orbit'))
      assert.equal(await orbit.evaluate(el => el.classList.contains('selected')), mode !== 'fin')
      assert.equal(await page.locator('.scrub input').inputValue(), moment)
      assert.equal(await page.locator('#run').getAttribute('aria-label'), 'Play replay')
    }
  }
  await orbit.tap()
  assert.equal(camera(), 'side')
  assert.equal(await page.locator('.fps').textContent(), '', 'Paused camera changes are not an FPS sample')
  const graph = page.locator('#speedTrace')
  const scrub = page.locator('.scrub input')
  assert.equal(await page.locator('.speedPlot').count(), 0)
  await graph.tap()
  await page.locator('.speedPlot').waitFor()
  assert(page.url().includes('graph=speed'))
  await scrub.focus()
  const at = Number(await scrub.inputValue())
  await page.keyboard.press('ArrowLeft')
  assert(Math.abs(+await scrub.inputValue() - at + .01) < .001)
  const plot = await page.locator('.speedPlot').boundingBox()
  await page.touchscreen.tap(plot.x + plot.width / 4, plot.y + 5)
  const fraction = await scrub.evaluate((el: HTMLInputElement) =>
    (+el.value - +el.min) / (+el.max - +el.min))
  assert(Math.abs(fraction - .25) < .02)
  await page.waitForFunction(() => document.querySelector('.variation')?.textContent.includes('m/s'))
  const savedTime = await scrub.inputValue()
  assert.equal(new URLSearchParams(page.url().split('#')[1].split('?')[1]).get('at'), savedTime,
    'The shared replay must keep the time selected by touch')
  await page.reload()
  await page.locator('.speedPlot').waitFor()
  assert.equal(await scrub.inputValue(), savedTime)
  const zoom = page.locator('#speedZoom')
  await zoom.tap()
  assert(page.url().includes('graph=10s'))
  assert.equal(await zoom.getAttribute('aria-pressed'), 'true')
  const span = () => scrub.evaluate((el: HTMLInputElement) => +el.max - +el.min)
  assert(Math.abs(await span() - 10) < .001)
  await page.reload()
  await page.locator('.speedPlot').waitFor()
  assert.equal(await scrub.inputValue(), savedTime)
  assert(Math.abs(await span() - 10) < .001)
  await turn.click()
  await page.waitForFunction(() => document.querySelector('#readout')?.textContent.startsWith('80.0 m'))
  assert(+await scrub.inputValue() > Number(savedTime) + 10)
  await page.locator('#speedFull').tap()
  assert(await span() > 100)
  await graph.focus()
  await page.keyboard.press('Space')
  assert.equal(await graph.getAttribute('aria-expanded'), 'false')
  assert(!page.url().includes('graph=speed'))
  assert.equal(await page.locator('#run').getAttribute('aria-label'), 'Play replay')
  await graph.tap()
  // Use the widest speed label. Ensure a tap on Turn still lands on
  // that button and no control sits in the centre over the bottom plate.
  for (let i = 0; i < 5; i++) await page.locator('#filmSpeed').click()
  assert.equal(await page.locator('#filmSpeed').textContent(), '0.25×')
  for (const broadcast of [false, true]) {
    if (broadcast) await page.locator('.film .broadcastSwitch').click()
    for (const [width, height] of [[884,455], [568,320], [667,375], [844,390], [1024,648], [390,709]]) {
      await page.setViewportSize({ width, height })
      await turn.click()
      const problem = await page.locator('.scrub').evaluate((bar: HTMLElement) => {
        const box = bar.getBoundingClientRect()
        if (box.left < 0 || box.right > innerWidth || box.bottom > innerHeight || bar.scrollWidth > bar.clientWidth)
          return 'controls overflow'
        if (innerWidth > innerHeight && box.left < innerWidth * .59 && box.right > innerWidth * .43)
          return 'controls cover the line'
        const ranges = bar.querySelector('.speedRanges')?.getBoundingClientRect()
        if (ranges?.width && ranges.right - bar.querySelector('#speedZoom').getBoundingClientRect().right > 2)
          return 'unused area inside the speed range switch'
        if (bar.querySelector('.variation')?.getBoundingClientRect().height > 22)
          return 'wrapped speed change'
        for (const item of bar.querySelectorAll('button,input')) {
          const r = item.getBoundingClientRect()
          if (!r.width) continue
          if (!item.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
            return 'blocked ' + (item.id || item.className)
        }
        return ''
      })
      assert.equal(problem, '', [width, height, broadcast ? 'broadcast' : 'orbit', problem].join(' '))
    }
    await page.locator('#surfaceAt').click()
    await page.waitForFunction(() => document.querySelector('#readout')?.textContent.includes('Surface'))
    assert.equal(await page.locator('.variation').textContent(), '')
    assert.equal(await page.locator('.speedPlot').isVisible(), !broadcast)
  }
  // At quarter speed the longer Midpoint label used to push the
  // surface button past the right border in the lane camera.
  await page.setViewportSize({ width: 568, height: 320 })
  await page.goto(origin + '/?silent=1&pool=1#preview-4')
  await turn.click()
  assert.equal(await turn.textContent(), 'Midpoint')
  await graph.tap()
  for (const [width, height] of [[320,568], [390,709], [520,320], [568,320], [700,390]]) {
    await page.setViewportSize({ width, height })
    for (const id of ['surfaceAt','keyframe']) {
      await page.locator('#' + id).click()
      await page.waitForFunction((surface: boolean) =>
        document.querySelector('#readout')?.textContent.includes('Surface') === surface, id === 'surfaceAt')
      const issue = await page.locator('.scrub').evaluate((el: HTMLElement) => {
        const labels = el.querySelector('.traceLabels').getBoundingClientRect()
        if (el.scrollWidth > el.clientWidth) return 'overflow'
        for (const element of el.querySelectorAll('#filmStat, #speedTrace')) {
          const b = element.getBoundingClientRect()
          if (b.left < labels.right && b.right > labels.left && b.bottom > labels.top && b.top < labels.bottom)
            return 'overlap with ' + element.id
        }
        return ''
      })
      assert.equal(issue, '', [width, height, id, issue].join(' '))
    }
  }
  await graph.tap()
  await page.setViewportSize({ width: 568, height: 320 })
  for (let i = 0; i < 5; i++) await page.locator('#filmSpeed').click()
  for (const broadcast of [false, true]) {
    if (broadcast) await page.locator('.film .broadcastSwitch').click()
    assert(await page.locator('.scrub').evaluate((bar: HTMLElement) =>
      bar.scrollWidth <= bar.clientWidth && bar.getBoundingClientRect().top > innerHeight * .63))
    await page.locator('#surfaceAt').click()
    await turn.click()
  }
  // Compare from the same VWT turn without touching the player's fin slot.
  await page.goto(origin + '/?silent=1&vwt=1#ascent?site=1&code=VWT&target=60&fin=mono&graph=10s')
  const bladeChoice = page.locator('#returnBlade')
  const wearing = () => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.tune?.vwtMono, profileKey)
  await turn.tap()
  const worn = await wearing()
  for (const [width, height] of [[320,568], [520,320], [568,320], [390,844]]) {
    await page.setViewportSize({ width, height })
    assert(await page.locator('.returnChoices').evaluate(choices =>
      [...choices.querySelectorAll('button')].every(button => {
        const b = button.getBoundingClientRect()
        const scrub = document.querySelector('.scrub').getBoundingClientRect()
        return b.right < innerWidth * .47 && b.bottom < scrub.top &&
          button.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))
      })), [width, height, 'VWT comparison switches'].join(' '))
  }
  await blade.tap()
  await page.locator('#returnPace').tap()
  await page.locator('#returnPace[aria-pressed=true]').waitFor()
  assert.equal(camera(), 'fin')
  await bladeChoice.tap()
  await page.locator('#returnBlade[aria-pressed=false]').waitFor()
  assert.equal(camera(), 'side')
  assert(!page.url().includes('fin=mono') && page.url().includes('pace=relaxed'))
  assert.equal(await blade.count(), 0)
  await bladeChoice.tap()
  await page.locator('#returnBlade[aria-pressed=true]').waitFor()
  assert(page.url().includes('fin=mono') && page.url().includes('graph=10s'))
  assert.equal(await wearing(), worn)
  const buoy = '#surface-0?code=CWT&target=80'
  await page.goto(origin + '/?silent=1&buoy=1' + buoy + '&view=first')
  const eyes = page.locator('[data-do="firstView"]')
  await eyes.waitFor()
  // The HUD is painted under the loading cover before it accepts taps.
  await page.locator('#hud:not([inert])').waitFor()
  await page.locator('#game .loading').waitFor({ state: 'hidden' })
  assert.equal(await eyes.textContent(), 'Track camera')
  for (const [width, height] of [[320,568], [375,580], [375,635], [390,844], [430,932],
    [568,320], [740,360], [844,390], [1366,768], [914,586]]) {
    await page.setViewportSize({ width, height })
    const blocker = await eyes.evaluate((button: HTMLButtonElement) => {
      const b = button.getBoundingClientRect()
      if (b.left < 0 || b.right > innerWidth || !button.contains(document.elementFromPoint(
        b.left + b.width / 2, b.top + b.height / 2))) return 'not tappable'
      for (const node of document.querySelectorAll('#vitals, #trainer, .diveHead, .command')) {
        const r = node.getBoundingClientRect()
        if (r.bottom > b.top && r.top < b.bottom && r.right > b.left && r.left < b.right)
          return node.id || node.className
      }
      return ''
    })
    assert.equal(blocker, '', [width, height, 'first-person control', blocker].join(' '))
  }
  await eyes.tap()
  assert.equal(new URL(page.url()).hash, buoy)
  await page.keyboard.press('c')
  await page.keyboard.press('v')
  assert.equal(new URL(page.url()).hash, buoy + '&view=first')
  assert.equal(await eyes.textContent(), 'Chase camera')
  await page.keyboard.press('v')
  assert.equal(await eyes.textContent(), 'First person')
  await eyes.click()
  await page.keyboard.press('Space')
  await page.locator('#hud.count').waitFor()
  assert.equal(await eyes.textContent(), 'Chase camera', 'Space toggled the camera back')

  // Put the quicker turn first in a private logbook. Compare the final
  // half-length, where the two elapsed clocks are already out of sync.
  const plan = { site: 4, code: 'DYN', target: 125, system: 'AIDA' }
  const logs = [.15, 3.35].map((hold, i) => {
    const { film, kit, time, trace } = ascentDemo({ ...plan, hold })
    return { ...plan, mode: 'Training', card: 'white', result: plan.target, film, kit, time, trace,
      energy: Math.round(film.at(-1)[3] / 10), when: Date.now() - 3600000 * i, points: 62.5, credits: 130 }
  })
  // A monofin in the player's kit should never change an older bifin film.
  const sled = { site: 1, code: 'VWT', target: 45, system: 'AIDA' }
  for (const vwtMono of [1, 0]) {
    const { film, kit, time, trace } = ascentDemo({ ...sled, vwtMono })
    if (!vwtMono) assert(!('vwtMono' in kit))
    logs.push({ ...logs[1], ...sled, result: sled.target, film, kit, time, trace,
      energy: Math.round(film.at(-1)[3] / 10), when: Date.now() - 3600000 * logs.length })
  }
  const save = JSON.stringify({ ...fresh(), ...plan, tune: { vwtMono: 1 }, sound: false, soundChosen: true, logs })
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [profileKey, save])
  await page.goto(origin + '/?silent=1#logbook')
  await page.locator('[data-do="entry.0"]').tap()
  for (const [width, height] of [[320,568], [844,390], [390,800]]) {
    await page.setViewportSize({ width, height })
    assert(await page.locator('#sheet .lengths').evaluate(card =>
      [card, ...card.querySelectorAll('.splitRow, .splitRow>*')].every(e => e.scrollWidth <= e.clientWidth + 1)))
  }
  for (const action of ['legReplay.0-2', 'momentReplay.0-1', 'momentReplay.0']) {
    await page.locator('[data-do="' + action + '"]').tap()
    assert.equal(await turn.innerText(), 'Wall')
    assert.equal(await orbit.evaluate(el => el.classList.contains('selected')), false)
    await turn.tap()
    await page.waitForFunction(() => document.querySelector('#readout')?.textContent.startsWith('100.0 m'))
    assert.equal(await page.locator('#filmStat').innerText(), 'Wall · 0.00 s')
    assert.equal(await page.locator('#run').getAttribute('aria-label'), 'Play replay')
    const total = splitClock(logs[action.endsWith('-1') ? 1 : 0])
    await page.locator('#surfaceAt').tap()
    await page.waitForFunction(v => document.querySelector('#stamp')?.textContent === v, total + ' / ' + total)
    await page.locator('#exitFilm').tap()
    await page.locator('#sheet .lengths').waitFor()
  }
  await page.setViewportSize({ width: 320, height: 568 })
  for (const [i, label] of [[2, 'Monofin'], [3, 'Bifins']] as const) {
    await page.goto(origin + '/?silent=1&saved=' + i + '#logbook')
    await page.locator('[data-do="entry.' + i + '"]').tap()
    const card = page.locator('#sheet .legCard:not(.paceSamples)')
    assert.equal(await card.locator('h3').innerText(), 'VWT · ' + label)
    assert(!await card.evaluate(c => c.classList.contains('paired') || c.scrollWidth > c.clientWidth + 1))
    await page.locator('[data-do="legReplay.' + i + '-2"]').tap()
    await turn.tap()
    assert.equal(await blade.count(), +(i === 2))
    assert.equal(await bladeChoice.count(), 0)
    assert.equal(await wearing(), 1)
  }
  assert.deepEqual(errors, [])
  console.log('Variable weight · compare pace and fins on previews, preserve both personal recordings')
  console.log('Pool splits · previous and current wall contact, camera alignment, finish time and return to entry')
  console.log('Buoy camera · ten viewports, first-person link, touch, keyboard and return to Chase')
  console.log('Speed graph · seek by touch and keyboard, reload, pool and broadcast layout')
  console.log('Replay controls · six viewports, orbit and broadcast, quarter speed, turn, surface and pool midpoint')
} finally {
  await browser.close()
}
