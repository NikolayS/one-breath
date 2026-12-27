// Exercise Gear shop → Tune kit against the actual renderer. A broken
// FIM pose used to leave the previous monofin on screen behind a new label.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 5091)
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input',
    '--disable-background-networking', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 810 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    reducedMotion: 'no-preference', serviceWorkers: 'block',
  })
  const errors: string[] = []
  page.on('pageerror', err => { if (!errors.includes(err.message)) errors.push(err.message) })
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await page.goto(origin + '/docs/?silent=1#shop')
  await page.getByRole('button', { name: 'Tune kit' }).first().click()
  const canvas = page.locator('#turntable canvas'), blades = page.locator('#blades'), site = page.locator('#waterTest')
  const picture = async () => {
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    assert.deepEqual(errors, [])
    return canvas.screenshot()
  }
  await canvas.waitFor()
  await blades.selectOption('mono')
  const mono = await picture()
  for (const style of ['pull', 'bare', 'bi', 'pull']) {
    await blades.selectOption(style)
    assert.equal(await blades.inputValue(), style)
    const frame = await picture()
    if (style !== 'pull') continue
    assert.match(await page.locator('#fit').innerText(), /Free immersion/)
    assert(!mono.equals(frame), 'The screen still shows the monofin')
    assert(!frame.equals(await picture()), 'FIM preview stopped moving')
  }
  console.log('PASS · FIM animates after changing strokes')

  await blades.selectOption('vwtMono')
  const sled = await picture()
  const result = page.locator('#bench h3').first()
  const duration = parseFloat(await result.innerText())
  assert.match(await page.locator('#fit').innerText(), /monofin/i)
  assert.match(await page.locator('#bench').innerText(), /VWT/)
  await blades.selectOption('vwtBi')
  assert(!sled.equals(await picture()))
  assert.match(await page.locator('#fit').innerText(), /bifins/i)
  assert(parseFloat(await result.innerText()) > duration)
  await site.selectOption('4')
  assert.equal(await blades.inputValue(), 'bi')
  for (const name of ['vwtBi', 'vwtMono'])
    assert(await blades.locator('[value="' + name + '"]').evaluate((o: HTMLOptionElement) => o.disabled))
  await site.selectOption('0')
  await blades.selectOption('pull')
  console.log('PASS · VWT uses the chosen blade in the trial and switches back to pool fins')

  await site.selectOption('4')
  assert.equal(await blades.inputValue(), 'bare')
  assert(await blades.locator('[value="pull"]').evaluate((o: HTMLOptionElement) => o.disabled))
  await picture()
  await site.selectOption('2')
  await blades.selectOption('pull')
  await page.setViewportSize({ width: 810, height: 390 })
  await picture()
  assert(await canvas.evaluate((c: HTMLCanvasElement) => c.width === c.clientWidth && c.height === c.clientHeight))
  console.log('PASS · Pool drops the rope and returning to depth restores FIM in landscape')

  await page.setViewportSize({ width: 390, height: 810 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await canvas.scrollIntoViewIfNeeded()
  const still = await picture()
  assert(still.equals(await picture()), 'Reduced motion still auto-rotates')
  const { x, y, width, height } = await canvas.boundingBox()
  await page.mouse.move(x + width / 3, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + 2 * width / 3, y + height / 2, { steps: 5 })
  await page.mouse.up()
  const turned = await picture()
  assert(!still.equals(turned), 'Drag failed to rotate FIM')
  assert(turned.equals(await picture()), 'Reduced motion restarted after dragging')
  assert.deepEqual(errors, [])
  console.log('PASS · Reduced motion keeps the preview still and allows rotation by hand')
} finally {
  await browser.close()
}
