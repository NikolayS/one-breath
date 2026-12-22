// Optional integration check against a local preview. Playwright is only
// needed on the test machine. Keep all saves in a fresh browser context.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const port = Number(process.argv[2] || 5091)
const origin = 'http://127.0.0.1:' + port
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input',
    '--disable-background-networking', '--enable-unsafe-swiftshader'],
})
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 810 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  })
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript(() => {
    const key = 'abyss.game.v1'
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      sound: false, soundChosen: true, site: 0, code: 'CWTB', target: 10,
      training: { xp: 0, practice: {}, best: {} },
      recovery: { since: Date.now(), seconds: 450, deficit: 87.5, load: .55 },
    }))
  })
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  const saved = () => page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('abyss.game.v1'))
    return { logs: s.logs?.length || 0, credits: s.credits, recovery: s.recovery }
  })
  const routes = ['surface-0?code=CWTB&target=10', 'float-2', 'technique/fim', 'broadcast-9', 'arch', 'swim-8']
  for (const [i, hash] of routes.entries()) {
    await page.goto(origin + '/docs/?check=' + i + '#' + hash)
    const view = page.locator('#game canvas').first()
    await view.waitFor()
    const before = await saved()
    const previous = await view.elementHandle()
    await previous.evaluate((canvas: HTMLCanvasElement) => {
      const loss = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
      if (!loss) throw Error('WebGL context loss extension unavailable')
      loss.loseContext()
    })
    await page.getByText('3D view interrupted', { exact: true }).waitFor()
    assert.deepEqual(await saved(), before, hash)
    await page.getByRole('button', { name: 'Retry' }).click()
    await page.waitForFunction((old: HTMLCanvasElement) => {
      const canvas = document.querySelector<HTMLCanvasElement>('#game canvas')
      return canvas && canvas !== old && canvas.getContext('webgl2')?.isContextLost() === false
    }, previous)
    await previous.dispose()
    await view.waitFor()
    assert.deepEqual(await saved(), before, hash)
    assert.deepEqual(errors, [], hash)
    console.log('Recovered', hash)
  }
} finally {
  await browser.close()
}
