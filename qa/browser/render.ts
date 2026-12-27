import { DiveScene } from '../../src/scene.ts'
import type { Material, Mesh, ShaderMaterial } from 'three'
import { demo, inspect, timeline } from '../../src/film.ts'
import { events, Dive } from '../../src/engine.ts'
import { sites } from '../../src/world.ts'
import { fresh, loadout } from '../../src/equipment.ts'
import { Race } from '../../src/race.ts'
import { waterline } from './waterline.ts'
import { cloudCheck } from './cloud.ts'
import { checkSwell } from './swell.ts'
import { depthCheck } from './depth.ts'

const host = document.querySelector('main'),
  text = document.querySelector('pre'),
  button = document.querySelector('button')
const params = new URLSearchParams(location.search)
const quality = params.get('quality') || 'Balanced'
const duration = Math.max(4, Math.min(90, Number(params.get('duration')) || 12))
const surface = params.get('suite') === 'surface'
const entry = params.get('suite') === 'entry'
const sync = params.get('sync') === '1'
// Cover the entire duck dive in Chase, including the return to the
// follow camera at 2.35 s. A shorter run missed a second water crossing.
const chase = entry && params.get('view') === '1'
const first = entry && params.get('view') === '2'
const sample = Number(params.get('sample'))
const views = [[0, 1], [-0.7, 0.7], [1.2, 1.5]]
const combos: [string, number, number][] = surface || entry ? [['CWT', 1, 10], ['CWT', 2, 40], ['CWT', 31, 10]] : [
  ['CWTB', 0, 35],
  ['CWT', 48, 25],
  ['DYN', 4, 100],
  ['CNF', 2, 25],
  ['FIM', 1, 25],
]
if (entry) combos.unshift(['CWTB', 0, 10])
if (entry && params.has('site')) {
  const site = combos.find(([, id]) => String(id) === params.get('site'))
  if (!site) throw Error('Entry benchmarks cover sites 0, 1, 2 and 31')
  combos.splice(0, combos.length, site)
}
const waitForFrame = () => new Promise(requestAnimationFrame)
async function run() {
  button.disabled = true
  if (params.get('suite') === 'swell') {
    text.textContent = 'Checking Pacific waves…'
    text.textContent = (await checkSwell(host)) + '\nComplete'
    return
  }
  if (params.get('suite') === 'cloud') {
    text.textContent = cloudCheck(quality === 'Low') + '\nComplete'
    return
  }
  if (params.get('suite') === 'depth') {
    text.textContent = 'Looking up from the deep…'
    text.textContent = (await depthCheck(host)) + '\nComplete'
    return
  }
  if (params.get('suite') === 'waterline') {
    text.textContent = 'Checking the shoreline…'
    text.textContent = (await waterline(host, quality)) + '\nComplete'
    return
  }
  let results = []
  for (let [code, id, distance] of combos) {
    if (document.hidden)
      await new Promise((resolve) =>
        document.addEventListener('visibilitychange', resolve, { once: true }),
      )
    const state = { ...fresh(), quality, view: chase ? 1 : first ? 2 : 0 }
    if (params.get('light') === 'Low light') state.lighting = 'Low light'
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
    const opening = performance.now()
    const world = new DiveScene(host, d, state),
      r = world.renderer
    // Include reflection and transmission passes, even when off screen.
    const reset = r.info.autoReset
    r.info.autoReset = false
    const gl = r.getContext()
    const pixel = new Uint8Array(4)
    const label = code + ' · ' + sites[id].name + (chase ? ' · chase' : first ? ' · first person' : '')
    if (entry) {
      // Report setup separately. Never discard a long first immersion or
      // jump over the split view when a frame blocks for several seconds.
      await waitForFrame()
      await waitForFrame()
      const setup = performance.now() - opening
      // Let decoded textures reach the GPU at the buoy as they would
      // during the live countdown. Keep the lens dry the whole time.
      const ready = performance.now()
      while (performance.now() - ready < 1000) {
        world.render(0)
        await waitForFrame()
      }
      const programs = new Set(r.info.programs)
      let firstLink = -1
      let peak = 0, slowest = 0, js = 0
      let slowFrame = ''
      let splash = '', waterline = ''
      const samples: number[] = []
      for (let frame = 0; frame <= (chase ? 75 : 60); frame++) {
        if (document.hidden) throw Error('Keep the entry benchmark in the foreground')
        const t = frame / 30
        r.info.reset()
        const start = performance.now()
        playback.sample(d, t)
        world.time = t - playback.start
        world.render(0)
        js = Math.max(js, performance.now() - start)
        if (sync) gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        await waitForFrame()
        const interval = performance.now() - start
        // A peak elsewhere can hide a cold first draw. Locate each event
        // from the scene so camera timing and local swell can vary.
        if (!splash && world.horizon.uniforms.contact.value.w > 0)
          splash = ' · first splash ' + interval.toFixed(1) + ' ms at ' + t.toFixed(2) + ' s'
        if (!waterline && !world.horizon.dry)
          waterline = ' · waterline ' + interval.toFixed(1) + ' ms at ' + t.toFixed(2) + ' s'
        if (firstLink === -1 && r.info.programs.length > programs.size) firstLink = t
        samples.push(interval)
        if (interval > peak) {
          peak = interval
          slowest = t
          slowFrame = ' · camera y ' + world.camera.position.y.toFixed(2) + ' m · ' +
            r.info.render.calls + ' draws · ' + Math.round(r.info.render.triangles / 1000) + 'k tris'
        }
      }
      samples.sort((a,b) => a-b)
      const error = gl.getError()
      if (error !== gl.NO_ERROR) throw Error(label + ' WebGL error ' + error)
      results.push(label + ' · setup ' + Math.round(setup) + ' ms · first entry ' +
        peak.toFixed(1) + ' ms max at ' + slowest.toFixed(2) + ' s · ' + js.toFixed(1) +
        ' ms max JS · ' + (r.info.programs.length - programs.size) + ' new programs' + slowFrame +
        ' · first p95 ' + samples[Math.ceil(samples.length * .95) - 1].toFixed(1) + ' ms' +
        splash + waterline)
      // Diagnose late shader work after collecting timings. A new
      // material may be offscreen by the end of the entry sequence.
      if (firstLink >= 0) {
        const names = new Set<string>()
        world.scene.traverse(object => {
          if (!('material' in object)) return
          for (const material of [object.material as Material | Material[]].flat()) {
            const props = r.properties.get(material) as {currentProgram?: (typeof r.info.programs)[number]}
            const program = props.currentProgram
            if (!program || programs.has(program)) continue
            const geometry = (object as Mesh).geometry
            names.add(material.name || object.name || object.parent?.name ||
              (geometry.type + ' ' + geometry.attributes.position?.count + ' · ' +
              (Object.keys((material as ShaderMaterial).uniforms || {}).slice(-7).join(',') || material.type)))
          }
        })
        results.push(label + ' · new program at ' + firstLink.toFixed(2) + ' s · ' + [...names].join(', '))
      }
    }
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
        // Scrub through the same crossing at every refresh rate.
        // Measure repeat crossings separately from the first one above.
        const fraction = elapsed < 2 ? elapsed / 2 : (elapsed - 2) / duration
        // Eye height crosses zero at 0.45–0.48 s, before the tracking
        // camera. Include dry, split and wet frames in the repeat.
        t = chase ? .42 + 1.76 * fraction : first ? .31 + .3 * fraction : .405 + .3 * fraction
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
    // An optional fixed underwater frame for comparison across releases.
    // Run after the crossings so it can't warm any shaders for them.
    if (entry && sync && sample > 0 && sample < playback.finish) {
      const fixed: number[] = []
      playback.sample(d, sample)
      world.time = sample - playback.start
      world.yaw = 0
      for (let i = -2; i < 8; i++) {
        await waitForFrame()
        const start = performance.now()
        world.render(0)
        gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        if (i >= 0) fixed.push(performance.now() - start)
      }
      const error = gl.getError()
      if (error !== gl.NO_ERROR) throw Error(label + ' WebGL error ' + error)
      fixed.sort((a, b) => a - b)
      results.push(label + ' · ' + sample + ' s · ' + ((fixed[3] + fixed[4]) / 2).toFixed(1) +
        ' ms median incl. readback')
    }
    r.info.autoReset = reset
    world.dispose()
    text.textContent = [header, ...results].join('\n')
  }
  text.textContent += '\nComplete'
}
function check() {
  run().catch(err => {
    text.textContent = err.stack || String(err)
  }).finally(() => { button.disabled = false })
}
button.onclick = check
check()
