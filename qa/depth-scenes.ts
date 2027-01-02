// Optional browser check against a local preview, set up like webgl-loss.ts.
// Runs qa/render.html?suite=depth muted and headless. Every scene has to report,
// so one that drops out fails as well.
//   bun qa/depth-scenes.ts [port]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const cards = ['Blue Hole', 'Dean’s Blue Hole', 'Panglao', 'Kalamata', 'Amed', 'Spiegel Grove', 'Molokini Crater',
  'Great Blue Hole', 'Laguna de Apoyo', 'Lake Garda', 'Barracuda Lake', 'Devil’s Den', 'Cenote El Pit', 'Cenote Zapote']
const divers = ['Blue Hole', 'Lighthouse Bay', 'La Jolla Cove', 'La Jolla Shores', 'Casino Point', 'Children’s Pool · Offshore']
// The Blue Hole is Dahab, where outlines once stood out from 76 m below them.
const clearWater = ['Blue Hole', 'Dean’s Blue Hole', 'Panglao', 'Amed']
const overhead = [...clearWater, 'Lake Garda']
const scenes = [...cards.map(site => site + ' · cards out of sight '), ...divers.map(site => site + ' · other divers at the end of sight '),
  ...overhead.map(site => site + ' · sharpest edge overhead '), 'Beyond the Arch · ', 'The Arch · ']
for (const quality of ['Low','High']) {
  for (const name of [...clearWater.map(site => site + ' · sharpest edge overhead '), 'Beyond the Arch · ', 'The Arch · '])
    scenes.push('Clear ' + quality + ' · ' + name)
}
assert.equal(scenes.length, 39)

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 5091)
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_BIN,
  args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input',
    '--disable-background-networking', '--enable-unsafe-swiftshader'],
})
try {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 960, height: 600 } })
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(origin + '/qa/render.html?suite=depth')
  // The page enables its button when it is done, whether it passed or not.
  await page.waitForFunction(() => !document.querySelector('button').disabled &&
    !/^(Loading|Looking)/.test(document.querySelector('pre').textContent), null, { timeout: 480000 })
  const report: string[] = (await page.locator('pre').innerText()).trim().split('\n')
  assert.deepEqual(errors, [])
  assert.equal(report.pop(), 'Complete', 'The depth page failed:\n' + report.join('\n'))
  const missing = scenes.filter(scene => report.filter(line => line.startsWith(scene)).length !== 1)
  assert.deepEqual(missing, [], 'Scenes without a report')
  for (const line of report) console.log('PASS ·', line)
  // The page holds the limit. Amed has the least room below it, so say how much.
  const limit = Number(readFileSync(new URL('./browser/depth.ts', import.meta.url), 'utf8').match(/if \(edge > (\d+) \|\|/)?.[1])
  const amed = Number(report.find(line => line.startsWith('Amed · sharpest edge')).match(/ m (\d+) \/ 255/)?.[1])
  assert(amed <= limit, 'No margin to read for Amed')
  console.log('WATCH · Amed · sharpest edge overhead', amed, 'of', limit, 'allowed,', limit - amed, 'to spare')
} finally {
  await browser.close()
}
