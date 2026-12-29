import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { probePalm, tubeClearance } from './buoy-contact.ts'
import { V } from '../src/ocean.ts'
import { displacement } from '../src/swell.ts'
import { Dive, events, snorkelLead } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { advanceRest, snorkelPose } from '../src/surface.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { fresh, gear, loadout } from '../src/equipment.ts'
import { timeline, demo } from '../src/film.ts'

const chop = { ...sites[31], weather: { period: 2.6, from: 132, wind: 12, height: 4.6 } }
const dt = 1 / 40
let lowest = 1, highest = -1, slip = 0, bend = 0, samples = 0
for (const item of gear.filter(g => g.s === 11)) {
  const state = fresh()
  state.equipped[11] = item.id
  state.owned.push(item.id)
  const { perks } = loadout(state, events.CWT)
  assert.equal(perks.snorkelColor, item.price ? item.color : 0x42dfd3)
  assert.equal(perks.snorkelModel, item.model)
}

for (const [id, code, buoyModel] of [[2,'FIM',0],[31,'CWTB',2],[1,'CWT',0],[4,'DYN',0]] as const) {
  const site = id === 31 ? chop : sites[id]
  const perks = { buoyModel, snorkelModel: buoyModel }
  const world = cameraScene(2, perks)
  const d = world.dive = new Dive({ site, code, target: 15, perks })
  const b = world.player, arm = b.arms[0]
  const air = v => v.y - displacement(site, v.x, v.z, world.time)
  let hand
  world.time = 0
  world.render(0)
  assert(!b.tube, 'Unneeded geometry created')
  function frame(swim = false) {
    world.time += dt
    if (d.phase === 'ready') advanceRest(d, dt)
    else d.tick(dt, false)
    if (d.drift) d.drift.advance(dt, swim, 0)
    world.render(0)
    const { tube, prone } = snorkelPose(d)
    assert.equal(!!b.tube?.visible, tube > 0)
    if (!d.pool && !d.drift && d.phase === 'ready') {
      const grip = world.buoy.worldToLocal(b.root.localToWorld(arm.fingers[2][0].pos.clone()))
      hand ??= grip
      slip = Math.max(slip, hand.distanceTo(grip))
      bend = Math.max(bend, arm.lo.pos.clone().sub(arm.mid.pos).angleTo(arm.fingers[2][0].pos.clone().sub(arm.lo.pos)))
    }
    if (prone === 1) {
      samples++
      lowest = Math.min(lowest, air(b.snorkelTip.getWorldPosition(V())))
      highest = Math.max(highest, air(b.head.localToWorld(V(-.003,.027,.129))))
      assert(air(world.camera.position) < -.015 && world.camera.getWorldDirection(V()).y < -.74)
    }
    assert(Number.isFinite(world.camera.position.y))
  }
  if (!d.pool) {
    d.reclining = true
    for (let j = 0; j < 66; j++) frame()
    d.reclining = false
    d.snorkeling = true
    for (let j = 0; j < 240; j++) {
      frame()
      assert(!d.rest || !d.snorkel)
    }
    assert.equal(d.snorkel, 1)
  }
  d.drift = new SurfaceSwim(d, world)
  d.snorkeling = true
  for (let j = 0; j < 360; ++j) frame(j >= 93 && j < 288)
  assert(d.drift.metres > 3 && d.t === 0)
  d.drift.returnHome()
  for (let j = 0; j < 500 && !d.drift.done; ++j) frame()
  assert(d.drift.done)
  d.drift = null
  if (d.pool) {
    assert.deepEqual(snorkelPose(d), { tube: 0, grasp: 0, prone: 0 })
    continue
  }
  d.start()
  assert.equal(d.count, snorkelLead(1))
  while (d.phase === 'count') {
    frame()
    if (d.count <= 2.56) {
      assert(!b.tube.visible)
      if (d.count >= 1) assert(air(b.head.localToWorld(V(-.003,.027,.129))) > .02)
    }
  }
  assert(!b.tube.visible)
}
assert(samples > 900 && lowest > .12 && highest < -.012)
assert(slip < .005 && bend < .47)

// Come back to the same grip while looking down. During this turn the
// shoulder and the hand rotate in different frames relative to the float.
// Exercise both directions and an immediate change of mind while the hand
// is still releasing. Track the moving cover, not just the final contact.
for (const [prone, depart] of [[false, 174], [true, 174], [true, 25]] as const)
for (const { model: buoyModel } of gear.filter(g => g.s === 10)) {
  const perks = { buoyModel, snorkelModel: 2 }
  const w = cameraScene(2, perks)
  const d = w.dive = new Dive({ code: 'CWTB', site: chop, target: 15, perks })
  const probe = probePalm(w)
  const gapToFloat = tubeClearance(perks)
  d.snorkeling = prone
  d.snorkel = +prone
  w.time = 5.4
  w.render(0)
  const swim = d.drift = new SurfaceSwim(d, w)
  const elbow = () => w.player.root.localToWorld(w.player.arms[0].b.clone())
  const previous = elbow()
  const arm = w.player.arms[0]
  const wrist = () => w.buoy.worldToLocal(w.player.root.localToWorld(arm.c.clone()))
  const initial = wrist(), from = V(), prev = V()
  let samples = 0, path = 0, retreat = 0, closest = Infinity
  let jump = 0
  let minimum = Infinity, when = 0, last = 0
  for (let i = 0; i < 900 && !swim.done; ++i) {
    if (i === depart) swim.returnHome()
    w.time += 1/60
    swim.advance(1/60, i < depart, 0)
    w.render(0)
    const skull = w.buoy.worldToLocal(w.player.head.localToWorld(V(0, .075, .02)))
    assert(gapToFloat(skull) > .11, 'head swung through buoy on return')
    const current = elbow()
    jump = Math.max(jump, previous.distanceTo(current))
    previous.copy(current)
    last = probe()
    if (swim.returning && swim.away <= .30) {
      const point = wrist()
      if (samples++) path += prev.distanceTo(point)
      else from.copy(point)
      prev.copy(point)
      closest = Math.min(last, closest)
      retreat = Math.max(retreat, last - closest)
    }
    if (last < minimum) {
      minimum = last
      when = swim.age
    }
  }
  const label = 'Buoy ' + buoyModel + (prone ? ' prone' : ' upright') + ' at frame ' + depart
  assert(swim.done && last < .002 && initial.distanceTo(prev) < .001, label + ' missed the original grip')
  assert(samples > 10 && path - from.distanceTo(prev) < .016 && retreat < .008,
    label + ' hand searched for the buoy, retreat ' + retreat + ' m')
  console.log('%s · palm gap %s mm, largest elbow step %s mm',
    label, (minimum * 1000).toFixed(2), (jump * 1000).toFixed(1))
  assert(jump < .07, 'Elbow snaps when turning back to the buoy')
  assert(minimum >= 0, 'Hand through buoy ' + buoyModel + ' at ' + when + ' s by ' + -minimum * 1000 + ' mm')
}
const log = demo('FIM', 2, 15, {})
for (const amount of [undefined, .52, 1]) {
  const film = timeline({ ...log, snorkel: amount })
  const copy = new Dive({ code: log.code, site: sites[log.site], target: log.target })
  for (const now of [film.start, -2.56, 12, film.start]) {
    film.sample(copy, now)
    assert.equal(snorkelPose(copy).tube, now === film.start && amount ? 1 : 0)
  }
}
console.log('Snorkel · %d frames, minimum tip height %s m, maximum lip height %s m, hand slip %s mm',
  samples, lowest.toFixed(3), highest.toFixed(3), (slip * 1000).toFixed(2))
