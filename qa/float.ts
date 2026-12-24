import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { V } from '../src/ocean.ts'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { skin } from './skin.ts'
import { tubeClearance } from './buoy-contact.ts'
import { DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster } from 'three'
import { palmRestGeometry } from '../src/buoy.ts'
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

// The raised rubber pad is a different mesh from the tube. Cast out
// through the real pad triangles to catch thumb and little finger clips.
const pad = new Mesh(palmRestGeometry(), new MeshBasicMaterial({ side: DoubleSide }))
const ray = new Raycaster()
const centre = V(),
  normal = V()
const hand = Array.from({ length: joints.count }, (_, i) => i).filter((i) =>
  suit.list[joints.getX(i)].name.startsWith('RightHand'),
)
for (const t of [1, 3, 6, 8, 10]) {
  w.time = t
  w.render(0)
  const vertices = skin(suit, hand)
  let space = Infinity
  for (let i = 0; i < vertices.length; i += 3) {
    const p = local(point.fromArray(vertices, i))
    if (gap(p) > 0.011) continue
    centre.set(p.x, 0, p.z).setLength(0.465).setY(0.014)
    normal.subVectors(p, centre)
    const radius = normal.length()
    ray.set(centre, normal.normalize())
    const hit = ray.intersectObject(pad, false)[0]
    if (hit?.distance > 0.154) space = Math.min(space, radius - hit.distance)
  }
  assert(space >= 0 && space < 0.0015, 'Hand to grip pad gap in mm ' + space * 1000)
}
console.log('PASS · Finger contact with the curved rubber grip')

let clearance = Infinity,
  attachment = 0
let min = 2,
  max = -2,
  kink = 0,
  angular = 0,
  spin = '',
  held = 0,
  reach = Infinity,
  transfer = 0,
  gapLo = 1,
  gapHi = -1
for (const phase of ['ready', 'count', 'protocol'] as const)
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
    if (phase === 'ready') reach = Math.min(reach, elbow.z - root.localToWorld(arm.a.clone()).z)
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
    else transfer = Math.max(transfer, flex)
    if (phase === 'protocol' && t >= 1.46) {
      const actor = w.player
      const mask = actor.heldMask.visible ? actor.heldMask : actor.facegear
      const edge = mask.localToWorld(V(-.049, .779, .190).sub(actor.suit.bones.Head.start))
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
console.log({ min, max, kink, angular, spin, held, reach, transfer, gapLo, gapHi })
assert(reach > .09, 'Resting elbow flared sideways instead of reaching forward')
assert(transfer < 27, 'Wrist folds back while taking off the mask')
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

// During the first part of the duck dive the hand unweights in the
// float frame. World coordinates would conflate wrist slip with swell.
for (const [site, time] of [[1, 3], [31, 0], [31, 5.4]])
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const entry = w.dive = new Dive({ code, site: sites[site], target: 30 })
  entry.phase = 'down'
  let start, nearest
  for (let i = 0; i <= 45; i++) {
    entry.t = i / 90
    w.time = time + entry.t
    w.render(0)
    const z = local(arm.c).z
    if (!i) start = z
    if (i <= 18) assert(z > start - .002, code + ' wrist slides backward on release')
    intoTube.copy(w.buoy.matrixWorld).invert().multiply(root.matrixWorld)
    const mesh = skin(suit, hand)
    nearest = Infinity
    for (let j = 0; j < mesh.length; j += 3)
      nearest = Math.min(nearest, gap(point.fromArray(mesh, j).applyMatrix4(intoTube)))
    assert(nearest >= 0, code + ' palm penetrates float on release ' + i)
    if (i === 18) assert(nearest > .014, code + ' grip still stuck at 200 ms')
  }
}
console.log('PASS · Buoy release across all four depth strokes')

// Contact must hold for every fingertip, including the thumb on the
// compact covers. Also check the position fed into the contact shadow.
for (const buoyModel of [0, 2, 3, 4]) {
  const perks = { buoyModel }
  const world = cameraScene(0, perks)
  const dive = world.dive = new Dive({ code: 'CWT', target: 10, site: sites[31], perks })
  dive.phase = 'ready'
  const clearance = tubeClearance(dive.gear)
  const shadows = world.fingerPads = Array.from({ length: 5 }, () => V())
  let min = Infinity, max = -Infinity, error = 0
  for (let j = 0; j < 40; j++) {
    world.time = j * .37
    world.render(0)
    intoTube.copy(world.buoy.matrixWorld).invert().multiply(world.player.root.matrixWorld)
    for (const [i, { vertices, buffer }] of pads.entries()) {
      skin(world.player.suit, vertices, buffer)
      const contact = V()
      let lowest = Infinity
      for (let k = 0; k < buffer.length; k += 3) {
        point.fromArray(buffer, k).applyMatrix4(intoTube)
        const gap = clearance(point)
        if (gap >= lowest) continue
        lowest = gap
        contact.copy(point)
      }
      const anchor = world.buoy.worldToLocal(shadows[i].clone())
      min = Math.min(min, lowest)
      max = Math.max(max, lowest)
      error = Math.max(error, contact.distanceTo(anchor))
    }
  }
  console.log('Cover', buoyModel, 'pad clearance in mm', min * 1000, max * 1000, 'shadow centre to skin', error * 1000)
  assert(min >= 0 && max < .001, 'Fingertip moved off the cover on buoy ' + buoyModel)
  assert(error < .015, 'Contact shadow misses the pad on buoy ' + buoyModel)
}
