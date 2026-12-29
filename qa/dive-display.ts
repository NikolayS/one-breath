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
  await page.goto(link)
  await ready()
  await mode(true)
  assert.deepEqual(errors, [])
  console.log('PASS ·', engine, 'pause and Settings share one display preference')
} finally {
  await browser.close()
}
