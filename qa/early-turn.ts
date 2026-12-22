import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { strokeControl } from '../src/glide.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const scene = cameraScene(0)
const body = scene.player
const arm = body.arms[0]
const { suit } = body
const { joints } = suit.mesh.geometry.attributes
const hand = Array.from({ length: joints.count }, (_, i) => i)
  .filter(i => suit.list[joints.getX(i)].name.startsWith('RightHand'))
const vertices = new Float32Array(hand.length * 3), point = V(), axis = V()
let closest = Infinity, furthest = 0, slip = 0, peak = 0, samples = 0
let elbowSpeed = 0, wristSpeed = 0
function releaseMotion(hz: number) {
  let elbow, wrist
  return () => {
    const b = body.root.localToWorld(arm.b.clone())
    const c = body.root.localToWorld(arm.c.clone())
    if (elbow) {
      elbowSpeed = Math.max(elbowSpeed, b.distanceTo(elbow) * hz)
      wristSpeed = Math.max(wristSpeed, c.distanceTo(wrist) * hz)
    }
    elbow = b
    wrist = c
  }
}
function grip() {
  const cable = scene.diveLine.sample(scene.diveLine.pivotDepth, V()).add(scene.lineGroup.position)
  const palm = body.root.localToWorld(V(0, .099, .0378).applyQuaternion(arm.end.quaternion).add(arm.c))
  const offset = joint => {
    const p = body.root.localToWorld(joint.pos.clone()).sub(scene.lineGroup.position)
    return p.sub(scene.diveLine.sample(-p.y, V()))
  }
  const thumb = offset(arm.fingers[0][2]), finger = offset(arm.fingers[2][1])
  assert(thumb.dot(finger) < 0, 'Thumb and middle finger closed on the same side of the line')
  const fore = arm.c.clone().sub(arm.b).normalize().applyQuaternion(arm.end.quaternion.clone().invert())
  slip = Math.max(slip, palm.distanceTo(cable))
  // Check the actual animated hand too. A mirrored palm can look
  // correct against the centreline while gripping empty water.
  skin(suit, hand, vertices)
  let gap = Infinity
  for (let i = 0; i < vertices.length; i += 3) {
    point.fromArray(vertices, i).applyMatrix4(body.root.matrixWorld).sub(scene.lineGroup.position)
    gap = Math.min(gap, point.distanceTo(scene.diveLine.sample(-point.y, axis)))
  }
  closest = Math.min(closest, gap)
  furthest = Math.max(furthest, gap)
  samples++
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
    const measure = releaseMotion(hz)
    for (let i = 0; i < 2.1 * hz; i++) {
      const elapsed = d.t - time
      if (hz === 90) {
        scene.time = d.t
        scene.render(0)
        if (elapsed > .5 && elapsed < .69) grip()
        if (elapsed >= .71 && elapsed <= 1.12) measure()
        if (elapsed > .84 && elapsed < .88) assert(Math.abs(body.root.rotation.x + Math.PI / 2) < .25)
        if (prev) peak = Math.max(peak, arm.lo.q.angleTo(prev) * hz * 180 / Math.PI)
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
  // At the release the old pole solve crossed the torso in two
  // frames. A smooth wrist alone doesn't guarantee a smooth elbow.
  const measure = releaseMotion(240)
  for (let i = 0; i < 99; i++) {
    seek(turn + .71 + i / 240)
    measure()
  }
}
console.log('Early turn', { samples, closest, furthest, slip, peak, elbowSpeed, wristSpeed })
assert(elbowSpeed < 5 && wristSpeed < 7, 'Arm reversed abruptly on release')
assert(samples > 200 && closest > .009 && furthest < .013, 'Loaded fingers missed or crossed the line')
assert(slip < .002, 'Palm left the cable during the catch')
assert(peak < 1060, 'Wrist snapped on release')
console.log('PASS · early turn braking, line contact, first ascent stroke and replay seeking')
