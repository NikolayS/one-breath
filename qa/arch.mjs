import assert from 'node:assert/strict'
import * as T from '../docs/assets/three.module.min.js'
import { ArchSwim, confine, discoverArch } from '../docs/arch-swim.js'
import { archReef, archSpan, section } from '../docs/arch.js'
import { randGen, V } from '../docs/ocean.js'

const { near, far } = archSpan
let samples = 0
for (const fps of [15, 30, 60, 90, 120, 144]) {
  const swim = new ArchSwim()
  for (const side of ['sea', 'hole']) {
    swim.toggleCruise()
    const t = swim.t
    let hit = ''
    while (!hit && swim.t - t < 32) {
      hit = swim.step(1 / fps)
      assert.ok(confine(swim.pos.clone()) < 0.93)
      assert.ok(Math.abs(swim.forward.length() - 1) < 0.00001)
      samples++
    }
    assert.equal(hit, side)
    assert.equal(swim.cruise, 0)
    assert.equal(swim.progress, side === 'sea' ? 1 : 0)
    assert.ok(Math.abs(swim.t - t - (side === 'sea' ? 25.1 : 25.43)) < 0.06)
    for (let i = 0; i < 3 * fps; i++) assert.equal(swim.step(1 / fps), '')
  }
  const manual = new ArchSwim()
  for (let i = 0; i < fps * 26; i++) manual.step(1 / fps, 1)
  assert.ok(manual.crossed)
  manual.toggleCruise()
  manual.steer(0.2, 0)
  assert.equal(manual.cruise, 0)
  manual.reverse()
  for (let i = 0; i < fps * 2; i++) manual.step(1 / fps)
  assert.ok(manual.forward.z > 0.95)
}
const state = { credits: 475 }
assert.equal(discoverArch(state), 120)
const saved = JSON.parse(JSON.stringify(state))
assert.equal(discoverArch(saved), 0)
assert.equal(saved.credits, 595)

const rng = randGen(623737)
for (let s = near - 5; s < far + 6; s += 0.57) {
  const swimmer = new ArchSwim()
  swimmer.pos.set(0, -63.9, -s)
  for (let i = 0; i < 750; i++) {
    if (i % 51 === 0) swimmer.steer((rng() - 0.5) * 5, (rng() - 0.5) * 2.6)
    swimmer.step(0.05, 1)
    assert.ok(confine(swimmer.pos.clone()) <= 1.000001)
    assert.ok(swimmer.pos.z >= -52 && swimmer.pos.z <= 3)
    samples++
  }
}
// Compare the movement envelope to the actual rendered triangles, including
// both lips of the passage. The openings must also remain unobstructed.
for (const low of [false, true]) {
  const scene = new T.Scene()
  const sea = { reefMaterial: () => new T.ShaderMaterial({ side: T.DoubleSide }) }
  const reef = archReef({ scene, sea, low })
  const rock = reef.getObjectByName('Arch limestone')
  const fan = reef.getObjectByName('Sea fans')
  for (const shape of [rock, fan]) {
    const geometry = shape.geometry
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
    assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
    assert.ok(geometry.index.array.every((i) => i < geometry.attributes.position.count))
    assert.ok(geometry.index.count < 200000)
  }
  const opening = new T.Raycaster(V(0, -63, 0), V(0, 0, -1), 0, 46)
  assert.equal(opening.intersectObject(reef).length, 0)
  const ray = new T.Raycaster()
  for (let s = near; s <= far; s += 2) {
    const { x, y } = section(s),
      p = V(x, y, -s)
    for (let i = 0; i < 16; i++) {
      const dir = V(Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8), 0)
      ray.set(p, dir)
      const [hit] = ray.intersectObject(rock)
      assert.ok(hit)
      const edge = p.clone().addScaledVector(dir, 35)
      confine(edge)
      assert.ok(hit.distance - edge.distanceTo(p) > 1.55, 'no fin clearance at ' + s)
      samples++
    }
  }
}
console.log(
  'Arch passed · ' +
    samples.toLocaleString() +
    ' steering, cruise and mesh checks · two directions, single reward',
)
