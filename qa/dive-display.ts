import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const engine = process.argv[3] || 'chromium'
assert(['chromium', 'webkit'].includes(engine))
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 5091)
const browser = await createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')[engine].launch({
  headless: true, executablePath: engine === 'webkit' ? process.env.WEBKIT_BIN : process.env.CHROME_BIN,
  ...(engine === 'chromium' && { args: ['--mute-audio', '--disable-speech-api',
    '--disable-audio-output', '--disable-audio-input', '--enable-unsafe-swiftshader'] }),
})
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(18000)
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await page.addInitScript(() => {
    const mute = () => { throw Error('Unexpected audio') }
    for (const name of ['AudioContext', 'webkitAudioContext', 'Audio'])
      Object.defineProperty(window, name, { value: class { constructor() { mute() } } })
    HTMLMediaElement.prototype.play = mute
    if (window.speechSynthesis) window.speechSynthesis.speak = mute
  })
  const link = origin + '/docs/?silent=1#surface-2?code=CWTB&target=10'
  const ready = async () => {
    await page.locator('#hud.ready:not([inert]) #thrust').waitFor()
    await page.locator('#game .loading').waitFor({ state: 'detached' })
  }
  const mode = async (expert: boolean) => {
    assert.equal(await page.locator('#displayToggle').getAttribute('aria-pressed'), String(expert))
    assert(await page.locator('html.simpleView').count(), 'Instrument change switched the menu')
  }
  const tapHeart = async () => {
    const heart = await page.locator('#heart svg').boundingBox()
    await page.touchscreen.tap(heart.x + heart.width / 2, heart.y + heart.height / 2)
  }
  await page.goto(link)
  await ready()
  await mode(false)
  await tapHeart()
  await mode(true)
  await page.reload()
  await ready()
  await mode(true)
  console.log('PASS ·', engine, 'pulse toggles Expert, survives reload and leaves the home screen alone')

  await page.locator('#thrust').tap()
  await page.locator('#hud:not(.count,.ready) #thrust').waitFor()
  for (const selector of ['#bpm', '#temperature', '#pressure', '#buoyancy', '#velocity', '#airReadout', '#strain', '#costRate', '#ruler'])
    assert(await page.locator(selector).isVisible(), selector)
  assert.match(await page.locator('#buoyancy').innerText(), /N/)
  assert.match(await page.locator('#temperature').innerText(), /°C/)
  const controls = () => page.locator('#thrust').boundingBox()
  const before = await controls()
  await tapHeart()
  await mode(false)
  assert(!await page.locator('#waterReadout').isVisible())
  assert(await page.locator('#bpm').isVisible())
  assert.deepEqual(await controls(), before)
  await page.keyboard.press('i')
  await mode(true)
  for (const [width, height] of [[320, 568], [568, 320], [390, 844], [1366, 768]]) {
    await page.setViewportSize({ width, height })
    const overlap = await page.evaluate(() => {
      const selectors = ['.instruments', '.resource', '#vitals', '.diveHead .tools']
      const boxes = selectors.map(s => document.querySelector(s)!.getBoundingClientRect())
      return selectors.filter((_, i) => boxes.slice(0, i).some(b => {
        const a = boxes[i]
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
      }))
    })
    assert.deepEqual(overlap, [], width + ' × ' + height)
  }
  console.log('PASS ·', engine, 'live instruments, keyboard, fixed controls and four viewports')

  await page.locator('#hud [data-do=pause]').tap()
  const picker = page.locator('dialog[open] #diveDisplay')
  assert.equal(await picker.inputValue(), 'expert')
  await picker.selectOption('simple')
  await page.locator('[data-do=resume]').tap()
  await mode(false)
  await page.locator('#hud [data-do=pause]').tap()
  await page.locator('dialog[open] [data-do=end]').tap()
  await page.goto(origin + '/docs/?silent=1&from=menu#settings')
  assert.equal(await picker.inputValue(), 'simple')
  await picker.selectOption('expert')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(link + '&view=first')
  await ready()
  await mode(true)
  assert.deepEqual(errors, [])
  console.log('PASS ·', engine, 'pause and Settings share one display preference')

  // A CSS swap used to replace the camera with a "back to previous"
  // button on air. Tap the same physical spot all the way round.
  const cycle = async () => {
    const camera = page.locator('#hud [data-do=view]')
    const box = await camera.boundingBox()
    assert(box && await camera.evaluate((b: HTMLElement) => b.offsetWidth >= 44 && b.offsetHeight >= 44))
    for (const view of ['Broadcast', 'Track', 'Chase', 'First person']) {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
      await page.waitForFunction((name: string) => document.querySelector('#cameraStatus')?.textContent === name + ' camera' &&
        document.querySelector('#hud')!.classList.contains('airing') === (name === 'Broadcast'), view)
      assert(await page.locator('#cameraStatus').evaluate((el: HTMLElement) => {
        const tools = document.querySelector('#hud .tools')!.getBoundingClientRect()
        const box = el.getBoundingClientRect()
        return box.height > 0 && box.right <= tools.left && el.scrollWidth <= el.clientWidth + 1
      }), 'Camera name clipped or covering controls in ' + view)
      if (view === 'Broadcast') assert(await page.locator('#hud').evaluate((el: HTMLElement) => {
        const gauge = el.querySelector<HTMLElement>('.instruments')!.getBoundingClientRect()
        const badge = el.querySelector<HTMLElement>('.station')!.getBoundingClientRect()
        return !gauge.height || !badge.height || badge.top > gauge.bottom
      }), 'The broadcast station covers a readout')
      assert(await camera.isVisible(), 'Lost the camera in ' + view)
    }
  }
  for (let i = 0; i < 3; i++) await cycle()
  await page.setViewportSize({ width: 320, height: 568 })
  await cycle()
  await page.waitForFunction(() => !document.querySelector('#cameraStatus')?.textContent)
  assert(await page.locator('#location').isVisible(), 'Camera label did not give back the site')
  await page.setViewportSize({ width: 390, height: 844 })
  const shortcut = page.locator('dialog[open] [data-do=airNow]')
  for (const label of ['Broadcast camera', 'Return to First person']) {
    await page.locator('#hud [data-do=pause]').tap()
    assert.equal(await shortcut.innerText(), label)
    await shortcut.tap()
  }
  await page.locator('#hud.ownEyes:not(.airing)').waitFor()
  await page.locator('.photoLaunch').tap()
  const show = page.locator('.viewfinder .showControls')
  const image = () => page.touchscreen.tap(190, 350)
  await image()
  assert(await show.isVisible() && !await page.locator('#shutter').isVisible())
  await show.tap()
  assert(await page.locator('#shutter').isVisible())
  if (engine === 'chromium') {
    // Exercise the real pointer capture path. A pinch and a one-finger
    // drag must never toggle the tools. A small finger wobble is a tap.
    const cdp = await page.context().newCDPSession(page)
    const fingers = (type: string, ...xs: number[]) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: xs.map((x, id) => ({ x, y: 350, id })),
    })
    await fingers('touchStart', 145, 245)
    await fingers('touchMove', 115, 275)
    await fingers('touchEnd')
    assert(parseFloat(await page.locator('#photoZoom').innerText()) > 1.3)
    await fingers('touchStart', 145)
    await fingers('touchMove', 205)
    await fingers('touchEnd')
    assert(await page.locator('#shutter').isVisible())
    await fingers('touchStart', 145)
    await fingers('touchMove', 151)
    await fingers('touchEnd')
    await show.tap()
    await cdp.detach()
  }
  await image()
  await image()
  assert(await page.locator('#shutter').isVisible())
  await image()
  assert(await show.isVisible())
  await page.setViewportSize({ width: 320, height: 568 })
  await show.tap()
  await page.touchscreen.tap(150, 230)
  assert(await show.isVisible())
  await page.locator('#closeLens').tap()
  await ready()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#thrust').tap()
  await page.locator('#hud:not(.count,.ready) #thrust').waitFor()
  await cycle()
  await page.goto(origin + '/docs/?silent=1&replay=1#broadcast-31')
  const wake = page.locator('.film .showControls')
  await wake.waitFor()
  await wake.tap()
  await page.locator('#filmCam').tap()
  await page.locator('.film:not(.airing) .photoLaunch').tap()
  await image()
  await show.tap()
  await page.locator('#closeLens').tap()
  await page.locator('#exitFilm').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS ·', engine, 'repeated camera cycles at the buoy and underwater, photo controls and direct exit')
} finally {
  await browser.close()
}
