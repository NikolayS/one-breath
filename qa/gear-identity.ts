// The same item must survive the catalogue, a real WebGL render, and a
// direct product link. Exercise repeated opens in one page to catch a
// stale inspector or exhausted WebGL contexts on smaller screens.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { gear } from '../src/equipment.ts'

const engine = process.argv[3] || 'chromium'
assert(['chromium', 'webkit'].includes(engine))
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 5091)
const browser = await createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')[engine].launch({
  headless: true, executablePath: engine === 'webkit' ? process.env.WEBKIT_BIN : process.env.CHROME_BIN,
  ...(engine === 'chromium' && { args: ['--mute-audio', '--disable-speech-api',
    '--disable-audio-output', '--disable-audio-input', '--enable-unsafe-swiftshader'] }),
})
try {
  const errors: string[] = []
  const page = await browser.newPage({ viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (/too many active WebGL contexts|shader error/i.test(m.text())) errors.push(m.text())
  })
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await page.goto(origin + '/qa/catalogue.html?audit&id=1-6')
  const expected = 4 * gear.filter(g => g.s === 1).length
  assert.deepEqual(errors, [])
  assert.equal(await page.locator('a[download]').getAttribute('data-audit'), String(expected))
  console.log('PASS ·', engine, expected, 'shop and worn monofin comparisons')

  const products = gear.filter(g => g.s <= 2 || g.s === 6 || (g.s === 10 && g.model >= 2))
  const dialog = page.locator('dialog[open]')
  for (const g of products) {
    await page.goto(origin + '/docs/?silent=1#gear/' + g.id)
    await dialog.locator('#finStage canvas').waitFor()
    const item = await dialog.evaluate((node: HTMLDialogElement) => {
      const canvas = node.querySelector('canvas')
      return [node.querySelector('h2, h3')?.textContent, canvas.width > 0 && canvas.height > 0,
        node.scrollWidth <= node.clientWidth, !!node.querySelector('[data-flex]')]
    })
    assert.deepEqual(item, [g.name, true, true, g.s < 2], g.id)
    await dialog.locator('.close').click()
    await dialog.waitFor({ state: 'detached' })
  }
  assert.deepEqual(errors, [])
  console.log('PASS ·', engine, products.length, 'phone product links, canvases, dialog widths and flex controls')
} finally {
  await browser.close()
}
