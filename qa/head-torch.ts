import assert from 'node:assert/strict'
import { DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector4 } from 'three'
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
// By day the lamp follows the light that is left. A clear sea keeps the depth
// it always had. Green lakes and caves under a roof are dark much sooner.
const sea = torchPlan(sites[1], 60, 0)
assert.deepEqual(sea, { start: 32, ramp: 16, power: 1 })
for (const [id, start, full] of [[19, 17.5, 26.5], [20, 20, 31.5], [12, 20, 31.5], [35, 16, 24], [37, 18, 26.5], [38, 14.5, 22]]) {
  const site = sites[id], plan = torchPlan(site, Math.min(60, site.max), 0)
  assert(plan && Math.abs(plan.start - start) <= 1.5 && Math.abs(plan.start + plan.ramp - full) <= 1.5, site.name)
  assert(plan.start < sea.start && plan.start + plan.ramp < site.max)
  // No lamp for a dive that turns in the light, and none that never comes on.
  assert.equal(torchPlan(site, plan.start, 0), null)
}
for (const id of [21, 32, 33, 36]) assert.equal(torchPlan(sites[id], sites[id].max, 0), null, sites[id].name)

let gaze = 0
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
  const lens = lamp.getObjectByName('Torch aperture')
  assert(lens)
  const inv = new Matrix4()
  const ray = V(), forward = V(), origin = V()
  const sample = (t: number) => {
    movie.sample(d, t)
    w.time = t - movie.start
    w.render(0)
    w.player.root.updateWorldMatrix(true, true)
    inv.copy(lamp.matrixWorld).invert()
    assert(Math.abs(Math.hypot(axis.x, axis.y, axis.z) - 1) < 1e-6)
    ray.set(axis.x, axis.y, axis.z)
    if (w.state.view === 2) {
      // Through the diver's own eyes the lamp goes where they look, or the
      // plate they are reaching for stays in the dark.
      const off = Math.acos(Math.min(1, ray.dot(w.camera.getWorldDirection(forward)))) * 180 / Math.PI
      if (source.w > 0) gaze = Math.max(gaze, off)
      assert(source.w === 0 || off < 16, 'Lamp ' + off.toFixed(0) + ' degrees off the gaze at ' + d.d.toFixed(1) + ' m')
      w.camera.updateMatrixWorld()
    } else {
      assert(ray.dot(forward.set(0, 0, 1).transformDirection(head.matrixWorld)) > .99, 'Light must face forward')
      assert(ray.dot(forward.set(0, 1, 0).transformDirection(lamp.matrixWorld)) > .99999, 'Beam left barrel axis')
    }
    assert(ray.dot(forward.set(0, 1, 0).transformDirection(lens.matrixWorld)) > .99999, 'Shaft left the beam')
    assert(lens.getWorldPosition(origin).distanceTo(forward.set(source.x, source.y, source.z)) < 1e-6)
  }
  return { w, d, movie, turn, source, axis, suit, head, inv, sample }
}

// Probe the underside of the complete mount against the actual hood.
// The soft pad must bed slightly into the suit all the way to the ends.
{
  const {head,suit,sample} = fixture('CWT',80)
  sample(-1)
  const lamp = head.getObjectByName('Crown torch')
  assert(lamp)
  const hardware = lamp.children.find(o=>o instanceof Mesh)
  assert(hardware instanceof Mesh)
  const material = new MeshBasicMaterial({side:DoubleSide})
  const fitted = new Mesh(hardware.geometry,material)
  const crown = new Mesh(suit.mesh.geometry,material)
  const origin = suit.bones.Head.start
  fitted.quaternion.copy(lamp.quaternion)
  fitted.position.copy(lamp.position).add(origin)
  fitted.updateMatrixWorld()
  let lo=Infinity,hi=-Infinity,steps=0
  const ray = new Raycaster(),down=V(0,-1,0)
  for (let row=0;row<=60;row++) {
    const z = -.0535 + .119*row/60
    const edge = Math.abs(z-.006)>.052 ? .0081 : .0117
    for (const x of [-edge,-.006,0,.006,edge]) {
      ray.set(V(x,.98,fitted.position.z+z),down)
      const pad = ray.intersectObject(fitted,false).at(-1)
      const hood = ray.intersectObject(crown,false)[0]
      assert(pad && hood)
      const delta=pad.point.y-hood.point.y
      assert(delta < 0 && delta > -.00175, 'Torch foot does not sit flush at ' + [x,z,delta])
      lo=Math.min(lo,delta)
      hi=Math.max(hi,delta)
      steps++
    }
  }
  console.log('Torch foot',lo,hi,steps)
}

// Conservative envelope around the entire metal housing, in lamp coordinates.
const point = V(), matrix = new Matrix4()
const gap = () => Math.max(Math.abs(point.y) - .043, Math.hypot(point.x, point.z) - .0112)
let hand = Infinity, elastic = Infinity, hits = 0, frames = 0
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) for (const target of [15, 65, 80, 90]) {
  const { w, turn, d, source, axis, suit, inv, sample, head } = fixture(code, target)
  sample(-1)
  assert.equal(source.w, 0)
  assert(Math.abs(axis.y) < .2, 'Lamp should lie along the hood at the buoy')
  if (target === 80 || target === 15 && code === 'CWTB') {
    // Probe both ways from eye level. The forward beam crosses the
    // moving rope at close range rather than travelling down its length.
    // A cone below .12 is inside the shader's half-intensity spot.
    let lit = 0, count = 0
    const direction = V(), offset = V()
    for (let t = 0; t < turn; t += 1 / 12) {
      sample(t)
      if (source.w < 1 || d.d < 5 || d.d > target - 4.5) continue
      count++
      direction.set(axis.x, axis.y, axis.z)
      for (let k = -35; k <= 35; k++) {
        w.diveLine.sample(-source.y + k / 50, offset)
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
    // Look across the line until the tab comes into reach. Check the
    // actual light footprint and disc occlusion at pickup.
    if (d.d > target - .06 && i < 0) {
      const along = (w.plate.position.y - source.y) / axis.y
      const centre = w.plate.getWorldPosition(point)
      const radius = Math.hypot(source.x + axis.x * along - centre.x, source.z + axis.z * along - centre.z)
      if (along > 0 && along < 6 && radius <= .282) {
        hits++
        assert(Math.abs(axis.w - along) < .001)
      }
      frames++
    }
    skin(suit, indices, out)
    matrix.multiplyMatrices(inv, w.player.root.matrixWorld)
    for (let j = 0; j < out.length; j += 3) {
      point.fromArray(out, j).applyMatrix4(matrix)
      hand = Math.min(hand, gap())
    }
  }
  sample(turn - .5)
  const saved = [source.toArray(), axis.toArray()]
  w.state.view = 2
  for (let i = -150; i <= 90; i += 2) sample(turn + i / 30)
  sample(turn - .5)
  const own = [source.toArray(), axis.toArray()]
  sample(turn + 3)
  sample(turn - .5)
  assert(!head.visible)
  assert.deepEqual(own, [source.toArray(), axis.toArray()])
  // The lamp has not moved on the hood, and no trace of the diver's own
  // gaze may stay behind in the other views.
  assert.deepEqual(own[0], saved[0])
  w.state.view = 0
  sample(turn - .5)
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
console.log('Head torch', { hits, frames, hand, elastic, gaze })
assert(hits > .98 * frames && frames > 320)
assert(hand > .002 && elastic > .002)
