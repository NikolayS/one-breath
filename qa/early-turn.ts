import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { strokeControl } from '../src/glide.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const scene = cameraScene(0)
const body = scene.player
const arm = body.arms[0]
function grip() {
  const cable = scene.diveLine.sample(scene.diveLine.pivotDepth, V()).add(scene.lineGroup.position)
  const palm = body.root.localToWorld(V(0, .099, -.034).applyQuaternion(arm.end.quaternion).add(arm.c))
  const fore = arm.c.clone().sub(arm.b).normalize().applyQuaternion(arm.end.quaternion.clone().invert())
  assert(palm.distanceTo(cable) < .01, 'palm left the cable during the catch')
  assert(fore.y > Math.cos(.36), 'wrist folded over the grip')
  return palm
}

for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const options = { code, site: sites[0], target: 40, assist: true }
  for (const at of [12, 25, 39.1]) for (const hz of [30, 90, 120]) {
    const dt = 1 / hz
    const d = scene.dive = new Dive(options)
    const control = strokeControl(d)
    d.start()
    for (let i = 0; i < 120 * hz && d.d < at && !d.finished; i++) {
      if (d.fillDue) d.chargeFill()
      d.tick(dt, at < 20 || d.d < 16 || d.v < .3)
    }
    const start = d.d, incoming = d.v, time = d.t
    assert(start >= at && incoming > 0)
    d.requestTurn()
    assert(d.braking && d.v === incoming && !d.canQueueTag)
    control.press(d)
    let prev, powered = false
    for (let i = 0; i < 2.1 * hz; i++) {
      const elapsed = d.t - time
      if (hz === 90) {
        scene.time = d.t
        scene.render(0)
        if (elapsed > .5 && elapsed < .69) grip()
        if (elapsed > .84 && elapsed < .88) assert(Math.abs(body.root.rotation.x + Math.PI / 2) < .25)
        if (prev) assert(arm.lo.q.angleTo(prev) < .53, 'arm snapped on release')
        prev = arm.lo.q.clone()
      }
      const v = d.v
      if (d.braking) d.requestTurn()
      control.tick(d, dt, false)
      assert.equal(d.turnAt, time)
      if (d.braking) assert(d.v <= v && d.v > 0)
      else assert(d.up && d.v <= 0)
      if (elapsed > 1.4 && d.drive > .25) powered = true
    }
    assert(d.up && !d.tag && !d.intervention && d.d < start)
    assert(d.turnDepth === d.best && d.best > start && d.best <= start + incoming * .17 + .0001)
    assert(powered && !control.queued, code + ' lost a tap while braking')
  }

  // Scrubbing backward must reconstruct the same anchor without a live brake object.
  const log = ascentDemo({ code, site: 0, target: 40, system: 'AIDA', early: 12 })
  const first = log.film.find(f => f[9] > 0)
  assert(first && first[6] === 0 && !first[10])
  const turn = first[9] / 100
  const track = timeline(log)
  const copy = scene.dive = new Dive(options)
  const seek = (time: number) => {
    track.sample(copy, time)
    scene.time = time
    scene.render(0)
  }
  seek(turn + .1)
  assert(copy.braking)
  seek(turn + .6)
  const anchor = grip()
  seek(turn + 3)
  assert(!copy.earlyTurn)
  seek(turn + .6)
  assert(grip().distanceTo(anchor) < .001)
}
console.log('PASS · early turn braking, line contact, first ascent stroke and replay seeking')
