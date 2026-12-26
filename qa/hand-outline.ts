// bun qa/hand-outline.ts
// From a hand's breadth the outline of a hand is round. The back and the sides of
// the bare hands get points where the mesh had corners. The side that holds the rope
// keeps its shape, the skin stays closed, and Low does without all of it.
import assert from 'node:assert/strict'
import { Group } from 'three'
import { V } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'

const body = (closeUp: number) => new Suit(new Group(), { u: { closeUp: { value: closeUp } }, mat: () => ({}) }, {}, false)
const suit = body(1), fine = suit.mesh.geometry, plain = body(0).mesh.geometry
const { position, normal, joints, weights, detail } = fine.attributes
const name = (i: number) => suit.list[joints.getX(i)].name
const hand = (i: number) => /Hand/.test(name(i)) && detail.getY(i) > .5
// How far a point of the skin faces away from what the hand holds.
const outward = (i: number) => {
  const back = /Thumb/.test(name(i)) ? V(-.5065, .5785, .6394) : V(.749, .663, -.007)
  return V(normal.getX(i) * Math.sign(position.getX(i)), normal.getY(i), normal.getZ(i)).dot(back)
}
// How far the skin would stand off the middle of each edge, if it ran on smoothly
// from both ends.
function corners(index: ArrayLike<number>) {
  const sides = new Map<number, number>(), off: number[] = [], p = V(), q = V(), n = V(), m = V()
  for (let i = 0; i < index.length; i++) {
    const a = index[i], b = index[i % 3 === 2 ? i - 2 : i + 1], key = Math.min(a, b) * 65536 + Math.max(a, b)
    if (!hand(a) || !hand(b)) continue
    sides.set(key, (sides.get(key) ?? 0) + 1)
    if (sides.get(key)! > 1 || outward(a) < 0 || outward(b) < 0) continue
    q.fromBufferAttribute(position, b).sub(p.fromBufferAttribute(position, a))
    n.fromBufferAttribute(normal, a)
    m.fromBufferAttribute(normal, b)
    const bulge = n.clone().multiplyScalar(-q.dot(n)).addScaledVector(m, q.dot(m)).multiplyScalar(.125)
    if (bulge.dot(n) > 0 && bulge.dot(m) > 0) off.push(bulge.length())
  }
  return { sides, sharp: off.filter(v => v > .0004).length, most: Math.max(...off) }
}
const now = corners(fine.index!.array), before = corners(plain.index!.array)
const added = (fine.index!.count - plain.index!.count) / 3, points = position.count - new Set(plain.index!.array).size
console.log(`Corners on the back of the hands: ${before.sharp} without the new points, ${now.sharp} with them · farthest off ${(1000 * before.most).toFixed(2)} and ${(1000 * now.most).toFixed(2)} mm · ${points} points and ${added} triangles more`)
assert(before.sharp > 200 && now.sharp < .2 * before.sharp, `${now.sharp} corners are left of ${before.sharp}`)
assert(now.most < .5 * before.most, `The skin still stands ${(1000 * now.most).toFixed(2)} mm off the mesh`)
assert(points > 0 && points <= 460 && added <= 920, `${points} points and ${added} triangles for the hands`)
// Two triangles meet at every edge inside a hand, so nothing shows through.
const open = [...now.sides.values()].filter(n => n > 2).length
assert.equal(open, 0, `${open} edges have more than two sides`)
assert.equal([...now.sides.values()].filter(n => n < 2).length, [...before.sides.values()].filter(n => n < 2).length, 'The new points tear the skin open')
// The new points are on the back and at the sides, and move with their bones.
let inside = 0
for (let i = position.count - points; i < position.count; i++) {
  assert(hand(i), 'A new point is not on a hand')
  if (outward(i) < -.4) inside++
  const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i)
  assert(Math.abs(sum - 1) < .01, `The weights of a point add up to ${sum.toFixed(3)}`)
}
assert(inside < .02 * points, `${inside} new points lie where the hand holds the rope`)
