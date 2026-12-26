// bun qa/first-picture.ts [site]
// A first visit by link, in a real browser that has never seen these shaders:
// from the loading screen to three seconds after the first picture. Once the
// curtain is up nothing may hold the picture still.
import assert from 'node:assert/strict'
import { bundle, entries, root } from '../tools/bundle.ts'
import { fresh } from '../src/equipment.ts'
import { key } from '../src/profile.ts'
import { browser, tab } from './picture.ts'

const [site = '1'] = process.argv.slice(2), bin = await browser()
if (!bin) {
  console.log('First picture · NOT CHECKED: no Chromium found. Set CHROME_BIN.')
  process.exit(0)
}
// Runs in the page before its own script.
function watch(profile: string, state: string, salt: number) {
  localStorage.setItem(profile, state)
  // A number that no shader had before. The system keeps compiled copies.
  const source = WebGL2RenderingContext.prototype.shaderSource
  WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
    const odd = text.includes('gl_Position') ? `if(gl_VertexID==-${salt})return;` : `if(gl_FragCoord.x<-${salt}.)discard;`
    source.call(this, shader, text.replace(/void main\s*\(\s*(void)?\s*\)\s*\{/, main => main + odd))
  }
  const { linkProgram } = WebGL2RenderingContext.prototype
  WebGL2RenderingContext.prototype.linkProgram = function (program) {
    if (!seen.up && document.querySelector('#hud')?.checkVisibility({ visibilityProperty: true })) seen.crowded++
    linkProgram.call(this, program)
  }
  const seen = (window as any).seen = { up: 0, under: 0, crowded: 0, frames: [] as number[], errors: [] as string[] }
  addEventListener('error', (e: ErrorEvent) => seen.errors.push(e.message))
  let covered = false, last = 0
  requestAnimationFrame(function look() {
    const now = performance.now(), cover = document.querySelector('.loading, .awaitScenery')
    if (cover) {
      covered = true
      if (document.querySelector('#timer')?.textContent) seen.under++
    } else if (seen.up) seen.frames.push(Math.round(now - last))
    else if (covered && document.querySelector('canvas')) seen.up = now
    last = now
    requestAnimationFrame(look)
  })
}
const script = await bundle(entries.game)
const server = Bun.serve({
  hostname: '127.0.0.1', port: 0,
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === '/build/game.js') return new Response(script, { headers: { 'Content-Type': 'text/javascript' } })
    const file = Bun.file(root + '/docs' + (pathname === '/' ? '/index.html' : pathname))
    return await file.exists() ? new Response(file) : new Response('Not found', { status: 404 })
  },
})
try {
  for (const [quality, size] of [['High', [1280, 720]], ['Low', [390, 844]]] as const) {
    const state = JSON.stringify({ ...fresh(), quality, sound: false, soundChosen: true })
    let worst = Infinity, limit = 33
    // Another program can hold a frame. Three visits in a row are no accident.
    // On a busy computer every frame can come late. The two seconds after the
    // first three show how late.
    for (let visit = 0; visit < 3 && worst > limit; visit++) {
      const seen = await tab(bin, 'about:blank', [...size], async (run, send) => {
        await send('Page.enable', {})
        await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${watch})(${[key, state, 100000 + Math.floor(1e6 * Math.random())].map(x => JSON.stringify(x)).join()})` })
        await send('Page.navigate', { url: `${server.url.href}?silent=1#surface-${site}` })
        for (let i = 0; !await run('window.seen?.up && performance.now() > seen.up + 5000'); i++) {
          assert(i < 300, 'The curtain never rose')
          await Bun.sleep(100)
        }
        return run('seen')
      })
      let at = 0
      const frames: number[][] = seen.frames.map((ms: number) => [at += ms, ms]), first = frames.filter(([at]) => at < 3000)
      worst = Math.max(...first.map(([, ms]) => ms))
      limit = Math.max(33, ...frames.slice(first.length).map(([, ms]) => ms))
      console.log(`${quality}: picture after ${(seen.up / 1000).toFixed(1)} s, ${seen.under} frames under the curtain, then the longest ${worst} ms of at most ${limit}`,
        first.filter(([, ms]) => ms > 40).map(([at, ms]) => `· ${ms} ms at ${at}`).join(' '))
      assert.deepEqual(seen.errors, [])
      // The browser builds shaders of its own the first time it paints the
      // instruments. That belongs behind the curtain.
      assert(seen.under > 3, 'The instruments are painted for the first time when the curtain is up')
      // Those shaders stop the driver's queue if they are asked for in the
      // middle of it. No shader of the dive is then done for a second.
      assert.equal(seen.crowded, 0, 'The instruments are painted while the driver builds the dive')
    }
    assert(worst <= limit, `${quality}: one frame takes ${worst} ms in the first three seconds`)
  }
} finally {
  server.stop(true)
}
console.log('PASS · first picture')
