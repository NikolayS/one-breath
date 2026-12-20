import assert from 'node:assert/strict'
import { Box3, Matrix4, Ray, Vector3 } from '../docs/assets/three.module.min.js'
import { Dive, events } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { demo, timeline } from '../docs/film.js'
import { strokeControl } from '../docs/glide.js'
import { fresh } from '../docs/equipment.js'
import { SurfacePlan } from '../docs/at-buoy.js'
import { SurfaceSwim } from '../docs/drift.js'
import { cameraScene } from './camera-scene.mjs'
import { skin } from './skin.mjs'

const fittings = { CWT: 'wrist', CWTB: 'wrist', VWT: 'wrist', SKA: 'wrist', NLT: 'wrist', FIM: 'ankle', CNF: 'waist' }
const world = cameraScene(0)
const { player, cord, ring, lineGroup } = world
const { root, suit } = player
lineGroup.add(ring)
const position = cord.geometry.attributes.position
const path = Array.from({ length: 19 }, () => new Vector3())
const inverse = new Matrix4(), bounds = new Box3(), ray = new Ray()
const vector = new Vector3(), hit = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3()
const { attributes, index } = suit.mesh.geometry
const vertices = new Float32Array(attributes.position.count * 3)
let frames = 0

// Compare the centre of the rendered cable against actual moving suit
// triangles. A joint-distance test misses the cable cutting through a hip.
function clearOfBody(label) {
  skin(suit, null, vertices)
  inverse.copy(root.matrixWorld).invert()
  bounds.makeEmpty()
  for (const p of path) bounds.expandByPoint(p.applyMatrix4(inverse))
  const { min, max } = bounds
  for (let i = 0; i < index.count; i += 3) {
    a.fromArray(vertices, index.getX(i) * 3)
    b.fromArray(vertices, index.getX(i + 1) * 3)
    c.fromArray(vertices, index.getX(i + 2) * 3)
    if (Math.min(a.x,b.x,c.x) > max.x || Math.max(a.x,b.x,c.x) < min.x ||
        Math.min(a.y,b.y,c.y) > max.y || Math.max(a.y,b.y,c.y) < min.y ||
        Math.min(a.z,b.z,c.z) > max.z || Math.max(a.z,b.z,c.z) < min.z) continue
    for (let j = 1; j < path.length; j++) {
      ray.origin.copy(path[j-1])
      const length = ray.direction.subVectors(path[j], ray.origin).length()
      ray.direction.normalize()
      if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceTo(ray.origin) < length) {
        const part = suit.list[attributes.joints.getX(index.getX(i))].name
        assert.fail(label + ' cable inside ' + part)
      }
    }
  }
}

function check(d, time, detailed = false) {
  // A pool scene never constructs the depth rig.
  world.ring = d.pool ? undefined : ring
  world.cord = d.pool ? undefined : cord
  world.dive = d
  world.time = time
  world.render(0)
  frames++
  const point = d.drift ? undefined : fittings[d.code]
  const label = d.code + ' ' + d.phase + ' ' + time.toFixed(3)
  assert.equal(player.linePoint, point, label)
  assert.deepEqual(Object.keys(player.lineFittings).filter(key => player.lineFittings[key].mount.visible),
    point ? [point] : [], label)
  assert.equal(!!world.cord?.visible, !!point, label)
  assert.equal(!!world.ring?.visible, !!point, label)
  if (!point) return
  for (const [i, p] of path.entries()) {
    p.fromBufferAttribute(position, i * 7).lerp(vector.fromBufferAttribute(position, i * 7 + 3), .5)
    assert.ok(Number.isFinite(p.lengthSq()), label)
  }
  const { eye, mount } = player.lineFittings[point]
  assert.ok(eye.getWorldPosition(vector).distanceTo(path[0]) < .0001, label)
  if (point === 'waist') assert.equal(mount.parent, player.waist)
  if (point === 'ankle') {
    const leg = player.legs[0]
    const along = vector.subVectors(leg.b, leg.c).normalize()
    const offset = a.subVectors(mount.position, leg.c)
    assert.ok(Math.abs(offset.dot(along) - .068) < .0001, label)
  }
  assert.ok(ring.localToWorld(vector.set(.041,0,0)).distanceTo(path.at(-1)) < .0001, label)
  assert.ok(ring.position.y <= -.59 && ring.position.y >= -d.target + .14, label)
  if (detailed) clearOfBody(label)
}

const state = fresh()
let d = new Dive({ code: 'CWTB', target: 15, site: sites[2] })
check(d, 1)
for (const code of ['FIM', 'CNF', 'CWT', 'CWTB']) {
  const plan = new SurfacePlan(d, state)
  plan.discipline(code)
  assert.equal(d.e.lanyard, fittings[d.code])
  check(d, 1.1)
  d = plan.build().next
  for (let i = 0; i <= 20; i++) {
    d.rest = i / 20
    check(d, 1.2, true)
  }
  d.rest = 0
  d.drift = new SurfaceSwim(d, world)
  check(d, 2)
  d.drift = null
  check(d, 3)
}
for (const [code, event] of Object.entries(events)) {
  if (event.pool) {
    check(new Dive({ site: sites[4], code, target: 100 }), 2)
    continue
  }
  const movie = timeline(demo(code, 2, 15, {}))
  d = new Dive({ site: sites[2], code, target: 15 })
  for (let n = 0; n <= (movie.end - movie.start) * 30; n++) {
    const t = movie.start + n / 30
    movie.sample(d, t)
    check(d, t + 4, !d.sled)
  }
}
// A held stroke can be anywhere in its recovery when the diver moves
// sideways to reach the buoy. Sample several final-pull timings.
for (const target of [10, 15, 20, 25, 30, 35, 40]) {
  const cnf = new Dive({ site: sites[2], code: 'CNF', target, assist: true })
  const strokes = strokeControl(cnf)
  cnf.start()
  let steps = 0
  while (!cnf.finished && cnf.phase !== 'protocol' && steps++ < 90 * 120) {
    if (cnf.fillDue) assert(cnf.chargeFill())
    if (cnf.phase === 'plate') cnf.turn()
    strokes.tick(cnf, 1 / 90, true)
    if (cnf.up && cnf.d < 3) check(cnf, steps / 90, true)
  }
  assert.equal(cnf.phase, 'protocol')
}
console.log('Lanyards · ' + frames + ' frames across the buoy, line, turn, recovery, free swim and pool')
