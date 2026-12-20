import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.mjs'
import { V } from '../docs/ocean.js'
import { displacement } from '../docs/swell.js'
import { Dive, events, snorkelLead } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { advanceRest, snorkelPose } from '../docs/surface.js'
import { SurfaceSwim } from '../docs/drift.js'
import { fresh, gear, loadout } from '../docs/equipment.js'
import { timeline, demo } from '../docs/film.js'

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

for (const [id, code, buoyModel] of [[2,'FIM',0],[31,'CWTB',2],[1,'CWT',0],[4,'DYN',0]]) {
  const site = id === 31 ? { ...sites[id], weather: { period: 2.6, from: 132, wind: 12, height: 4.6 } } : sites[id]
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
