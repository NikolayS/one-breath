// Arms and hands from the last pull to the end of the protocol: the reach for the
// clip and the mask, the OK sign and the way back down. "--table" prints the peaks.
import assert from 'node:assert/strict'
import { V } from '../src/ocean.ts'
import { Dive } from '../src/engine.ts'
import { strokePose } from '../src/diver.ts'
import { demo, timeline } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { tubeClearance } from './buoy-contact.ts'

const degrees = 180 / Math.PI
const table = process.argv.includes('--table')
const turnBetween = (axis, from, to) => {
  const a = from.clone().addScaledVector(axis, -from.dot(axis))
  const b = to.clone().addScaledVector(axis, -to.dot(axis))
  return Math.atan2(axis.dot(a.clone().cross(b)), a.dot(b)) * degrees
}

// Bend of the wrist and elbow, and how far the sleeve has turned
// away from the plane the elbow folds in.
function joints(arm) {
  const upper = arm.mid.pos.clone().sub(arm.hi.pos).normalize()
  const fore = arm.lo.pos.clone().sub(arm.mid.pos).normalize()
  const local = fore.clone().applyQuaternion(arm.end.quaternion.clone().invert())
  return {
    fold: Math.atan2(-arm.side * local.z, local.y) * degrees,
    side: Math.atan2(local.x, local.y) * degrees,
    elbow: 180 - upper.angleTo(fore) * degrees,
    sleeve: turnBetween(upper, arm.hinge.clone().applyQuaternion(arm.hi.q), upper.clone().cross(fore)),
  }
}

// Height of a fingertip over the skin of the head. The head is rigid from the
// brow up, so bring the tip back to the bind pose instead of skinning the face.
function browProbe(suit) {
  const { position, normal, weights, joints } = suit.mesh.geometry.attributes
  const { Head } = suit.bones
  // The backs of the eyelids face into the head and are not skin to touch.
  const face = Array.from({ length: position.count }, (_, i) => i)
    .filter(i => suit.list[joints.getX(i)] === Head && weights.getX(i) > .95 && position.getY(i) > .69)
    // The lids and the hood roll inwards at their edges. That side faces into
    // the head, where it would turn a gap into a depth.
    .filter(i => position.getX(i) * normal.getX(i) + (position.getY(i) - .74) * normal.getY(i) +
      (position.getZ(i) - .075) * normal.getZ(i) > 0)
  return (finger) => {
    const tip = finger.at(-1).to.clone().sub(Head.point(V())).applyQuaternion(Head.q.clone().invert())
    let nearest = Infinity, height = 0
    for (const i of face) {
      const dx = tip.x - position.getX(i), dy = tip.y - position.getY(i), dz = tip.z - position.getZ(i)
      const distance = dx * dx + dy * dy + dz * dz
      if (distance > nearest) continue
      nearest = distance
      height = dx * normal.getX(i) + dy * normal.getY(i) + dz * normal.getZ(i)
    }
    return height * 1000
  }
}

const pads = arm => arm.fingers[0].at(-1).to.distanceTo(arm.fingers[1].at(-1).to) * 1000
const both = { optic: 1, clip: 0x48e0e0 }
const cases = [
  ['CWT', 0, 20, {}, 'AIDA'],
  ['CWT', 1, 90, { optic: 3 }, 'AIDA'],
  ['FIM', 2, 40, {}, 'AIDA'],
  ['CNF', 1, 50, {}, 'AIDA'],
  ['CWT', 31, 15, { buoyModel: 2 }, 'AIDA'],
  // An early turn arrives at the float with more way on and less warning.
  ['CWT', 0, 30, {}, 'AIDA', 9],
  ['FIM', 2, 30, {}, 'AIDA', 8],
  // The clip comes off first, with the left hand at the buoy and with the
  // free hand at whichever wall the pool swim ends.
  ['CWT', 2, 40, both, 'AIDA'],
  ['DYN', 4, 50, both, 'AIDA'],
  ['DYN', 4, 100, both, 'AIDA'],
  ['STA', 4, 30, both, 'AIDA'],
  // The mask stays on. The sign alone ends the dive.
  ['CWT', 0, 20, {}, 'CMAS'],
] as const

for (const [code, site, target, perks, system, early] of cases) {
  const scene = cameraScene(0, perks)
  const d = scene.dive = new Dive({ code, site: sites[site], target, system, perks })
  const movie = timeline(demo(code, site, target, perks, system, undefined, 0, 0, early))
  const { root, suit, arms, heldMask, clipMount } = scene.player
  const name = [code, target, system, early ? 'early' : '', perks === both ? 'clip' : ''].filter(Boolean).join(' ')
  const pose = (after: number) => {
    movie.sample(d, movie.finish + after)
    scene.time = movie.finish + after - movie.start + 13
    scene.render(0)
    root.updateMatrixWorld(true)
    return strokePose(d, d.filmPhase, scene.time)
  }
  const last = movie.end - movie.finish
  const brow = browProbe(suit)
  const gap = d.pool ? null : tubeClearance(d.gear)
  const path = [0, 1].map(() => [])
  const peak = { arrive: 0, nose: 0, clip: 0, reach: 0, back: 0, bent: 0, side: 0, sleeve: 0, brow: Infinity, held: Infinity, wall: Infinity }
  let signed = Infinity, answered = Infinity, removed = Infinity, closed = 0, checked = 0
  const step = 1 / 60
  for (let frame = -30; frame * step <= last; frame++) {
    const at = frame * step
    const now = pose(at)
    if (now.remove > 0) removed = Math.min(removed, at)
    if (d.protocol >= 2) signed = Math.min(signed, at)
    if (d.protocol >= 3) answered = Math.min(answered, at)
    arms.forEach((arm, i) => {
      const spots = path[i]
      spots.push(root.localToWorld(arm.lo.pos.clone()))
      if (spots.length > 3) spots.shift()
      if (spots.length < 3) return
      const push = spots[0].clone().add(spots[2]).addScaledVector(spots[1], -2).length() / step ** 2
      // The other hand belongs to the line or the wall until it lets go.
      if (i && Math.abs(at) < .1) peak.arrive = Math.max(peak.arrive, push)
      if (now.unclip > 0 && now.unclip < .5) peak.nose = Math.max(peak.nose, push)
      if (!i && at - removed > 0 && at - removed < .55) peak.reach = Math.max(peak.reach, push)
      if (at < .1) return
      const bend = joints(arm)
      peak.back = Math.max(peak.back, bend.fold)
      peak.bent = Math.min(peak.bent, bend.fold)
      peak.side = Math.max(peak.side, Math.abs(bend.side))
      peak.sleeve = Math.max(peak.sleeve, Math.abs(bend.sleeve))
    })
    // The clip hangs from the pinch of whichever hand is free.
    if (now.unclip > .44 && now.unclip < .85) {
      const off = arms.map(({ fingers: [thumb, index] }) =>
        thumb.at(-1).to.clone().lerp(index.at(-1).to, .5).distanceTo(clipMount.position) * 1000)
      peak.clip = Math.max(peak.clip, Math.min(...off))
    }
    // At the far wall the bracing arm lifts the goggles right beside the gutter.
    if (d.pool && now.remove > .05 && now.remove < 1.3)
      peak.wall = Math.min(peak.wall, (25 - Math.abs(root.localToWorld(arms[0].mid.pos.clone()).z)) * 1000)
    // The index lies along the top of the frame until there is room behind it.
    if (now.remove > .28 && now.remove < .5) peak.brow = Math.min(peak.brow, brow(arms[0].fingers[1]))
    if (gap && heldMask.visible && at - removed > .9 && frame % 6 === 0) {
      heldMask.traverse((part: any) => {
        const points = part.geometry?.attributes?.position
        if (!points) return
        for (let i = 0; i < points.count; i += Math.max(1, Math.floor(points.count / 40))) {
          const p = V().fromBufferAttribute(points, i).applyMatrix4(part.matrixWorld)
          peak.held = Math.min(peak.held, gap(scene.buoy.worldToLocal(p)) * 1000)
        }
      })
    }
    // From the closing of the circle until the words are out.
    if (at > signed + .56 && at < Math.min(last, answered + .55)) {
      closed = Math.max(closed, pads(arms[1]))
      checked++
      assert(arms[1].lo.pos.y > arms[1].hi.pos.y - .06, name + ' lowered the sign before the answer')
    }
  }
  const [holding, signing] = arms.map(joints)
  if (table) console.log(name.padEnd(20), Object.entries(peak).map(([key, value]) => key + ' ' + value.toFixed(1)).join('  '),
    'circle', closed.toFixed(1), 'open', pads(arms[1]).toFixed(0), 'elbows', holding.elbow.toFixed(0), signing.elbow.toFixed(0))

  // The hand at the wall may still be letting go. In open water it only floats.
  assert(peak.arrive < (d.pool ? 45 : 15), name + ' jolts the free hand at the surface')
  assert(peak.back < 40 && peak.bent > -33, name + ' folds a wrist back on the forearm')
  assert(peak.side < 31, name + ' bends a wrist sideways')
  assert(peak.sleeve < 32, name + ' turns a sleeve away from the elbow')
  assert(checked > 20 && closed < 9, name + ' opens the sign before the answer')
  if (d.rules.handOnly) {
    // With no words to follow, the judge still needs to see it.
    assert(pads(arms[1]) < 9 && arms[1].lo.pos.y > arms[1].hi.pos.y - .06, name + ' drops the sign')
    continue
  }
  assert(Number.isFinite(answered) && removed < signed)
  assert(peak.nose < 45, name + ' lunges at the nose clip')
  assert(peak.clip < 2, name + ' lets the clip slip out of the fingers')
  assert(peak.reach < 39, name + ' lunges at the mask')
  // Close to the forehead, never in it.
  assert(peak.brow > 2 && peak.brow < 20, name + ' index finger misses the top of the frame')
  assert(peak.wall > 75, name + ' brings an elbow against the pool wall')
  assert(peak.held > 120, name + ' holds the mask against the float')
  // Both arms are at ease by the last frame. The mask hangs from a half open elbow.
  assert(pads(arms[1]) > 24 && arms[1].lo.pos.y < arms[1].hi.pos.y - .1, name + ' ends with the sign up')
  assert(holding.elbow > 75 && signing.elbow > 70, name + ' ends with an arm folded')
  // Nor may it fold a moment later. The free hand sways in 2.2 s, so follow one
  // whole sway instead of trusting the moment at which this film stops.
  const stopped = d.t
  for (let k = 1; k < 10; k++) {
    scene.time = movie.end + k * .222
    d.t = stopped + k * .222
    scene.render(0)
    assert(joints(arms[1]).elbow > 70, name + ' folds the free arm as it sways')
  }
}

// Live, nobody knows when the words will come. The sign outlasts a prompt answer,
// and the arm tires when there is none.
for (const wait of [.52, .9, Infinity]) {
  const d: any = new Dive({ code: 'CWT', target: 50 })
  Object.assign(d, { t: 44, d: .001, phase: 'up', turnAt: 20, deadline: 15 })
  d.surface()
  const sign = 137, words = sign + Math.round(wait * 60)
  let before = 0
  for (let frame = 0; frame < sign + 180 && d.phase === 'protocol'; frame++) {
    if (frame === 63 || frame === sign || frame === words) d.signal(d.protocol)
    d.tick(1 / 60, false)
    const { handRelease } = strokePose(d, frame / 600, frame / 60)
    assert(Math.abs(handRelease - before) < .06, 'the sign should not drop in one frame')
    before = handRelease
    if (frame > words && frame < words + 33) assert(handRelease < .2, 'lowered the sign while speaking')
    if (wait === Infinity && frame === sign + 120) assert.equal(handRelease, 1)
  }
}
console.log('Hands reach, sign and come to rest smoothly in ' + cases.length + ' finishes')
