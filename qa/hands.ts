// bun qa/hands.ts
// The hands and the support cuff on the live rig: clear of the thighs in the
// turn at the plate and as the diver comes up for the first breath, and no skin
// folded through itself while a finger bends.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'

const failed: string[] = []
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }

for (const [code, id, target] of [['CWT', 39, 20], ['CWT', 0, 40], ['CWTB', 30, 20], ['CNF', 39, 20], ['FIM', 30, 15]] as const) {
  const d = new Dive({ code, target, site: sites[id] }), movie = timeline(demo(code, id, target, {}))
  const scene = cameraScene(0, d.gear), { suit } = scene.player, geo = suit.mesh.geometry
  const { joints, position, weights } = geo.attributes, index = geo.index!.array
  const name = (i: number) => suit.list[joints.getX(i)].name
  const all = Array.from({ length: position.count }, (_, i) => i)
  scene.dive = d

  // How far the suit reaches from the bone, by the way along it and around it.
  const rows = 12, turns = 16, p = V(), n = V(), back = V()
  const legs = ['Left', 'Right'].map(side => {
    const bone = suit.bones[side + 'UpLeg'], reach = new Float32Array(rows * turns).fill(NaN)
    const across = V(1, 0, 0).addScaledVector(bone.unit, -bone.unit.x).normalize(), out = across.clone().cross(bone.unit)
    const cell = (q: ReturnType<typeof V>) => {
      const along = q.dot(bone.unit) / bone.length, a = Math.atan2(q.dot(out), q.dot(across)) / (2 * Math.PI) + 1
      return { along, slot: Math.floor(along * rows) * turns + Math.floor(a * turns) % turns, far: Math.hypot(q.dot(out), q.dot(across)) }
    }
    for (const i of all) if (name(i) === bone.name) {
      const { along, slot, far } = cell(p.fromBufferAttribute(position, i).sub(bone.start))
      if (along >= 0 && along < 1) reach[slot] = Math.min(far, Number.isNaN(reach[slot]) ? Infinity : reach[slot])
    }
    const turn = bone.q.clone()
    return { depth(q: ReturnType<typeof V>) {
      const { along, slot, far } = cell(back.copy(q).sub(bone.pos).applyQuaternion(turn.copy(bone.q).invert()))
      return along >= .04 && along < .98 && reach[slot] > 0 ? reach[slot] - far : -1
    } }
  })
  const hands = ['Left', 'Right'].map(side => {
    const own = new RegExp('^' + side + 'Hand'), list = all.filter(i => own.test(name(i)) && position.getY(i) < .16)
    const slot = new Map(list.map((i, k) => [i, k])), faces: { corner: number[], normal: ReturnType<typeof V>, bones: [number, number][] }[] = []
    for (let i = 0; i < index.length; i += 3) {
      const three = [index[i], index[i + 1], index[i + 2]]
      if (!three.every(v => slot.has(v))) continue
      const [a, b, c] = three.map(v => V().fromBufferAttribute(position, v)), share = new Map<number, number>()
      for (const v of three) for (let k = 4 * v; k < 4 * v + 4; k++) share.set(joints.array[k], (share.get(joints.array[k]) ?? 0) + weights.array[k])
      faces.push({ corner: three.map(v => slot.get(v)!), normal: b.sub(a).cross(c.sub(a)).normalize(), bones: [...share].filter(([, w]) => w) })
    }
    return { side, list, faces, at: new Float32Array(3 * list.length), sunk: 0, when: 0, frames: 0, folded: 0, fold: 0 }
  })
  // How much of the skin faces the other way than its own bones would turn it.
  const a = V(), b = V(), c = V(), want = V(), one = V()
  const folded = ({ faces, at }: typeof hands[number]) => faces.reduce((area, { corner, normal, bones }) => {
    a.fromArray(at, 3 * corner[0])
    b.fromArray(at, 3 * corner[1]).sub(a).cross(c.fromArray(at, 3 * corner[2]).sub(a))
    want.set(0, 0, 0)
    for (const [bone, w] of bones) want.addScaledVector(one.copy(normal).applyQuaternion(suit.list[bone].q), w)
    return b.dot(want) < 0 ? area + b.length() / 2 : area
  }, 0)
  const start = demo(code, id, target, {}).film.find(f => f[6] === 2)![0] / 1000, hz = 48
  // In the finned turn the fingers can be clear while the opposite knee
  // comes through the sleeve. Keep the sleeve out of the finger-fold check.
  const sleeve = all.filter(i => name(i) === 'LeftForeArm'), sleeveAt = new Float32Array(3 * sleeve.length)
  let cuff = 0, cuffAt = 0
  // From the last rest at the hip, six seconds before the surface, until the hand is up with the signal.
  const top = { left: 0, right: 0, when: 0 }
  for (let i = -6 * 24; i < 5 * 24; i++) {
    const t = movie.finish + i / 24
    movie.sample(d, t)
    scene.time = t - movie.start
    scene.render(0)
    for (const { side, list, at } of hands) {
      skin(suit, list, at)
      let deep = 0
      for (let k = 0; k < at.length; k += 3) for (const leg of legs) deep = Math.max(deep, leg.depth(p.fromArray(at, k)))
      const key = side === 'Left' ? 'left' : 'right'
      if (deep > Math.max(top.left, top.right)) top.when = i / 24
      top[key] = Math.max(top[key], deep)
    }
  }
  for (let i = -hz; i < 2.6 * hz; i++) {
    movie.sample(d, start + i / hz)
    scene.time = start + i / hz
    scene.render(0)
    if (d.finnedDepth) {
      skin(suit, sleeve, sleeveAt)
      for (let k = 0; k < sleeveAt.length; k += 3) {
        const depth = legs[1].depth(p.fromArray(sleeveAt, k))
        if (depth > cuff) [cuff, cuffAt] = [depth, i / hz]
      }
    }
    for (const hand of hands) {
      skin(suit, hand.list, hand.at)
      let deep = 0
      assert(hand.at.every(Number.isFinite), `${code} ${target} m: a hand is nowhere at ${(i / hz).toFixed(2)} s`)
      for (let k = 0; k < hand.at.length; k += 3) for (const leg of legs) deep = Math.max(deep, leg.depth(p.fromArray(hand.at, k)))
      if (deep > .006) hand.frames++
      if (deep > hand.sunk) [hand.sunk, hand.when] = [deep, i / hz]
      const area = i % 8 ? 0 : folded(hand)
      if (area > hand.folded) [hand.folded, hand.fold] = [area, i / hz]
    }
  }
  const label = `${code} ${target} m`
  if (d.finnedDepth) expect(cuff < .006, `${label}: the left forearm goes ${(1000 * cuff).toFixed(1)} mm into the right thigh at ${cuffAt.toFixed(2)} s`)
  console.log(label, hands.map(h => `${h.side} hand ${(1000 * h.sunk).toFixed(1)} mm into a thigh at ${h.when.toFixed(2)} s, ${h.frames} frames, ${(1e6 * h.folded).toFixed(0)} mm² folded at ${h.fold.toFixed(2)} s`).join(' · '))
  console.log(`${label} at the surface: left hand ${(1000 * top.left).toFixed(1)} mm, right hand ${(1000 * top.right).toFixed(1)} mm into a thigh, deepest at ${top.when.toFixed(2)} s`)
  for (const side of ['left', 'right'] as const) expect(top[side] < .006, `${label}: the ${side} hand goes ${(1000 * top[side]).toFixed(0)} mm into a thigh ${top.when.toFixed(2)} s from the first breath`)
  for (const h of hands) expect(h.sunk < .006, `${label}: the ${h.side.toLowerCase()} hand goes ${(1000 * h.sunk).toFixed(0)} mm into a thigh ${h.when.toFixed(2)} s into the turn`)
  for (const h of hands) expect(h.folded < 200e-6, `${label}: ${(1e6 * h.folded).toFixed(0)} mm² of the ${h.side.toLowerCase()} hand is folded through itself ${h.fold.toFixed(2)} s into the turn`)
}
assert.deepEqual(failed, [])
