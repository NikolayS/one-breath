// bun qa/pinch.ts [-v]
// A hand takes the tag between the thumb and the index. The pads lie flat on both
// faces of the card near its top, the fingers open before they get there, and the
// thumb is in the picture of a camera on that side of the plate.
import assert from 'node:assert/strict'
import { Matrix4, PerspectiveCamera, Quaternion } from 'three'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { carries } from '../src/plate-turn.ts'
import { sites } from '../src/world.ts'

const scene = cameraScene(0), { player, returnTag } = scene, { suit } = player
player.root.add(returnTag)
const { position, joints } = suit.mesh.geometry.attributes, faces = suit.mesh.geometry.index.array
const names = Array.from({ length: position.count }, (_, i) => suit.list[joints.getX(i)].name)
const arm = names.flatMap((name, i) => /^Right(Hand|ForeArm)/.test(name) ? [i] : [])
const slot = new Map(arm.map((v, k) => [v, k]))
const triangles = Array.from({ length: faces.length / 3 }, (_, t) => [0, 1, 2].map(k => slot.get(faces[3 * t + k])))
  .filter(t => t.every(k => k !== undefined))
const part = (pattern: RegExp) => arm.flatMap((v, k) => pattern.test(names[v]) ? [k] : [])
const thumb = part(/Thumb[23]/), index = part(/Index[23]/), middle = part(/Middle[23]/)
const buffer = new Float32Array(3 * arm.length), failed: string[] = []
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
const mm = (v: number) => (1000 * v).toFixed(1)
const half = .00275, bow = (x: number) => .005 * (x / .07) ** 2

for (const target of [20, 55]) for (const code of Object.keys(carries)) {
  const d = scene.dive = new Dive({ site: sites[1], code, target }), log = demo(code, 1, target, {}), movie = timeline(log)
  const turn = log.film.find(row => row[6] === 2)[0] / 1000
  const seat = new Matrix4().makeRotationX(.12).setPosition(0, -target - .895, -.263)
  // The skin of the taking hand in the axes of the card, wherever the card is.
  const at = (t: number) => {
    movie.sample(d, turn + t)
    scene.time = turn + t
    scene.render(0)
    player.root.updateMatrixWorld(true)
    const card = d.tag ? returnTag.matrixWorld.clone() : seat.clone()
    const local = card.clone().invert().multiply(player.root.matrixWorld)
    skin(suit, arm, buffer)
    return { card, skin: arm.map((_, k) => V().fromArray(buffer, 3 * k).applyMatrix4(local)) }
  }
  const inside = (v: { x: number, y: number }) => Math.abs(v.x) < .034 && Math.abs(v.y) < .069
  // The part of the finger that lies on one face of the card.
  const pad = (hand: ReturnType<typeof at>, finger: number[], side: number) => {
    const on = finger.map(k => hand.skin[k]).filter(v => inside(v) && Math.abs(side * (v.z - bow(v.x)) - half) < .0006)
    const mean = on.reduce((sum, v) => sum.add(v), V()).divideScalar(on.length || 1)
    return { n: on.length, mean }
  }
  const label = code + ' ' + target + ' m'
  const held = at(-.03), front = pad(held, thumb, 1), back = pad(held, index, -1)
  expect(front.n >= 6, `${label}: only ${front.n} points of the thumb lie on the face of the card`)
  expect(back.n >= 5, `${label}: only ${back.n} points of the index lie behind the card`)
  for (const [name, p] of [['thumb', front], ['index', back]] as const)
    expect(p.n > 0 && p.mean.y > .023 && p.mean.y < .062 && Math.abs(p.mean.x) < .022,
      `${label}: the ${name} holds the card at ${mm(p.mean.x)} ${mm(p.mean.y)}, not on its upper third`)
  const across = Math.hypot(front.mean.x - back.mean.x, front.mean.y - back.mean.y)
  expect(across < .022, `${label}: thumb and index press ${mm(across)} mm apart`)

  // Paint the hand and the card as the film's camera has them, nearest first.
  const plate = V(0, -target - .959, -.49), camera = new PerspectiveCamera(16, 1, .02, 5), size = 120
  camera.position.copy(plate).add(V(-.4, .15, .64))
  camera.lookAt(plate.clone().add(V(0, .16, .25)))
  camera.updateMatrixWorld()
  const seen = held.skin.map(v => v.clone().applyMatrix4(held.card).project(camera))
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => V(.034 * x, .069 * y, 0).applyMatrix4(held.card).project(camera))
  const paint = (list: { a: any, b: any, c: any, id: number }[]) => {
    const depth = new Float32Array(size * size).fill(9), id = new Int8Array(size * size)
    for (const { a, b, c, id: tone } of list) {
      const [A, B, C] = [a, b, c].map(v => [(v.x + 1) * size / 2, (v.y + 1) * size / 2, v.z])
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
      if (!area) continue
      for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y < Math.min(size, Math.max(A[1], B[1], C[1])); y++)
        for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x < Math.min(size, Math.max(A[0], B[0], C[0])); x++) {
          const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / area, v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / area
          if (u < 0 || v < 0 || u + v > 1) continue
          const z = u * A[2] + v * B[2] + (1 - u - v) * C[2]
          if (z < depth[y * size + x]) { depth[y * size + x] = z; id[y * size + x] = tone }
        }
    }
    return id.reduce((n, tone) => n + +(tone === 2), 0)
  }
  const isThumb = new Set(thumb)
  const hand = triangles.map(([a, b, c]) => ({ a: seen[a], b: seen[b], c: seen[c], id: isThumb.has(a) && isThumb.has(b) && isThumb.has(c) ? 2 : 1 }))
  const alone = paint(hand.filter(t => t.id === 2))
  const shown = paint([...hand, { a: corners[0], b: corners[1], c: corners[2], id: 3 }, { a: corners[0], b: corners[2], c: corners[3], id: 3 }]) / alone
  expect(alone > 100 && shown > .75, `${label}: the camera sees ${(100 * shown).toFixed(0)}% of the thumb`)

  // The hand comes down open, with room for the card between the two pads.
  let through = 0, open = 0
  for (let i = -72; i <= -3; i++) {
    const hand = at(i / 60)
    through = Math.max(through, hand.skin.filter(v => inside(v) && Math.abs(v.z - bow(v.x)) < half - .001).length)
    const low = Math.min(...index.map(k => hand.skin[k].y))
    if (low < .09 && low > .045) open = Math.max(open, Math.min(...thumb.map(k => hand.skin[k].z)) - Math.max(...index.map(k => hand.skin[k].z)))
  }
  expect(through < 6, `${label}: ${through} points of the hand go through the card on the way in`)

  // Out of its slot the card tilts, and the middle finger closes on the back of it.
  const fold = carries[code][0] * (d.turnPace ?? 1), upright = held.card, turned = at(Math.min(.42, fold))
  const angle = new Quaternion().setFromRotationMatrix(turned.card).angleTo(new Quaternion().setFromRotationMatrix(upright)) * 180 / Math.PI
  expect(angle > 12, `${label}: the card has only tilted ${angle.toFixed(0)}° in the hand`)
  // No finger may come out through its printed face on the way.
  let poked = 0
  for (let i = 0; i < 60 * fold; i += 2) {
    const hand = at(i / 60)
    poked = Math.max(poked, arm.filter((v, k) => /Index|Middle|Ring|Pinky/.test(names[v]) && inside(hand.skin[k]) && hand.skin[k].z > bow(hand.skin[k].x)).length)
  }
  expect(poked < 1, `${label}: ${poked} points of the fingers come out through the face of the card`)
  const closed = at(fold)
  const reach = Math.min(...middle.map(k => closed.skin[k]).map(v => Math.hypot(Math.max(0, Math.abs(v.x) - .034), Math.max(0, Math.abs(v.y) - .069), v.z + half)))
  expect(reach < .006, `${label}: the middle finger stays ${mm(reach)} mm off the card it carries`)
  if (process.argv.includes('-v')) console.log(label.padEnd(10), 'thumb', front.n, front.mean.toArray().map(mm).join(' '), '· index', back.n, back.mean.toArray().map(mm).join(' '),
    '· apart', mm(across), '· seen', shown.toFixed(2), 'of', alone, '· through', through, 'open', mm(open), '· tilt', angle.toFixed(0), '· middle', mm(reach))
}
for (const text of failed) console.error('FAIL', text)
assert.equal(failed.length, 0, failed.length + ' faults in the grip on the tag')
console.log('The thumb and the index pinch the tag in every discipline')
