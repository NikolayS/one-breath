import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { V } from '../src/ocean.ts'
import { pilot, runPod } from '../src/broadcast.ts'
import { Group } from 'three'
import { Dive, events } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { loadout, fresh } from '../src/equipment.ts'
import { previewTarget } from '../src/destinations.ts'
const state = fresh()
state.owned.push('1-7')
state.equipped[1] = '1-7'
let samples = 0
const worst: Record<string, { value: number, stamp: string }> = {}
function record(category, value, stamp) {
  if (!worst[category] || worst[category].value < value) worst[category] = { value, stamp }
}
const fixtures: [typeof sites[number], string, number, Record<string, number>?][] = sites.map((site) => [
  site,
  site.pool ? 'DYN' : 'CWT',
  site.pool ? 100 : Math.min(40, previewTarget(site)),
])
for (const [key, e] of Object.entries(events))
  fixtures.push([sites[e.pool ? 4 : 0], key, e.pool ? (e.speedEvent || 2) * 50 : 25])
// In a tight shaft the return stroke can now hit full extension just
// as the pilot changes sides. Exercise that timing and two lane extremes.
fixtures.push([sites[15], 'CWT', 30, { freshKg: 3 }],
  [sites[4], 'DYN', 75, { neckKg: 0, poolBeltKg: 0, poolMm: 7 }],
  [sites[4], 'DNF', 75, { neckKg: 5, poolBeltKg: 5, poolMm: 1 }])
for (const code of ['CWT', 'CWTB', 'VWT']) fixtures.push([sites[0], code, 90])
const scene = cameraScene(3, loadout(state, events.CWT).perks)
const { player: body, camera: cam } = scene
for (const [index, [site, code, target, tune]] of fixtures.entries()) {
  const perks = loadout({ ...state, tune }, events[code], site).perks
  const d = (scene.dive = new Dive({ site, code, target, perks }))
  const movie = timeline(demo(code, site.id, target, perks))
  assert(movie.hasSurface, code + ' ' + site.name)
  scene.chamber = site.indoor ? site.design : null
  const sources = new Set()
  const render = (t) => {
    movie.sample(d, t)
    scene.time = t - movie.start
    scene.render(0)
    cam.updateMatrixWorld()
    sources.add(scene.feed)
    assert(Number.isFinite(cam.fov + cam.position.length()))
  }
  const step = index < sites.length ? 0.35 : 0.06
  for (const aspect of [16 / 9, 0.48]) {
    cam.aspect = aspect
    cam.updateProjectionMatrix()
    for (let t = movie.start; t < movie.end; t += step) {
      render(t)
      samples++
      const stamp = [index, code, t.toFixed(2), d.phase, d.d.toFixed(1), aspect.toFixed(2)].join('/')
      const point = (v, name) => {
        v.project(cam)
        record('x', Math.abs(v.x), stamp + ' ' + name)
        record('top', v.y, stamp + ' ' + name)
        record('bottom', -v.y, stamp + ' ' + name)
      }
      if (cam.position.y > 0) {
        assert(['Surface cam', 'Jury cam', 'Deck cam'].includes(scene.feed))
        if (d.phase === 'protocol' || t < 0) point(body.head.localToWorld(V(0, 0.065, 0.14)), 'mask')
        continue
      }
      assert.equal(scene.feed, d.pool ? 'Lane cam' : 'Diveye')
      if (!d.pool) {
        const path = pilot(d, scene.chamber, scene.state.motion, scene.time)
        assert(cam.position.distanceTo(path.location) < 1e-5)
        if (site.indoor) assert(Math.hypot(cam.position.x, cam.position.z) < site.design.radius)
      }
      if (d.phase === 'plate') point(V(0, -target - 1.117, -0.49), 'plate')
      if (
        t < 1.45 ||
        (!d.pool && d.up && d.d < 1.45) ||
        (d.pool && (d.d > target - 2 || d.t - d.turnAt < 1.46))
      )
        continue
      point(body.head.localToWorld(V(0, 0.14, 0)), 'head')
      for (const arm of body.arms) point(body.root.localToWorld(arm.fingers[2].at(-1).to.clone()), 'finger')
      const blades = body.monoRoot.visible
        ? [body.mono.object]
        : body.legs.map((l) => l.blade.object).filter((b) => b.visible)
      for (const b of blades) {
        const pos = b.geometry.attributes.position,
          n = body.monoRoot.visible ? 37 : 17
        for (let j = 0; j < n; j += 4)
          point(
            V()
              .fromBufferAttribute(pos, pos.count - 1 - j)
              .applyMatrix4(b.matrixWorld),
            'fin',
          )
      }
    }
    const mark = movie.finish * 0.35
    render(mark)
    const a = cam.matrixWorld.clone()
    render(movie.end)
    render(movie.start)
    render(mark)
    assert(a.equals(cam.matrixWorld), 'A seek changed the shot')
  }
  assert(sources.has('Jury cam') && sources.has(d.pool ? 'Lane cam' : 'Diveye'))
}
console.log(samples, 'broadcast frames', worst)

for (const [edge, probe] of Object.entries(worst))
  assert(probe.value < 0.96, edge + ' cropped at ' + probe.stamp)

// Pulling the spectator back through the broadcast lane should never
// put the yellow housing in front of the turn, even at portrait zoom.
const pod = { root: new Group(), lens: new Group(), cord: new Group() }
const aim = V(.34, -90, -.44)
const location = V(3.72, -89.83, -1.1)
for (const zoom of [.9, 1, 1.4, 2, 3]) {
  const position = location.clone().sub(aim).multiplyScalar(zoom).add(aim)
  runPod(pod, { location, aim }, { position }, false)
  assert(!pod.root.visible && !pod.cord.visible)
}
for (const onAir of [true, false]) {
  runPod(pod, { location, aim }, { position: V(-2, -91, 3) }, onAir)
  assert.equal(pod.root.visible, !onAir)
  assert.equal(pod.cord.visible, !onAir)
}
