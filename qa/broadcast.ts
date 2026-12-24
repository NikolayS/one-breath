import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { archView } from '../src/reef-light.ts'
import { V } from '../src/ocean.ts'
import { ascentYaw, pilot, runPod } from '../src/broadcast.ts'
import { Group } from 'three'
import { Dive, events } from '../src/engine.ts'
import { ascentDemo, demo, timeline } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { loadout, fresh } from '../src/equipment.ts'
import { previewTarget } from '../src/destinations.ts'
import { displacement } from '../src/swell.ts'
const state = fresh()
state.owned.push('1-7')
state.equipped[1] = '1-7'
let samples = 0
let minReturnGap = Infinity, minEscortGap = Infinity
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
for (const code of ['CWT', 'CWTB']) fixtures.push([sites[1], code, 80])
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
        if (site.id === 3 && code === 'CWT')
          assert(cam.position.z <= 2.551, 'West Bay pilot enters the boulders')
        if (site.id === 0 && target === 90 && (code === 'CWT' || code === 'CWTB') &&
            d.up && d.t - d.turnAt > 4 && d.d > 3) {
          // A shot can fit the whole athlete but hide the line directly
          // behind the blade, hips and head for the entire ascent.
          const rope = scene.diveLine.sample(d.d, V()).add(scene.lineGroup.position).project(cam).x
          const hip = body.root.position.clone().project(cam).x
          const head = body.head.localToWorld(V(0, .082, .056)).project(cam).x
          minReturnGap = Math.min(minReturnGap, (Math.min(hip, head) - rope) * aspect / 2)
          if (d.d < 18) {
            assert(scene.safety.root.visible)
            const escort = scene.safety.root.position.clone().project(cam).x
            minEscortGap = Math.min(minEscortGap, (hip - escort) * aspect / 2)
          }
        }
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
console.log('Return gaps in frame heights', minReturnGap, minEscortGap)
assert(Number.isFinite(minReturnGap) && minReturnGap > .04)
assert(Number.isFinite(minEscortGap) && minEscortGap > .09)

// A cut based on the displayed depth can leave a headless torso under
// the surface. Check the actual mask relative to the swell at the buoy.
for (const [id, code, target] of [[0, 'CWT', 80], [1, 'CWT', 60], [2, 'FIM', 25],
  [0, 'CWTB', 10], [31, 'FIM', 10], [31, 'CNF', 10], [3, 'VWT', 20]] as const) {
  const log = demo(code, id, target, {})
  const movie = timeline(log)
  const world = cameraScene(3, log.kit)
  const d = world.dive = new Dive({ code, site: sites[id], target, perks: log.kit })
  let cut = false
  for (let i = 120; i >= 0; i--) {
    const t = movie.finish - i / 120
    movie.sample(d, t)
    world.time = t - movie.start
    world.render(0)
    const p = world.player.root.position
    const mask = world.player.head.localToWorld(V(0, .122, .084)).y - displacement(d.site, p.x, p.z, world.time)
    if (world.feed === 'Diveye') {
      assert(!cut && mask < 0, code + ' submerged camera lost the mask')
    } else if (!cut) {
      assert(i < 120 && mask > -.08, code + ' cut to an empty waterline')
      cut = true
    }
  }
  assert(cut, code + ' missing cut to the surface')
}

for (const [edge, probe] of Object.entries(worst))
  assert(probe.value < 0.96, edge + ' cropped at ' + probe.stamp)

// In the default side replay a physically clear cable can appear to
// pass through the blade. Check the projected outline on both legs.
let bladeGap = Infinity, housingGap = Infinity
let edgeOn = Infinity, views = 0
const tip = V(), rope = V(), right = V()
for (const [site, code, target] of [
  [0, 'CWT', 100], [1, 'CWT', 80], [1, 'CWT', 55], [2, 'CWT', 40],
  [31, 'CWT', 15], [1, 'CWTB', 80], [0, 'CWTB', 30],
] as const) {
  const log = ascentDemo({ site, code, target, system: 'AIDA' })
  const movie = timeline(log)
  const world = cameraScene(0, log.kit)
  const { camera, player } = world
  const dive = world.dive = new Dive({ code, site: sites[site], target, perks: log.kit })
  world.distance = 1.01
  for (const [w, h] of [[390, 764], [1280, 720]]) {
    world.host.clientWidth = world.w = w
    world.host.clientHeight = world.h = h
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    for (let time = 3.5; time < movie.finish; time += .16) {
      movie.sample(dive, time)
      if (dive.up && (dive.t - dive.turnAt < 1.4 || dive.d < 4)) continue
      world.time = time - movie.start
      world.yaw = ascentYaw(dive, movie.finish - time, camera.aspect)
      world.render(0)
      camera.updateMatrixWorld()
      right.set(1, 0, 0).applyQuaternion(camera.quaternion)
      if (!dive.up) {
        const pod = pilot(dive, null, true, world.time).location
        const chest = player.root.localToWorld(player.suit.bones.Spine2.pos.clone())
        const left = chest.addScaledVector(right, -.20).project(camera).x
        const edge = pod.addScaledVector(right, .22).project(camera).x
        housingGap = Math.min(housingGap, (left - edge) * w / 2)
      }
      if (code !== 'CWT') continue
      const blade = player.mono.flexible[0].geometry.attributes.position
      // Across the wings about four fifths of the way down the blade.
      // A clear rope alone cannot detect a fin that vanishes edge-on.
      if (!dive.up && dive.d >= 14 && dive.d <= dive.target - 5 && w === 390 &&
          !archView(site, dive.depth, target, 0)) {
        const screenX = (i: number) => tip.fromBufferAttribute(blade, i)
          .applyMatrix4(player.mono.object.matrixWorld).project(camera).x
        edgeOn = Math.min(edgeOn, Math.abs(screenX(37 * 28) - screenX(37 * 28 + 36)) * w / 2)
        views++
      }
      const side = dive.up ? -1 : 1
      for (let i = 0; i < blade.count; i += 7) {
        tip.fromBufferAttribute(blade, i).applyMatrix4(player.mono.object.matrixWorld)
        world.diveLine.sample(-tip.y, rope).add(world.lineGroup.position)
        rope.addScaledVector(right, -.0121 * side).project(camera)
        bladeGap = Math.min(bladeGap, (rope.x - tip.project(camera).x) * side * w / 2)
      }
    }
  }
}
assert(housingGap > 8, 'Camera pod behind swimmer at ' + housingGap + ' px')
assert(bladeGap > 2, 'Monofin crosses cable in replay at ' + bladeGap + ' px')
console.log('Side replay clearance (px)', { housingGap, bladeGap, edgeOn, views })
assert(views > 900 && edgeOn > 8, 'Monofin edge-on in the side view')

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
