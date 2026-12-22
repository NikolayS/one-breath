import assert from 'node:assert/strict'
import { Group, Matrix4, Vector4 } from 'three'
import { ambientDusk, fitTorch, torchPlan } from '../src/head-torch.ts'
import { Sea, V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const ocean = sites[0], pool = sites[4]
assert.equal(torchPlan(ocean, 45, 0), null)
assert(!torchPlan(ocean, 60, 0))
assert(torchPlan(ocean, 65, 0))
assert(torchPlan(ocean, 80, 0))
assert(torchPlan(sites[2], 30, 0))
assert(!torchPlan(sites[2], 20, 0))
assert(!torchPlan(pool, 100, 1))
assert(!torchPlan(sites.find(s => s.indoor), 55, 1))
assert(ambientDusk({ ...ocean, weather: { day: 0 } }, 'Daylight') > .9)
assert.equal(ambientDusk(ocean, 'Daylight'), 0)
assert(torchPlan(ocean, 10, ambientDusk(ocean, 'Dusk')))

function fixture(code: string, target: number, optic = 0) {
  const kit = optic ? { optic, clip: 0x48e0e0 } : {}
  const w = cameraScene(0, kit)
  const d = w.dive = new Dive({ code, target, site: ocean, perks: kit })
  const log = demo(code, 0, target, kit)
  const movie = timeline(log)
  const turn = log.film.find(row => row[6] === 2)[0] / 1000
  const source = new Vector4(), axis = new Vector4()
  Object.assign(w.sea, { mat: Sea.prototype.mat, mats: new Map() })
  Object.assign(w.sea.u, { torchSource: { value: source }, torchAxis: { value: axis } })
  w.plate = new Group()
  w.plate.position.y = -target - .959
  w.lineGroup.add(w.plate)
  const { head, suit } = w.player
  w.updateTorch = fitTorch(head, w.sea, torchPlan(ocean, target, target < 50 ? 1 : 0))
  const lamp = head.getObjectByName('Crown torch')
  assert(lamp && lamp.parent === head)
  const inv = new Matrix4()
  const sample = (t: number) => {
    movie.sample(d, t)
    w.time = t - movie.start
    w.render(0)
    w.player.root.updateWorldMatrix(true, true)
    inv.copy(lamp.matrixWorld).invert()
    assert(Math.abs(Math.hypot(axis.x, axis.y, axis.z) - 1) < 1e-6)
  }
  return { w, d, movie, turn, source, axis, suit, head, inv, sample }
}

// Conservative envelope around the entire metal housing, in lamp coordinates.
const point = V(), matrix = new Matrix4()
const gap = () => Math.max(Math.abs(point.y), Math.hypot(point.x, point.z)) - .016
let hand = Infinity, elastic = Infinity, hits = 0, frames = 0
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) for (const target of [15, 65, 80, 90]) {
  const { w, turn, d, source, axis, suit, inv, sample, head } = fixture(code, target)
  sample(-1)
  assert.equal(source.w, 0)
  if (target === 80 || target === 15 && code === 'CWTB') {
    // Probe the moving rope, including lateral deflection, every 12.5 cm.
    // A cone below .12 is inside the shader's half-intensity spot.
    let lit = 0, count = 0
    const direction = V(), offset = V()
    for (let t = 0; t < turn; t += 1 / 12) {
      sample(t)
      if (source.w < 1 || d.d < 5 || d.d > target - 4.5) continue
      count++
      direction.set(axis.x, axis.y, axis.z)
      for (let k = 1; k <= 24; k++) {
        w.diveLine.sample(-source.y + k / 8, offset)
        offset.add(w.lineGroup.position).sub(point.set(source.x, source.y, source.z))
        const along = offset.dot(direction)
        if (along > 0 && offset.addScaledVector(direction, -along).length() < .12 * (.026 + along)) {
          lit++
          break
        }
      }
    }
    console.log(code, target, 'line illuminated', lit, '/', count)
    assert(count > 25 && lit > count * (target === 15 ? .65 : .9))
  }
  sample(4)
  assert.equal(source.w, target < 50 ? 1 : 0)
  const joints = suit.mesh.geometry.attributes.joints
  const indices = Array.from({ length: joints.count }, (_, i) => i)
    .filter(i => /Hand|Arm/.test(suit.list[joints.getX(i)].name))
  const out = new Float32Array(3 * indices.length)
  for (let i = -96; i <= 72; i++) {
    sample(turn + i / 30)
    assert(source.w > .9)
    if (d.d > target - 2.5 && d.d < target - .4 && i < 0) {
      const along = (w.plate.position.y - source.y) / axis.y
      const radius = Math.hypot(source.x + axis.x * along, source.z + axis.z * along + .49)
      if (radius <= .282) hits++
      frames++
      if (radius < .282) assert(Math.abs(axis.w - along) < .001)
    }
    skin(suit, indices, out)
    matrix.multiplyMatrices(inv, w.player.root.matrixWorld)
    for (let j = 0; j < out.length; j += 3) {
      point.fromArray(out, j).applyMatrix4(matrix)
      hand = Math.min(hand, gap())
    }
  }
  assert(axis.y > .5)
  sample(turn - .5)
  const saved = [source.toArray(), axis.toArray()]
  w.state.view = 2
  sample(turn + 3)
  sample(turn - .5)
  assert(!head.visible)
  assert.deepEqual([source.toArray(), axis.toArray()], saved)
}
for (const optic of [0, 1, 2, 3]) {
  const { w, movie, inv, source, sample } = fixture('CWT', 80, optic)
  for (let i = 0; i <= 96; i++) {
    sample(movie.finish + (optic ? 2.4 : 1.27) + i / 120)
    assert.equal(source.w, 0)
    for (const mask of [w.player.facegear, w.player.heldMask]) mask.traverseVisible(o => {
      if (!o.isMesh) return
      const points = o.geometry.attributes.position
      matrix.multiplyMatrices(inv, o.matrixWorld)
      for (let j = 0; j < points.count; j++) {
        point.fromBufferAttribute(points, j).applyMatrix4(matrix)
        elastic = Math.min(elastic, gap())
      }
    })
  }
}
console.log('Head torch', { hits, frames, hand, elastic })
assert(hits > .94 * frames && frames > 600)
assert(hand > .002 && elastic > .002)
