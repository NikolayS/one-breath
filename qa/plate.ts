import assert from 'node:assert/strict'
import { skin } from './skin.ts'
import { cameraScene } from './camera-scene.ts'
import { Sea, V } from '../src/ocean.ts'
import { sledRig } from '../src/sled.ts'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { demo, timeline } from '../src/film.ts'
import { InstancedMesh, Group, Matrix4, Mesh } from 'three'
import { plateFace, plateTags } from '../src/tags.ts'
import { carries } from '../src/plate-turn.ts'
import { pinch as held, pinchOn } from '../src/tag-grip.ts'

// Inspect the actual geometry separately from the camera fixture. The
// spare rack must still align with all seven seats when a tag is taken.
{
  const plate = new Group(), sea = { u: {} }
  const noop = () => {}
  const ctx = { fillRect: noop, arc: noop, beginPath: noop, stroke: noop, fill: noop, fillText: noop }
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ctx }) } })
  const disc = plateFace(plate, sea)
  const tag = plateTags(plate, sea, 55)
  delete globalThis.document
  const rack = plate.children.find((m): m is InstancedMesh => m instanceof InstancedMesh)
  assert.equal(plate.children.length, 3, 'plate face and tags should need only three draws')
  assert.equal(rack.count, 7)
  assert.equal(tag.geometry, rack.geometry)
  assert(tag.position.distanceTo(V(0, .064, .227)) < 1e-6)
  tag.visible = false
  assert(rack.visible && disc.visible)
  const point = V(), matrix = new Matrix4()
  for (let i = 0; i < rack.count; i++) {
    rack.getMatrixAt(i, matrix)
    point.setFromMatrixPosition(matrix)
    const a = (i + 1) * Math.PI / 4
    assert(point.distanceTo(V(.227 * Math.sin(a), .064, .227 * Math.cos(a))) < 1e-6)
  }
  for (const v of disc.geometry.attributes.uv.array) assert(v >= -1e-6 && v <= 1.000001)
}

const scene = cameraScene(0)
const { player, returnTag } = scene
player.root.add(returnTag)
const arm = player.arms[0]
const world = (point) => player.root.localToWorld(point.clone())
let frames = 0,
  gap = 0,
  spin = 0,
  deviation = 0,
  flexion = 0,
  kink = 0,
  lift = 0,
  clearance = 1,
  stamp = ''
// Check clearance to the moving rope in 3D. A silhouette test misses
// the ankle and elbow crossing the line as the diver pivots at the plate.
const { suit } = player
const { position, joints } = suit.mesh.geometry.attributes
const names = Array.from({ length: position.count }, (_, i) => suit.list[joints.getX(i)].name)
const hands = names.map(n => n.includes('Hand'))
const vertices = new Float32Array(3 * names.length)
const point = V(), cable = V()
let limbGap = Infinity, plateGap = Infinity, handRadius = Infinity, depthError = 0
let cnfPlate = Infinity, cnfLine = Infinity, cnfSupport = Infinity
let maxTuck = 0
let holds = 0, gripError = 0, wristBend = 0, knuckleGap = 0
const takingHand = names.flatMap((name, i) => /^Right(Hand|ForeArm)/.test(name) ? [i] : [])
const pads = new Float32Array(takingHand.length * 3)
let transfers = 0, peakOverlap = 0, widestGap = 0, maxPinch = 0
// The hold and the way out of the slot, for every tag and both ways of diving.
const corners = [-1, 1].flatMap(x => [-1, 1].map(y => V(.034 * x, .069 * y, 0)))
let dragged = 0, inSlot = 0
const pinch = ['Thumb', 'Index'].map(f => takingHand.flatMap((v, j) => names[v].startsWith('RightHand' + f) ? [3 * j] : []))
const lifted = [0, 0]
for (const target of [10, 15, 25, 30, 50, 55, 90]) for (const code of ['CWTB', 'CWT', 'CNF', 'FIM', 'VWT', 'NLT', 'SKA']) {
  const d = (scene.dive = new Dive({ site: sites[1], code, target }))
  const log = demo(code, 1, target, {}, 'AIDA', undefined, 0, target === 90 ? 10 : 0)
  const movie = timeline(log)
  const start = log.film.find((row) => row[6] === 1)[0] / 1000
  const turn = log.film.find((row) => row[6] === 2)[0] / 1000
  // Where the hand holds the card, between the thumb and the index.
  const contact = pinchOn(code).applyAxisAngle(V(1, 0, 0), .12).add(V(0, -target - .895, -.263))
  let rotation, last, hand
  for (let i = target === 90 ? -630 : -96; i <= 130; i++) {
    const t = turn + i / 60
    movie.sample(d, t)
    scene.time = t
    scene.render(0)
    frames++
    if ((code === 'FIM' || code === 'CNF') && i >= 0) {
      if (code === 'FIM') depthError = Math.max(depthError, Math.abs(player.root.position.y + d.d))
      skin(suit, null, vertices)
      for (let j = 0; j < vertices.length; j += 3) {
        point.fromArray(vertices, j).applyMatrix4(player.root.matrixWorld).sub(scene.lineGroup.position)
        scene.diveLine.sample(-point.y, cable)
        if (code === 'CNF') {
          if (point.x ** 2 + point.z ** 2 < .282 ** 2)
            cnfPlate = Math.min(cnfPlate, point.y + target + .9475)
          if (!hands[j / 3]) cnfLine = Math.min(cnfLine, point.distanceTo(cable) - .0105)
          if (i === 0 && names[j / 3].startsWith('LeftHand'))
            cnfSupport = Math.min(cnfSupport, point.distanceTo(cable))
          continue
        }
        if (!hands[j / 3]) limbGap = Math.min(limbGap, point.distanceTo(cable) - .0105)
        else {
          // A tab can stay perfectly pinned to fingers passing through
          // the plate, so follow the hand until the pull is under way.
          if (point.x ** 2 + point.z ** 2 < .282 ** 2)
            plateGap = Math.min(plateGap, point.y + target + .9475)
          if (i < 80 && names[j / 3].startsWith('Left'))
            handRadius = Math.min(handRadius, point.distanceTo(cable))
        }
      }
    }
    const finger = world(held.clone().applyQuaternion(arm.end.quaternion).add(arm.c))
    const forearm = arm.c.clone().sub(arm.b).normalize().applyQuaternion(arm.end.quaternion.clone().invert())
    deviation = Math.max(deviation, Math.abs(Math.asin(forearm.x)) * 180 / Math.PI)
    flexion = Math.max(flexion, Math.abs(Math.atan2(forearm.z, forearm.y)) * 180 / Math.PI)
    if (d.phase === 'plate' && t >= start && t < turn - Math.min(.22, (turn - start) * .1)) {
      if (target === 90) maxTuck = Math.max(maxTuck, -player.suit.uniforms.inhale.value)
      gap = Math.max(gap, finger.distanceTo(contact))
      if (!d.sled) {
        // The other hand must hold a fixed station on the actual rope
        // while the first hand takes the tag. Check both the centre of
        // the curled hand and the animated thumb and middle finger.
        holds++
        const left = player.arms[1]
        const centre = V(0, .099, -.0378).applyQuaternion(left.end.quaternion).add(left.c)
        gripError = Math.max(gripError, world(centre).distanceTo(V(0, -target - .44, -.49)))
        const fore = left.c.clone().sub(left.b).normalize().applyQuaternion(left.end.quaternion.clone().invert())
        wristBend = Math.max(wristBend, Math.acos(fore.y) * 180 / Math.PI)
        const middle = world(left.fingers[2][1].pos), thumb = world(left.fingers[0][2].pos)
        const r = pt => Math.hypot(pt.x, pt.z + .49)
        knuckleGap = Math.max(knuckleGap, r(middle), r(thumb))
        assert(middle.x * thumb.x + (middle.z + .49) * (thumb.z + .49) < 0, 'Rope outside closed hand')
      }
      for (const branch of player.arms)
        for (const chain of branch.fingers) {
          const tip = world(chain.at(-1).to)
          clearance = Math.min(clearance, tip.y + target + 0.9475)
        }
    }
    if (hand) kink = Math.max(kink, (hand.angleTo(arm.lo.q) * 180) / Math.PI)
    hand = arm.lo.q.clone()
    assert.equal(returnTag.visible, d.tag)
    assert.equal(scene.tag.visible, !d.tag)
    if (returnTag.visible) {
      const q = returnTag.quaternion
      // Thumb on the printed side and index behind it until the tag folds back over
      // the hand. With fins that has to outlast the pass beside the hip.
      const seen = v => v.clone().sub(returnTag.position).applyQuaternion(q.clone().invert())
      const before = seen(arm.fingers[0][2].to), behind = seen(arm.fingers[1][2].to)
      const pinched = before.z > 0 && behind.z < 0 && before.distanceTo(behind) < .034
        && [before, behind].every(v => Math.abs(v.x) < .042 && Math.abs(v.y) < .08)
      if (i / 60 < carries[code][0]) {
        assert(pinched, code + ' ' + target + ' let go of the tag at frame ' + i)
        // Around the card is not on it. The skin of both has to reach its faces.
        const inv = q.clone().invert()
        skin(suit, takingHand, pads)
        pinch.forEach((ids, f) => lifted[f] = Math.max(lifted[f], Math.min(...ids.map(j => {
          const { x, y, z } = point.fromArray(pads, j).sub(returnTag.position).applyQuaternion(inv)
          return Math.hypot(Math.max(0, Math.abs(x) - .034), Math.max(0, Math.abs(y) - .069),
            Math.max(0, Math.abs(z - .005 * (x / .07) ** 2) - .00275))
        }))))
      }
      // While its foot is still in the slot the tag may only go up.
      const foot = Math.min(...corners.map(v => world(v.clone().applyQuaternion(q).add(returnTag.position)).y))
      if (foot + target + .9475 < 0) {
        const at = world(returnTag.position)
        dragged = Math.max(dragged, Math.hypot(at.x, at.z + .263))
        inSlot++
      }
      if (!d.sled && i <= 60) {
        // A well-placed knuckle can still hide a thumb penetrating the card.
        // Probe the bowed face in tag space through a second of the transfer.
        const inv = q.clone().invert()
        skin(suit, takingHand, pads)
        let closest = Infinity, overlap = 0
        for (let j = 0; j < pads.length; j += 3) {
          const { x, y, z } = point.fromArray(pads, j).sub(returnTag.position).applyQuaternion(inv)
          const dx = Math.max(0, Math.abs(x) - .034), dy = Math.max(0, Math.abs(y) - .069)
          const dz = Math.abs(z - .005 * (x / .07) ** 2) - .00275
          if (!dx && !dy && dz < 0) overlap++
          closest = Math.min(closest, Math.hypot(dx, dy, Math.max(0, dz)))
        }
        peakOverlap = Math.max(peakOverlap, overlap)
        widestGap = Math.max(widestGap, closest)
        if (i <= 9) {
          const local = v => v.clone().sub(returnTag.position).applyQuaternion(inv)
          const thumb = local(arm.fingers[0][2].to), index = local(arm.fingers[1][2].to)
          assert(thumb.z > .003 && index.z < -.003, 'Tag slipped out of the pinch')
          maxPinch = Math.max(maxPinch, thumb.distanceTo(index))
        }
        transfers++
      }
      if (rotation && (rotation.angleTo(q) * 180) / Math.PI > spin) {
        spin = (rotation.angleTo(q) * 180) / Math.PI
        stamp = code + ' ' + i
      }
      const center = world(returnTag.position)
      if (last) lift = Math.max(lift, center.distanceTo(last))
      last = center
      rotation = q.clone()
    }
  }
  movie.sample(d, (start + turn) / 2)
  scene.render(0)
  assert(scene.tag.visible && !returnTag.visible, 'Seeking back must restore the plate tag')
}
console.log('CNF pivot', { cnfPlate, cnfLine, cnfSupport })
console.log({ transfers, peakOverlap, widestGap, maxPinch })
assert.equal(transfers, 7 * 4 * 61, 'Missing handoff samples')
assert(peakOverlap < 15 && widestGap < .008, 'Tag cuts through the hand or floats away')
assert(maxPinch < .032, 'Fingers lost their hold during the lift')
console.log('In the pinch', { thumb: lifted[0], index: lifted[1] })
assert(lifted[0] < .003 && lifted[1] < .003, 'Thumb or index hovers over the tag')
console.log('Out of the slot', { inSlot, dragged })
assert(inSlot > 100 && dragged < .003, 'Tag dragged sideways through the plate')
assert(cnfPlate > .02 && Number.isFinite(cnfPlate), 'CNF tag arm crossed the disc')
assert(cnfLine > .015 && Number.isFinite(cnfLine), 'CNF forearm crossed the cable')
assert(cnfSupport > .010 && cnfSupport < .013, 'CNF support hand missed or crossed the cable')
console.log('FIM pivot', { plateGap, handRadius, depthError })
assert(plateGap > .005 && Number.isFinite(plateGap), 'Tag hand passed through the plate')
assert(handRadius > .010 && handRadius < .013, 'Support fingers missed or crossed the rope')
assert(depthError < .215, 'Depth gauge rose while the diver was still rolling down')
assert(limbGap > .015 && Number.isFinite(limbGap), 'Diver caught the rope during the FIM turn')
console.log({ frames, limbGap, gap, clearance, spin, stamp, lift, kink, deviation, flexion })
assert(maxTuck > .24, 'Missing abdominal movement during delayed turn')
assert(gap < 0.004, 'Fingers lost the tab')
assert(clearance > 0, 'Hand penetrated plate')
assert(spin < 20 && lift < 0.09, 'Tag jumped from the plate')
assert(kink < 16, 'Wrist flipped while picking up the tag')
assert(deviation < 30 && flexion < 34, 'Tag hand bends too far from the forearm')
console.log({ holds, gripError, wristBend, knuckleGap })
assert(holds > 2500 && gripError < .002, 'Supporting hand lost the line')
assert(wristBend < 19 && knuckleGap < .046, 'Spare arm twisted or missed its grip')

// The sled or the stone goes by the same hand early in the turn. A tag still hanging
// from the fingers there would pass straight through it. Follow the edges of the rig
// in the frame of the tag, past every depth the start of the turn differs in.
{
  Object.assign(scene.sea, { mat: Sea.prototype.mat, mats: new Map() })
  const into = new Matrix4(), corner = V()
  let edges = 0, through = 0, where = ''
  for (const target of [10, 20, 55, 90]) for (const code of ['VWT', 'NLT', 'SKA']) {
    const d = scene.dive = new Dive({ site: sites[1], code, target })
    const rig = sledRig(scene.lineGroup, scene.sea, code), meshes: Mesh[] = []
    Object.assign(scene, rig)
    for (const part of [rig.sled, rig.bag]) part?.traverse(o => { if (o instanceof Mesh && !meshes.includes(o)) meshes.push(o) })
    const log = demo(code, 1, target, {}, 'AIDA', undefined, 0, target === 90 ? 10 : 0), movie = timeline(log)
    const turn = log.film.find((row) => row[6] === 2)[0] / 1000
    for (let i = 1; i <= 60; i++) {
      movie.sample(d, turn + i / 60)
      scene.time = turn + i / 60
      scene.render(0)
      scene.lineGroup.updateMatrixWorld(true)
      player.root.updateMatrixWorld(true)
      for (const part of meshes) {
        into.copy(returnTag.matrixWorld).invert().multiply(part.matrixWorld)
        const { position: points } = part.geometry.attributes, faces = part.geometry.index
        const at = Array.from({ length: points.count }, (_, k) => corner.fromBufferAttribute(points, k).applyMatrix4(into).toArray())
        for (let k = 0; k < faces.count; k++) {
          const a = at[faces.getX(k)], b = at[faces.getX(k % 3 === 2 ? k - 2 : k + 1)]
          if (a[2] * b[2] >= 0) continue
          edges++
          const s = a[2] / (a[2] - b[2])
          if (Math.abs(a[0] + s * (b[0] - a[0])) < .034 && Math.abs(a[1] + s * (b[1] - a[1])) < .069) {
            through++
            where ||= code + ' ' + target + ' at frame ' + i
          }
        }
      }
    }
    for (const part of [rig.sled, rig.bag]) part?.removeFromParent()
  }
  console.log('Past the sled', { edges, through })
  assert(edges > 1000, 'No sled went by the tag')
  assert.equal(through, 0, 'Tag passed through the sled: ' + where)
}
