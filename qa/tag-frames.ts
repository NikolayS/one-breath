// bun qa/tag-frames.ts [--intervals] [--paint] [--cold] [--side] [--entry] [--high] [--site=24]
// Play the built site at 1×. The stepped camera tests cannot measure stalls.
// Run one camera per invocation to keep the first sample. Tracing can affect
// timings. Compare the same flags, window size and hardware across builds.
// --intervals prints the full turn window. End, cue, mark and paint times are in
// milliseconds relative to the animation timestamp of the Turn input.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
import { key } from '../src/profile.ts'
import { sites } from '../src/world.ts'
import { root } from '../tools/bundle.ts'
import { splitDive, tagWindow, type DiveFrame, type TagFrame } from './dive-intervals.ts'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const paint = Bun.argv.includes('--paint'), cold = Bun.argv.includes('--cold'), side = Bun.argv.includes('--side')
const entry = Bun.argv.includes('--entry'), high = Bun.argv.includes('--high')
const site = Bun.argv.find(arg => arg.startsWith('--site='))?.slice(7) ?? '0'
const location = sites[Number(site)]
assert(String(location?.id) === site && !location.pool && location.limit >= 10, 'Use the ID of a site with a 10 m line')
assert(!(entry && paint), 'Keep paint tracing separate from the entry measurement')
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN, headless: true,
  args: ['--mute-audio', '--disable-speech-api', '--disable-audio-output', '--disable-audio-input', '--disable-background-networking'],
})
const docs = resolve(root, 'docs'), origin = 'http://127.0.0.1:5091'
try {
  const page = await browser.newPage({
    viewport: high ? { width: 1280, height: 720 } : { width: 390, height: 844 },
    deviceScaleFactor: high ? 1 : 2, isMobile: !high, hasTouch: !high, serviceWorkers: 'block',
  })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    const file = resolve(docs, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname))
    if (url.origin !== origin || !file.startsWith(docs + sep)) return route.abort()
    return route.fulfill({ path: file })
  })
  await page.addInitScript(({ key, salt, quality }) => {
    localStorage.setItem(key, JSON.stringify({ sound: false, soundChosen: true, quality, guided: true, assist: true }))
    for (const name of ['AudioContext', 'webkitAudioContext', 'Audio'])
      Object.defineProperty(window, name, { value: class { constructor() { throw Error('Unexpected audio') } } })
    // As in first-picture.ts, change the program text without changing
    // visible pixels. This exercises cold game programs, not the browser UI.
    if (salt) {
      const source = WebGL2RenderingContext.prototype.shaderSource
      WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
        const branch = text.includes('gl_Position') ? `if(gl_VertexID==-${salt})return;` : `if(gl_FragCoord.x<-${salt}.)discard;`
        source.call(this, shader, text.replace(/void main\s*\(\s*(void)?\s*\)\s*\{/, main => main + branch))
      }
    }
  }, { key, quality: high ? 'High' : 'Low', salt: cold ? 100000 + Math.floor(Math.random() * 1e6) : 0 })
  await page.goto(origin + '/?silent=1#surface-' + site + '?code=CWT&target=10' + (side ? '' : '&view=first'))
  await page.waitForFunction(() => document.querySelector('#hud.ready') && !document.querySelector('.loading'), null, { timeout: 60000 })
  const hardware = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#game canvas'), gl = canvas.getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return [canvas.width, canvas.height, info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)]
  })
  console.log({ hardware, site, high, side, cold, paint })
  if (entry) await page.evaluate(() => {
    const hud = document.querySelector('#hud'), value = document.querySelector('#value')
    const canvas = document.querySelector<HTMLCanvasElement>('#game canvas')
    // Only read the existing HUD, never poll pixels or force a layout.
    const rows: DiveFrame[] = []
    let next = 0
    function sample(t: number) {
      rows.push({ t, lag: performance.now() - t, depth: parseFloat(value.textContent) || 0,
        count: hud.classList.contains('count'), air: hud.classList.contains('inAir'),
        width: canvas.width, height: canvas.height })
      next = requestAnimationFrame(sample)
    }
    next = requestAnimationFrame(sample)
    Object.assign(window, { finishIntervals() { cancelAnimationFrame(next); return rows } })
  })
  await page.keyboard.press('Space')
  await page.locator('#hud.count').waitFor()
  await page.waitForFunction(() => !document.querySelector('#hud').matches('.count, .ready'))
  await page.keyboard.down('Space')
  await page.waitForFunction(() => parseFloat(document.querySelector('#value').textContent) > 4.8)
  const cdp = paint && await page.context().newCDPSession(page)
  const paints: number[] = []
  let mark = 0
  if (cdp) {
    cdp.on('Tracing.dataCollected', ({ value }) => {
      for (const event of value) {
        if (event.name === 'tag-window') mark = event.ts
        if (event.name === 'Paint' && event.args?.data?.nodeName === "DIV class='command'") paints.push(event.ts)
      }
    })
    await cdp.send('Tracing.start', { categories: 'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.invalidationTracking', transferMode: 'ReportEvents' })
  }
  type Run = { rows: TagFrame[], at: number, markAt: number }
  const { rows, at, markAt } = await page.evaluate(() => new Promise<Run>((done, reject) => {
    const value = document.querySelector('#value'), phase = document.querySelector('#phase'), start = performance.now()
    const label = document.querySelector('#turnLabel')
    const rows: TagFrame[] = []
    let at = 0, markAt = 0
    function step(t: number) {
      const callback = performance.now(), depth = parseFloat(value.textContent)
      if (!markAt && depth >= 9.2) markAt = performance.mark('tag-window').startTime
      rows.push({ t, callback, depth, phase: phase.textContent, cue: label.textContent === 'Tag & turn' })
      if (!at && (depth >= 9.9 || phase.textContent === 'Bottom plate')) {
        at = t
        document.querySelector<HTMLButtonElement>('#turn').click()
      }
      if (at && t - at > 4550) return done({ rows, at, markAt })
      if (t - start > 22000) return reject(Error('Did not complete the turn'))
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })) as Run
  await page.keyboard.up('Space')
  if (cdp) {
    const finished = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve))
    await cdp.send('Tracing.end')
    await finished
  }
  assert.deepEqual(errors, [])
  if (entry) {
    const frames = await page.evaluate(() => (window as typeof window & { finishIntervals(): DiveFrame[] }).finishIntervals())
    console.log('Dive intervals (ms)', JSON.stringify(splitDive(frames, at)))
  }
  const timing = tagWindow(rows, at, { markUs: mark, mark: markAt, paintsUs: paints })
  const { intervals, cueMs, paintMs } = timing
  if (paint) console.log('Control row paints in 260 ms', paintMs?.length ?? 'unavailable')
  if (Bun.argv.includes('--intervals')) console.log('Tag intervals (ms)', JSON.stringify(timing))
  assert(intervals.length > 1 && intervals.some(r => r.phase.includes('tag')) && rows.at(-1).depth < 9.3, 'Missed the tag or ascent')
  const sorted = intervals.map(r => r.ms).sort((a, b) => a - b)
  const q = (p: number) => sorted[Math.round((sorted.length - 1) * p)]
  const slow = intervals.filter(r => r.ms > 16.8)
  console.log({ samples: sorted.length, median: q(.5), p99: q(.99), max: q(1), slow: slow.length })
  console.log('Tag cue (ms)', cueMs, 'largest callback gap (ms)', Math.max(...intervals.map(r => r.callbackGap)))
  const delayed = intervals.filter(r => r.delayed)
  if (delayed.length) console.log('Animation or callback intervals over 16.8 ms, first 10', delayed.slice(0, 10))
} finally {
  await browser.close()
}
