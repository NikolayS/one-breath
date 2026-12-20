import { DiveScene } from '../../src/scene.ts'
import { demo, inspect, timeline } from '../../src/film.ts'
import { events, Dive } from '../../src/engine.ts'
import { sites } from '../../src/world.ts'
import { fresh, loadout } from '../../src/equipment.ts'
import { Race } from '../../src/race.ts'

const host = document.querySelector('main'),
  text = document.querySelector('pre'),
  button = document.querySelector('button')
const params = new URLSearchParams(location.search)
const quality = params.get('quality') || 'Balanced'
const duration = Math.max(4, Math.min(90, Number(params.get('duration')) || 12))
const surface = params.get('suite') === 'surface'
const entry = params.get('suite') === 'entry'
const sync = params.get('sync') === '1'
const views = [[0, 1], [-0.7, 0.7], [1.2, 1.5]]
const combos: [string, number, number][] = surface || entry ? [['CWT', 1, 10], ['CWT', 2, 40], ['CWT', 31, 10]] : [
  ['CWTB', 0, 35],
  ['CWT', 48, 25],
  ['DYN', 4, 100],
  ['CNF', 2, 25],
  ['FIM', 1, 25],
]
const waitForFrame = () => new Promise(requestAnimationFrame)
async function run() {
  button.disabled = true
  let results = []
  for (let [code, id, distance] of combos) {
    if (document.hidden)
      await new Promise((resolve) =>
        document.addEventListener('visibilitychange', resolve, { once: true }),
      )
    const state = { ...fresh(), quality, view: 0 }
    if (code === 'CWT') {
      state.owned.push('1-7')
      state.equipped[1] = '1-7'
    }
    const perks = loadout(state, events[code]).perks
    const d = new Dive({ code, site: sites[id], target: distance, perks })
    if (d.pool) d.race = new Race(d, 'Club pace', [])
    const reel = demo(code, id, distance, perks)
    const playback = timeline(reel)
    if (surface || entry) playback.sample(d, -1)
    const world = new DiveScene(host, d, state),
      r = world.renderer
    // Include reflection and transmission passes, even when off screen.
    const reset = r.info.autoReset
    r.info.autoReset = false
    const gl = r.getContext()
    const pixel = new Uint8Array(4)
    const label = code + ' · ' + sites[id].name
    let last = await waitForFrame(),
      elapsed = 0,
      intervals = [],
      cost = [],
      synced = [],
      calls = 0,
      tri = 0,
      stalls = 0
    let header =
      quality + ' · ' + r.domElement.width + '×' + r.domElement.height + ' · ' + duration + ' s each'
    let report = 0
    while (elapsed < duration + 2) {
      const now = await waitForFrame(),
        delta = now - last
      last = now
      if (document.hidden || delta <= 0 || delta > 1500) continue
      elapsed += delta / 1000
      let t = 4 + ((elapsed - 2) / duration) * (reel.time - 6)
      if (elapsed < 2) t = 3 + elapsed * 0.5
      if (entry) {
        // Scrub through the same 300 ms at every refresh rate.
        // Prime both sides of the lens during the warm-up.
        const fraction = elapsed < 2 ? elapsed / 2 : (elapsed - 2) / duration
        t = .405 + .3 * fraction
        playback.sample(d, t)
        world.time = t - playback.start
      } else if (surface) {
        const index = Math.min(2, Math.floor(3 * Math.max(0, elapsed - 2) / duration))
        world.time = elapsed
        world.yaw = views[index][0]
        world.distance = views[index][1]
      } else {
        inspect(d, reel.film, t)
        world.time = t
        world.yaw = 0.85 * Math.sin(t * 0.158) - 0.3
        world.pitch = 0.12 * Math.cos(t * 0.22)
      }
      r.info.reset()
      const ts = performance.now()
      world.render(0)
      const submitted = performance.now() - ts
      if (sync) gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      if (elapsed > 2) {
        if (sync) synced.push(performance.now() - ts)
        cost.push(submitted)
        intervals.push(delta)
        calls += r.info.render.calls
        tri += r.info.render.triangles
        if (delta > 50) stalls++
      }
      if (elapsed > report) {
        text.textContent = [
          header,
          ...results,
          label + ' · ' + Math.max(0, elapsed - 2).toFixed(1) + ' s',
        ].join('\n')
        report = elapsed + 0.45
      }
    }
    const n = intervals.length
    const avg = (a) => a.reduce((s, v) => s + v, 0) / n
    const tail = (a) => a.slice().sort((a, b) => a - b)[Math.floor(n * 0.95)]
    results.push(
      (surface || entry ? label : code) +
        ' ' +
        (1000 / avg(intervals)).toFixed(1) +
        ' fps · ' +
        tail(intervals).toFixed(1) +
        ' ms p95 · ' +
        avg(cost).toFixed(2) +
        ' ms JS · ' +
        (sync ? avg(synced).toFixed(2) + ' ms incl. readback · ' : '') +
        Math.round(calls / n) +
        ' draws · ' +
        Math.round(tri / (1000 * n)) +
        'k tris · ' +
        stalls +
        ' stalls',
    )
    r.info.autoReset = reset
    world.dispose()
    text.textContent = [header, ...results].join('\n')
  }
  text.textContent += '\nComplete'
  button.disabled = false
}
button.onclick = run
run().catch((err) => {
  text.textContent = err.stack
})
