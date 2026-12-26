import assert from 'node:assert/strict'
// The game's address, in the real page: on the home screen, in the menu, in
// Settings, on the result card, on every picture that can be shared and on the
// buoy. Small, whole and out of the way of the controls, on phone and desktop.
import { bundle, entries, root } from '../tools/bundle.ts'
import { ascentDemo } from '../src/film.ts'
import { fresh } from '../src/equipment.ts'
import { key as profileKey } from '../src/profile.ts'
import { browser, tab } from './picture.ts'

const name = 'freediver.dev', home = 'https://freediver.dev/'
const plan = { site: 31, code: 'CWT', target: 10, system: 'AIDA' }
const { film, kit, time, trace } = ascentDemo(plan)
const log = { ...plan, mode: 'Training', card: 'white', reason: 'White card', result: 10, film, kit, time, trace,
  energy: 80, when: Date.now() - 3600000, points: 10, credits: 40 }
const save = JSON.stringify({ ...fresh(), ...plan, sound: false, soundChosen: true, quality: 'Low', logs: [log] })
// Everything painted into a canvas with its place in it, and saved files instead of downloads.
const prelude = `<script>
localStorage.setItem(${JSON.stringify(profileKey)}, ${JSON.stringify(save)})
window.painted = []; window.saved = []
const write = CanvasRenderingContext2D.prototype.fillText
CanvasRenderingContext2D.prototype.fillText = function (text, x, y, most) {
  const p = this.getTransform().transformPoint({ x, y }), size = parseFloat(this.font.match(/([\\d.]+)px/)[1]) * this.getTransform().d
  painted.push({ text, x: p.x, y: p.y, size, align: this.textAlign, width: Math.min(most ?? 1e9, this.measureText(text).width) * this.getTransform().a, w: this.canvas.width, h: this.canvas.height })
  return write.apply(this, arguments)
}
HTMLAnchorElement.prototype.click = function () { saved.push({ name: this.download, href: this.href }) }
HTMLMediaElement.prototype.play = () => Promise.resolve()
</script>`
const bin = await browser()
if (!bin) {
  console.log('SKIPPED · no Chromium for the pages with the address')
  process.exit()
}
const script = await bundle(entries.game, false)
const server = Bun.serve({
  hostname: '127.0.0.1', port: 0,
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === '/build/game.js') return new Response(script, { headers: { 'Content-Type': 'text/javascript' } })
    const file = Bun.file(root + '/docs' + (pathname === '/' ? '/index.html' : pathname))
    if (!await file.exists()) return new Response('Not found', { status: 404 })
    if (pathname !== '/') return new Response(file)
    return new Response((await file.text()).replace('<head>', '<head>' + prelude), { headers: { 'Content-Type': 'text/html' } })
  },
})
const missing: string[] = []
const need = (ok: unknown, text: string) => { if (!ok) missing.push(text) }
try {
  await tab(bin, server.url.href + '?silent=1', [1280, 720], async (run, send) => {
    const until = async (test: string, what: string, seconds = 30) => {
      for (let i = 0; !await run(`!!(${test})`); i++) {
        if (i > 10 * seconds) throw Error('Waited for ' + what)
        await Bun.sleep(100)
      }
    }
    const tap = (selector: string) => run(`document.querySelector(${JSON.stringify(selector)}).click()`)
    // The smallest element with the name inside an area, scrolled into view.
    const seen = (area: string) => run(`(() => {
      const node = [...document.querySelectorAll(${JSON.stringify(area)} + ' *')].filter(e => e.textContent.trim() === '${name}').pop()
      if (!node) return null
      node.scrollIntoView({ block: 'nearest' })
      const b = node.getBoundingClientRect(), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
      return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, size: parseFloat(getComputedStyle(node).fontSize),
        whole: node.scrollWidth <= node.clientWidth + 1 || getComputedStyle(node).display === 'inline',
        open: !!hit && (node.contains(hit) || hit.contains(node)), href: node.closest('a')?.href, wide: document.documentElement.scrollWidth }
    })()`)
    const check = async (area: string, where: string, width: number, linked: boolean) => {
      const at = await seen(area)
      if (!at) return need(false, where + ': no address')
      need(at.left >= 0 && at.right <= width && at.right - at.left > 40 && at.whole && at.open, where + ': address cut off or covered ' + JSON.stringify(at))
      need(at.size >= 10 && at.size <= 16, where + `: address of ${at.size} px`)
      need(at.wide <= width, where + ': the page scrolls sideways')
      need(!linked || at.href === home, where + ': not a link')
    }
    await until(`document.querySelector('#hints') && window.painted && document.querySelector('#kitLine')?.textContent`, 'the home page')
    for (const [width, height] of [[1280, 720], [390, 844], [320, 568], [844, 390]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await Bun.sleep(200)
      const size = `${width}x${height} `
      if (width >= 360) await check('header', size + 'home', width, false)
      for (const [action, where] of [['settings', 'settings'], ['sections', 'menu']]) {
        await tap(`header [data-do="${action}"]`)
        await check('#sheet', size + where, width, true)
        await tap('#sheet [data-do="close"]')
      }
      await run(`location.hash = '#logbook'`)
      await until(`document.querySelector('[data-do="entry.0"]')`, 'the logbook')
      await tap('[data-do="entry.0"]')
      await check('#sheet', size + 'result card', width, true)
      await tap('#sheet [data-do="close"]')
      await tap('header [data-do="home"]')
    }
    await send('Emulation.setDeviceMetricsOverride', { width: 640, height: 400, deviceScaleFactor: 1, mobile: false })

    // On the buoy: under the name, inside the print and not over the stitching.
    await run(`painted.length = 0, location.hash = '#surface-31'`)
    await until(`document.querySelector('.photoLaunch') && !document.querySelector('.loading')`, 'the buoy', 60)
    const print = await run(`painted.filter(p => p.w === 1024 && p.h === 512)`)
    const title = print.find(p => p.text === 'ONE BREATH'), under = print.find(p => p.text === name)
    need(title, 'the buoy lost its name')
    need(under && under.y > title.y + 8 && under.y < 508 && under.size >= 18 && under.size < .7 * title.size, 'buoy: no address under the name ' + JSON.stringify(under))

    // On a photo: in the lower right corner, legible and under a fifth of the width.
    const signed = async (what: string, painted: any) => {
      need(painted, what + ': no address')
      if (!painted) return
      const { x, y, size, width, w, h, align } = painted, right = align === 'right' ? x : x + width
      need(right < w && right > .9 * w && y < h && y > .9 * h, what + ': address out of its corner ' + JSON.stringify(painted))
      need(size >= 11 && width < .22 * w, what + ': address too small or too large ' + JSON.stringify(painted))
    }
    await run(`painted.length = 0, saved.length = 0`)
    await tap('.photoLaunch')
    await until(`document.querySelector('.framing')`, 'photo mode')
    await tap('#shutter')
    await until('saved.length', 'the photo')
    const photo = await run(`(async () => { const i = await createImageBitmap(await (await fetch(saved[0].href)).blob()); return { w: i.width, h: i.height } })()`)
    const mark = await run(`painted.find(p => p.text === '${name}')`)
    await signed('photo', mark)
    need(!mark || mark.w === photo.w && mark.h === photo.h, `photo: ${photo.w}x${photo.h} is not the signed one`)

    // On a recorded clip of a broadcast.
    await run(`painted.length = 0, location.hash = '#broadcast-31'`)
    await until(`document.querySelector('.filmRecord') && !document.querySelector('.loading')`, 'the broadcast', 60)
    await tap('.filmRecord')
    await Bun.sleep(1200)
    // The scene has a buoy of its own, printed on a sheet of 1024 by 512.
    await signed('clip', await run(`painted.find(p => p.text === '${name}' && p.w !== 1024)`))
    need(await run(`painted.some(p => p.text === 'ONE BREATH' && p.w < 1000)`), 'clip: nothing was recorded')
  })
} finally {
  server.stop(true)
}
assert.equal(missing.length, 0, 'The address is missing\n' + missing.join('\n'))
console.log('PASS · The address on the home page, menu, settings, result card, photo, clip and buoy')
