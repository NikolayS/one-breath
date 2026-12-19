import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.mjs'
import { V } from '../docs/ocean.js'
import { Dive } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { skin } from './skin.mjs'
import { Matrix4 } from '../docs/assets/three.module.min.js'
const w = cameraScene(0)
const d = (w.dive = new Dive({ code: 'CWT', site: sites[1], target: 55 }))
d.phase = 'ready'
const arm = w.player.arms[0]
// Test the five visible fingertip pads, in addition to joint positions.
const { root, suit } = w.player
const { joints } = suit.mesh.geometry.attributes
const pads = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].map((digit) => {
  const vertices = []
  for (let i = 0; i < joints.count; i++)
    if (suit.list[joints.getX(i)].name === 'RightHand' + digit + '3') vertices.push(i)
  return { vertices, digit, buffer: new Float32Array(vertices.length * 3) }
})
const intoTube = new Matrix4(),
  point = V()
let contactLow = Infinity,
  contactHigh = -Infinity
const local = (x) => w.buoy.worldToLocal(w.player.root.localToWorld(x.clone()))
const gap = (p) => Math.hypot(Math.hypot(p.x, p.z) - 0.465, p.y - 0.014) - 0.154

let clearance = Infinity,
  attachment = 0
let min = 2,
  max = -2,
  kink = 0,
  angular = 0,
  spin = '',
  held = 0,
  gapLo = 1,
  gapHi = -1
for (const phase of ['ready', 'count', 'protocol'])
  for (let i = 0, last; i < 750; i++) {
    const t = i / 60
    w.time = t
    d.phase = phase
    d.count = 3 * (1 - (t % 3) / 3)
    if (phase === 'protocol') {
      d.turnAt = 24
      d.t = 45
      d.d = 0
      d.deadline = 15 - t
      d.protocol = t < 1 ? 0 : t < 2.2 ? 1 : 2
      d.maskAt = 14
      d.signalAt = 12.8
    }
    w.render(0)
    const path = w.cord.geometry.attributes.position
    for (let j = 0; j < path.count; j += 7)
      clearance = Math.min(clearance, gap(w.buoy.worldToLocal(V().fromBufferAttribute(path, j))))
    attachment = Math.max(
      attachment,
      V()
        .fromBufferAttribute(path, 0)
        .distanceTo(arm.mount.localToWorld(V(-0.059, 0, 0))),
    )
    const elbow = w.player.root.localToWorld(arm.b.clone())
    const flex = (arm.c.clone().sub(arm.b).angleTo(arm.fingers[2][0].pos.clone().sub(arm.c)) * 180) / Math.PI
    if (phase !== 'protocol' || t < 1) {
      if (i % 6 === 0) {
        w.buoy.updateWorldMatrix(true, false)
        intoTube.copy(w.buoy.matrixWorld).invert().multiply(root.matrixWorld)
        for (const { vertices, buffer } of pads) {
          skin(suit, vertices, buffer)
          let lowest = Infinity
          for (let k = 0; k < buffer.length; k += 3)
            lowest = Math.min(lowest, gap(point.fromArray(buffer, k).applyMatrix4(intoTube)))
          contactLow = Math.min(contactLow, lowest)
          contactHigh = Math.max(contactHigh, lowest)
        }
      }
      assert(arm.hi.q.angleTo(arm.mid.q) < 1.7, 'Excessive twist across the support elbow')
      min = Math.min(min, elbow.y)
      max = Math.max(max, elbow.y)
      kink = Math.max(kink, flex)
      for (const f of arm.fingers) {
        const diff = gap(local(f.at(-1).to))
        gapLo = Math.min(gapLo, diff)
        gapHi = Math.max(gapHi, diff)
      }
    } else if (t > 2.4) held = Math.max(held, flex)
    if (phase === 'protocol' && t >= 1.46) {
      const actor = w.player
      const mask = actor.heldMask.visible ? actor.heldMask : actor.facegear
      const edge = mask.localToWorld(V(-0.049, 0.764, 0.179).sub(actor.suit.bones.Head.start))
      assert(
        edge.distanceTo(actor.root.localToWorld(arm.fingers[1][1].pos.clone())) < 0.004,
        'Lost the mask at ' + t,
      )
    }
    if (last) {
      const turn = (last.angleTo(arm.lo.q) * 180) / Math.PI
      if (turn > angular) {
        angular = turn
        spin = phase + ' ' + t
      }
    }
    last = arm.lo.q.clone()
  }
console.log({ min, max, kink, angular, spin, held, gapLo, gapHi })
assert(max < 0.005 && min > -0.17, 'Support elbow must rest below the waterline')
assert(gapLo > -0.002 && gapHi < 0.02, 'Lost grip on the tube')
assert(kink < 18, 'Resting wrist too far out of line with forearm')
console.log('Fingertip skin to tube in mm', contactLow * 1000, contactHigh * 1000)
assert(contactLow > -0.0003 && contactHigh < 0.001, 'A fingertip lifted off or sank through the buoy')
assert(held < 12, 'Mask must hang from a neutral wrist')
assert(angular < 14, 'Hand snapped during mask transfer ' + spin)
console.log('2250 frames of surface support passed')

console.log('Tether clearance', clearance, 'eyelet gap', attachment)
assert.ok(clearance > 0.003, 'Lanyard intersects float')
assert.ok(attachment < 0.004, 'Lanyard detached from cuff')
